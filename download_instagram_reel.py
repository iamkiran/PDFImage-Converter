import argparse
import json
import os
import re
import sys
import tempfile
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit, urlunsplit
from urllib.request import Request, urlopen


GRAPH_API_VERSION = "v23.0"
GRAPH_API_HOST = "graph.facebook.com"
DEFAULT_OUTPUT_DIR = Path("instagram-reels")
CHUNK_SIZE = 1024 * 1024


def normalize_permalink(permalink: str) -> str:
    parsed = urlsplit(permalink)
    if (
        parsed.scheme != "https"
        or parsed.hostname not in {"instagram.com", "www.instagram.com"}
        or not re.fullmatch(r"/(?:reel|reels)/[^/]+/?", parsed.path)
    ):
        raise ValueError(
            "Provide an Instagram Reel permalink, such as "
            "https://www.instagram.com/reel/SHORTCODE/"
        )

    return urlunsplit(("https", "www.instagram.com", parsed.path.rstrip("/"), "", ""))


def _read_json(response) -> dict:
    try:
        return json.load(response)
    except (json.JSONDecodeError, UnicodeDecodeError) as error:
        raise RuntimeError("Instagram returned an invalid JSON response.") from error


class InstagramGraphApi:
    def __init__(
        self, user_id: str, access_token: str, api_version: str = GRAPH_API_VERSION
    ):
        if not re.fullmatch(r"v\d+\.\d+", api_version):
            raise ValueError("API version must use the format vNN.N.")
        if not user_id:
            raise ValueError("Instagram user ID cannot be empty.")
        if not access_token:
            raise ValueError("Instagram Graph API access token cannot be empty.")

        self.user_id = user_id
        self.access_token = access_token
        self.base_url = f"https://{GRAPH_API_HOST}/{api_version}"

    def _get_json(self, url: str, params: dict | None = None) -> dict:
        query = dict(params or {})
        query["access_token"] = self.access_token
        request = Request(f"{url}?{urlencode(query)}")
        try:
            with urlopen(request, timeout=30) as response:
                data = _read_json(response)
        except HTTPError as error:
            try:
                details = _read_json(error)
            except RuntimeError:
                details = {}
            message = details.get("error", {}).get("message", "request failed")
            raise RuntimeError(f"Instagram Graph API error: {message}") from None
        except URLError as error:
            raise RuntimeError("Unable to reach the Instagram Graph API.") from error

        if "error" in data:
            raise RuntimeError(
                f"Instagram Graph API error: {data['error'].get('message', 'request failed')}"
            )
        return data

    def find_reel(self, permalink: str) -> dict:
        wanted = normalize_permalink(permalink)
        after = None
        seen_cursors = set()

        while True:
            params = {
                "fields": "id,media_type,media_product_type,permalink,video_url",
                "limit": 100,
            }
            if after:
                params["after"] = after

            page = self._get_json(f"{self.base_url}/{self.user_id}/media", params)
            for media in page.get("data", []):
                media_permalink = media.get("permalink")
                if media_permalink and normalize_permalink(media_permalink) == wanted:
                    if (
                        media.get("media_type") != "VIDEO"
                        or media.get("media_product_type") != "REELS"
                    ):
                        raise ValueError("The matching Instagram media is not a Reel video.")
                    if not media.get("video_url"):
                        raise RuntimeError(
                            "Instagram did not provide a video URL for this Reel."
                        )
                    return media

            paging = page.get("paging", {})
            cursor = paging.get("cursors", {}).get("after")
            if not paging.get("next") or not cursor or cursor in seen_cursors:
                break
            seen_cursors.add(cursor)
            after = cursor

        raise LookupError(
            "Reel not found in this Instagram account's media. "
            "The account must own or manage the Reel."
        )


def download_video(video_url: str, destination: Path) -> Path:
    parsed = urlsplit(video_url)
    allowed_domains = ("cdninstagram.com", "fbcdn.net", "facebook.com", "instagram.com")
    if parsed.scheme != "https" or not parsed.hostname or not any(
        parsed.hostname == domain or parsed.hostname.endswith(f".{domain}")
        for domain in allowed_domains
    ):
        raise ValueError("Instagram returned an unexpected video URL.")
    if destination.exists():
        raise FileExistsError(f"Refusing to overwrite {destination}")

    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = None
    try:
        with urlopen(Request(video_url), timeout=60) as response:
            content_type = response.headers.get_content_type()
            if not (
                content_type.startswith("video/")
                or content_type == "application/octet-stream"
            ):
                raise RuntimeError("Instagram returned a response that is not a video.")

            with tempfile.NamedTemporaryFile(
                mode="wb",
                dir=destination.parent,
                prefix=f".{destination.name}.",
                suffix=".part",
                delete=False,
            ) as output:
                temporary_path = Path(output.name)
                while chunk := response.read(CHUNK_SIZE):
                    output.write(chunk)

        if temporary_path.stat().st_size == 0:
            raise RuntimeError("Instagram returned an empty video.")
        temporary_path.replace(destination)
    except HTTPError as error:
        raise RuntimeError(
            f"Instagram video download failed with HTTP {error.code}."
        ) from None
    except URLError as error:
        raise RuntimeError("Unable to reach Instagram's video CDN.") from error
    finally:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)

    return destination


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Download a Reel from an Instagram account you manage."
    )
    parser.add_argument("permalink", help="Instagram Reel permalink")
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT_DIR)
    parser.add_argument(
        "--api-version",
        default=os.environ.get("IG_GRAPH_API_VERSION", GRAPH_API_VERSION),
        help=f"Meta Graph API version (default: {GRAPH_API_VERSION})",
    )
    args = parser.parse_args()

    access_token = os.environ.get("IG_ACCESS_TOKEN")
    user_id = os.environ.get("IG_USER_ID")
    if not access_token or not user_id:
        parser.error("Set IG_ACCESS_TOKEN and IG_USER_ID for an account you manage.")

    try:
        api = InstagramGraphApi(user_id, access_token, args.api_version)
        reel = api.find_reel(args.permalink)
        destination = args.output_dir / f"{reel['id']}.mp4"
        download_video(reel["video_url"], destination)
    except (FileExistsError, LookupError, RuntimeError, ValueError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1

    print(f"Downloaded Reel to {destination}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

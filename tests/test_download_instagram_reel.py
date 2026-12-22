from email.message import Message
from io import BytesIO
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from download_instagram_reel import (
    InstagramGraphApi,
    download_video,
    normalize_permalink,
)


class NormalizePermalinkTests(unittest.TestCase):
    def test_normalizes_reel_urls_and_ignores_tracking_parameters(self):
        self.assertEqual(
            normalize_permalink("https://instagram.com/reel/AbC123/?igsh=tracking"),
            "https://www.instagram.com/reel/AbC123",
        )

    def test_rejects_non_reel_and_non_instagram_urls(self):
        for permalink in (
            "https://www.instagram.com/p/AbC123/",
            "https://example.com/reel/AbC123/",
            "http://www.instagram.com/reel/AbC123/",
        ):
            with self.subTest(permalink=permalink), self.assertRaises(ValueError):
                normalize_permalink(permalink)


class FindReelTests(unittest.TestCase):
    def test_follows_graph_api_pagination_to_find_owned_reel(self):
        api = InstagramGraphApi("user-id", "token")
        first_page = {
            "data": [],
            "paging": {"next": "present", "cursors": {"after": "cursor-1"}},
        }
        reel = {
            "id": "media-id",
            "media_type": "VIDEO",
            "media_product_type": "REELS",
            "permalink": "https://www.instagram.com/reel/AbC123/",
            "video_url": "https://scontent.cdninstagram.com/video.mp4",
        }
        with patch.object(api, "_get_json", side_effect=[first_page, {"data": [reel]}]) as get_json:
            self.assertEqual(
                api.find_reel("https://instagram.com/reel/AbC123"), reel
            )
        self.assertEqual(get_json.call_count, 2)
        self.assertEqual(get_json.call_args.args[1]["after"], "cursor-1")

    def test_refuses_media_that_is_not_a_reel(self):
        api = InstagramGraphApi("user-id", "token")
        media = {
            "media_type": "IMAGE",
            "media_product_type": "FEED",
            "permalink": "https://www.instagram.com/reel/AbC123/",
        }
        with patch.object(api, "_get_json", return_value={"data": [media]}):
            with self.assertRaisesRegex(ValueError, "not a Reel"):
                api.find_reel("https://instagram.com/reel/AbC123/")


class DownloadVideoTests(unittest.TestCase):
    def test_saves_video_response_to_destination(self):
        response = BytesIO(b"video bytes")
        response.headers = Message()
        response.headers["Content-Type"] = "video/mp4"
        with TemporaryDirectory() as directory:
            destination = Path(directory) / "reel.mp4"
            with patch("download_instagram_reel.urlopen", return_value=response):
                self.assertEqual(
                    download_video(
                        "https://scontent.cdninstagram.com/video.mp4", destination
                    ),
                    destination,
                )
            self.assertEqual(destination.read_bytes(), b"video bytes")

    def test_rejects_untrusted_video_hosts(self):
        with TemporaryDirectory() as directory:
            with self.assertRaisesRegex(ValueError, "unexpected video URL"):
                download_video(
                    "https://example.com/video.mp4", Path(directory) / "reel.mp4"
                )


if __name__ == "__main__":
    unittest.main()

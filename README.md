# PDF Image Converter

This repository includes a browser-based version of the converter in `docs/`.
GitHub Pages serves the static site; JavaScript merges PDFs and converts images
in your browser, so the documents you select are not uploaded to a backend.

Supported image formats depend on your browser and include BMP, GIF, JPEG, PNG,
and WebP. TIFF is not generally supported by browsers.

## Host on GitHub Pages

1. Push the repository to GitHub.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Choose the `main` branch and `/docs` folder, then save.
5. Visit `https://iamkiran.github.io/PDFImage-Converter/` after Pages finishes
   deploying.

The Pages source is limited to `docs/`, so the repository's `pdf/` and
`images/` folders are not part of the published site. The site itself may be
public even when its source repository is private; don't put private content in
`docs/`. Publishing Pages from a private repository may require a GitHub plan
that supports it.

The browser app accepts up to 20 files and 25 MB per operation. Images are
limited to 16 megapixels total. PDF/image processing runs locally in the
browser. The `merge.py` script and GitHub Actions workflows remain available
for local and Actions-based use.

The browser app bundles pdf-lib 1.17.1 under `docs/vendor/`; its MIT license
and the Apache 2.0 license for bundled tslib code are included there.

## Download an Instagram Reel

`download_instagram_reel.py` downloads a Reel from an Instagram professional
account that you own or manage, using Meta's Instagram Graph API. It does not
scrape public pages or bypass Instagram access controls. Meta app setup,
permissions, and an access token for the connected account are required.

Set `IG_USER_ID` to the connected Instagram professional account's ID and
`IG_ACCESS_TOKEN` to a valid Graph API access token with permission to read that
account's media. Keep the token private; do not commit it. Then run:

```sh
IG_USER_ID=your_instagram_user_id \
IG_ACCESS_TOKEN=your_access_token \
python download_instagram_reel.py \
  https://www.instagram.com/reel/SHORTCODE/
```

The MP4 is saved under `instagram-reels/` using the media ID as its filename.
Use `--output-dir PATH` to change the destination, or `--api-version vNN.N` (or
`IG_GRAPH_API_VERSION`) to select a currently supported Meta Graph API version.
The downloader refuses to overwrite an existing file. Download only content
you have the right to save and use, and follow Meta's and Instagram's terms.

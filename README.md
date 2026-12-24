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
5. Visit `https://iamkiran.github.io/pdf-image-converter/` after Pages finishes
   deploying.

The Pages source is limited to `docs/`, so the repository's `pdf/` and
`images/` folders are not part of the published site. The site itself may be
public even when its source repository is private; don't put private content in
`docs/`. Publishing Pages from a private repository may require a GitHub plan
that supports it.

The browser app accepts up to 20 files and 25 MB per operation. Images are
limited to 16 megapixels total. PDF/image processing runs locally in the
browser. The Merge PDFs form downloads the merged file as
`merged-YYYYMMDD-HHmmss.pdf` using local time. The Images to PDF form downloads
the merged file as `merged-images-YYYYMMDD-HHmmss.pdf` using local time. The
separate Compress PDF form accepts one PDF larger than 1 MiB and rasterizes its
pages as one compression strategy, which can make text blurry and removes
selectable/searchable text. For text-preserving compression, use the local
Ghostscript utility below. The `merge.py` script and GitHub Actions workflows
remain available for local and Actions-based use. See
[compression details](docs/COMPRESSION.md) for browser and CLI behavior.

## Text-preserving local compression

Install Ghostscript using your operating system's package manager or the
official Ghostscript distribution, then run:

```bash
node compress-pdf.js input.pdf output.pdf medium
```

Choose `low` (220 DPI, highest readability), `medium` (150 DPI, default), or
`high` (100 DPI, smaller output). The output path must differ from the input.
If Ghostscript is installed under a nonstandard executable name or path, set
the `GS` environment variable to that executable. Check Ghostscript's AGPL or
commercial licensing terms for your use case.

The browser app bundles pdf-lib 1.17.1 under `docs/vendor/`; its MIT license
and the Apache 2.0 license for bundled tslib code are included there. PDF.js
4.10.38 is bundled under `docs/vendor/pdfjs/` with its Apache 2.0 license.

## License

This repository is available under the MIT License with a custom restriction
against use by Claude, Anthropic, or OpenAI systems, plus a restriction against
using the Software as AI training, fine-tuning, evaluation, or benchmarking
data. See [LICENSE](LICENSE).

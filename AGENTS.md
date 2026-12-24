# Agent Guide

## Repository overview

- `docs/` is the GitHub Pages browser application. It is served as a static site
  and performs all PDF/image processing in the browser.
- `docs/app.js` contains the form handling and conversion/compression logic.
- `docs/index.html` and `docs/styles.css` define the user interface.
- `docs/vendor/` contains bundled browser dependencies:
  - `pdf-lib` for creating and merging PDFs
  - `pdfjs` for rendering source PDF pages during compression
- `merge.py` is the optional local/Actions-based Python utility.
- `pdf/` is the default local PDF input directory.
- `images/` is the default local image input directory.
- `.github/workflows/` contains manual merge workflows.
- `docs/COMPRESSION.md` documents PDF compression behavior and limitations.

## Browser app behavior

Preserve these limits unless the request explicitly changes them:

- Maximum 20 files per browser operation.
- Maximum 25 MiB total per browser operation.
- Maximum 16 megapixels total for image conversion.
- Images support BMP, GIF, JPEG, PNG, and WebP; TIFF is browser-dependent and
  is not guaranteed.
- PDFs larger than 1 MiB are eligible for browser compression.
- Compression rasterizes pages and removes selectable/searchable text. Select
  the smallest reduced result at or above 1 MiB; do not pad results or download
  results below the minimum.
- Processing must remain local in the browser. Do not add file uploads or a
  backend without an explicit requirement.

The page downloads:

- merged images as `merged-images-YYYYMMDD-HHmmss.pdf`
- merged PDFs as `merged-YYYYMMDD-HHmmss.pdf`
- compressed PDFs as `<original-name>-compressed.pdf`

## Working with browser code

- Use plain HTML, CSS, and JavaScript; no package manager or build step is
  configured for `docs/`.
- Keep PDF.js worker paths relative to `docs/app.js`.
- Do not alter bundled files under `docs/vendor/` unless updating a dependency
  intentionally and reviewing its license files.
- Use file/selection limits and error handling consistently in both UI copy and
  JavaScript validation.
- Keep processing asynchronous and report failures through the existing status
  element.

## Working with the Python utility

Dependencies are listed in `requirements.txt`:

```bash
python -m pip install -r requirements.txt
python merge.py
python merge.py images
python merge.py pdfs
```

`merge.py` sorts input filenames case-insensitively. It creates timestamped
output directories/files and should preserve that behavior unless the request
explicitly changes output naming.

## Validation

There is currently no automated test suite or JavaScript build tool configured.
For changes, use the smallest relevant check:

```bash
python -m py_compile merge.py
python merge.py --help
```

For `docs/` changes, serve the site locally and exercise the relevant form:

```bash
python -m http.server 8000 --directory docs
```

Then open `http://localhost:8000` and verify a real success and failure path.
Confirm browser console output, download filename, and that no network request
uploads selected files.

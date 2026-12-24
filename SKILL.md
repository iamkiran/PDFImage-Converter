# PDF/Image Converter Skill

Use this skill when working on PDF merging, image-to-PDF conversion, PDF
compression, GitHub Pages hosting, or the repository's Python merge utility.

## Repository layout

- `docs/` contains the browser application served by GitHub Pages.
- `docs/app.js` contains conversion and compression behavior.
- `docs/index.html` and `docs/styles.css` contain the interface.
- `docs/vendor/` contains bundled pdf-lib and PDF.js dependencies.
- `merge.py` provides local and GitHub Actions merging.
- `pdf/` contains local PDF inputs.
- `images/` contains local image inputs.
- `docs/COMPRESSION.md` documents compression behavior and limits.

## Output conventions

- Images to PDF: `merged-images-YYYYMMDD-HHmmss.pdf`
- Merged PDFs: `merged-YYYYMMDD-HHmmss.pdf`
- Compressed PDF: `<original-name>-compressed.pdf`
- Browser timestamps use local time.

## Browser requirements

- Keep processing local in the browser; do not upload selected files.
- Preserve limits of 20 files, 25 MiB total, and 16 megapixels for images.
- Preserve image support for BMP, GIF, JPEG, PNG, and WebP.
- Keep compression as a separate, best-effort tool for PDFs larger than 1 MiB.
  Select the smallest reduced output at or above 1 MiB; do not pad outputs or
  download results below the minimum.
- Explain that rasterization removes selectable/searchable text.
- Keep PDF.js worker paths relative to `docs/app.js`.

## Python utility

Install dependencies and run the utility with:

```bash
python -m pip install -r requirements.txt
python merge.py
python merge.py images
python merge.py pdfs
```

Do not modify input directories or add destructive cleanup unless explicitly
requested.

## Change workflow

1. Read `README.md`, `AGENTS.md`, and the relevant file under `docs/`.
2. Make the smallest change that preserves existing behavior.
3. Keep UI text, JavaScript validation, downloads, and documentation consistent.
4. Use `node --check docs/app.js` for JavaScript changes.
5. Use `python -m py_compile merge.py` for Python changes.
6. Serve `docs/` locally and test success and failure paths when changing the
   browser app:

```bash
python -m http.server 8000 --directory docs
```

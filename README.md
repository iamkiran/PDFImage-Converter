# PDF Image Converter

Place images in `images/` and PDF files in `pdf/`, then run the **Merge images
and PDFs** workflow from the Actions tab. Each input directory is merged
independently in filename order: images become one PDF in `merged-images/`, and
PDFs become one combined PDF in `merged-pdfs/`. The workflow uploads each result
as a separate artifact (`merged-images-pdf` and `merged-pdfs`). Either directory
may be empty, but at least one must contain supported files.

Supported formats: BMP, GIF, JPEG, PNG, TIFF, and WebP.

To run locally:

```sh
pip install -r requirements.txt
python merge.py
```

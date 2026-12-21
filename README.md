# PDF Image Converter

Place images in `images/` and PDF files in `pdf/`, then run **Merge images to
PDF** or **Merge PDFs** from the Actions tab. Each workflow merges only its
respective input directory in filename order and uploads the result as an
artifact (`merged-images-pdf` or `merged-pdfs`).

Supported formats: BMP, GIF, JPEG, PNG, TIFF, and WebP.

To run locally:

```sh
pip install -r requirements.txt
python merge.py
python merge.py images
python merge.py pdfs
```

Running `python merge.py` merges both directories when they contain supported
files; the `images` and `pdfs` arguments run only the selected merge.

# Compress PDF

The browser app provides a standalone **Compress PDF** tool. It accepts one
PDF at a time; it does not merge files or change the Merge PDFs workflow.

## Browser compression

Compression runs locally in the browser. Files at or below 1 MiB are not
processed. The app first tries a structural rewrite. Low compression keeps
that rewrite if it reduces the file; otherwise it stops at the first
high-quality raster pass that is smaller than the original. Medium chooses the
smallest result from moderate-quality passes, while High checks more
aggressive passes and chooses the smallest result. Results smaller than 1 MiB
are allowed.

Rasterized pages lose selectable/searchable text and other original PDF
features. For text-preserving output, use the local Ghostscript utility below.
The browser settings and raster passes are in `COMPRESSION_CONFIG` near the
top of `docs/app.js`.

## Text-preserving local compression

Install Ghostscript using your operating system's package manager or the
official Ghostscript distribution. From the repository directory, run:

```bash
node compress-pdf.js input.pdf output.pdf medium
```

The level is optional and defaults to `medium`.

| Level | Image resolution | JPEG quality | Recommended use |
| --- | ---: | ---: | --- |
| `low` | 220 DPI | 92 | Highest readability, printing |
| `medium` | 150 DPI | 88 | Email and general sharing |
| `high` | 100 DPI | 82 | Smaller uploads; fine scan text may soften |

Ghostscript's `pdfwrite` device downsamples and recompresses embedded color and
grayscale images while keeping ordinary PDF text and vector elements as PDF
content. Scanned text is part of an image and can soften at lower resolutions.
The script writes through a temporary file and never overwrites the input.
Set the `GS` environment variable if Ghostscript isn't available as `gs` (or
`gswin64c` on Windows). Check Ghostscript's AGPL or commercial licensing terms
for your use case.

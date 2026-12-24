# Compress PDF

The browser app provides a standalone **Compress PDF** tool. It accepts one
PDF at a time; it does not merge files or change the Merge PDFs workflow.

Compression runs locally in the browser. Files at or below 1 MiB are not
processed. For larger PDFs, the app rasterizes pages at progressively lower
resolutions and JPEG quality, including more aggressive fallback levels, to
try to produce an output below 1 MiB. It downloads a reduced result as
`<original-name>-compressed.pdf`. Getting below 1 MiB is best-effort: documents
with many pages or complex content may not reach the target even at the lowest
quality. In that case, the app reports that the target could not be reached and
does not create a download. It also creates no download if compression does not
reduce the file.

The input threshold, target size, page-dimension cap, and quality/resolution
passes are grouped in `COMPRESSION_CONFIG` near the top of `docs/app.js` for
maintainer configuration.

Rasterization removes selectable/searchable text and other original PDF
features. PDFs with many pages may remain above the target size. The app
supports files up to 25 MiB per operation.

# Compress PDF

The browser app provides a standalone **Compress PDF** tool. It accepts one
PDF at a time; it does not merge files or change the Merge PDFs workflow.

Compression runs locally in the browser. Files at or below 1 MiB are not
processed. For larger PDFs, the app rasterizes pages at progressively lower
resolutions and JPEG quality, including more aggressive fallback levels. It
selects the smallest reduced result that is still at least 1 MiB and downloads
it as `<original-name>-compressed.pdf`. Results below 1 MiB are discarded; the
app never pads a PDF to reach the minimum. If no smaller result at least 1 MiB
is produced, it reports that and does not create a download.

The input threshold, minimum output size, page-dimension cap, and
quality/resolution passes are grouped in `COMPRESSION_CONFIG` near the top of
`docs/app.js` for maintainer configuration.

Rasterization removes selectable/searchable text and other original PDF
features. PDFs with many pages may remain close to their original size. The app
supports files up to 25 MiB per operation.

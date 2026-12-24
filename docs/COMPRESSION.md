# Compress PDF

The browser app provides a standalone **Compress PDF** tool. It accepts one
PDF at a time; it does not merge files or change the Merge PDFs workflow.

Compression runs locally in the browser. Files at or below 1 MiB are not
processed. The user can choose Low, Medium, or High compression. Low favors
quality, Medium provides a balanced set of passes, and High uses more aggressive
resolution and JPEG quality reductions.

For larger PDFs, the app rasterizes pages at progressively lower resolutions
and JPEG quality. It selects the smallest reduced result that is between 1 MiB
and 50 MB and downloads it as `<original-name>-compressed.pdf`. Results outside
that range are discarded; the app never pads a PDF to reach the minimum. If no
smaller valid result is produced, it reports that and does not create a download.

The input threshold, minimum output size, page-dimension cap, and
quality/resolution passes are grouped in `COMPRESSION_CONFIG` near the top of
`docs/app.js` for maintainer configuration.

Rasterization removes selectable/searchable text and other original PDF
features. PDFs with many pages may remain close to their original size. The app
supports files up to 50 MiB per operation.

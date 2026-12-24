# Compress PDF

The browser app provides a standalone **Compress PDF** tool. It accepts one
PDF at a time; it does not merge files or change the Merge PDFs workflow.

Compression runs locally in the browser. Files at or below 1 MiB are not
processed. For larger PDFs, the app first tries a structural rewrite that can
remove unused objects without rasterizing pages. It also generates rasterized
candidates at progressively lower resolutions and JPEG quality, then keeps
the smallest candidate that is smaller than the original. It downloads that
result as `<original-name>-compressed.pdf`, even when it is below 1 MiB. If no
candidate is smaller, it reports that and does not create a download.

The input threshold, page-dimension cap, and quality/resolution passes are
grouped in `COMPRESSION_CONFIG` near the top of `docs/app.js` for maintainer
configuration.

When a rasterized candidate is smallest, it removes selectable/searchable text
and other original PDF features. PDFs with many pages may remain close to their
original size. The app supports files up to 25 MiB per operation.

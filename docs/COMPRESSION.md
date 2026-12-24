# Compress PDF

The browser app provides a standalone **Compress PDF** tool. It accepts one
PDF at a time; it does not merge files or change the Merge PDFs workflow.

Compression runs locally in the browser. Files at or below 1 MiB are not
processed. For larger PDFs, the app rasterizes pages at progressively lower
resolutions and JPEG quality, including more aggressive fallback levels, to
try to produce an output below 1 MiB. It downloads a reduced result as
`<original-name>-compressed.pdf`. Getting below 1 MiB is best-effort: documents
with many pages or complex content may remain above the target even at the
lowest quality. If the target cannot be reached, the app reports the resulting
size. If compression does not reduce the file at all, it reports that no
download was created.

Rasterization removes selectable/searchable text and other original PDF
features. PDFs with many pages may remain above the target size. The app
supports files up to 25 MiB per operation.

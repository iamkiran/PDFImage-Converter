import * as pdfjsLib from "./vendor/pdfjs/pdf.mjs";

const MAX_FILES = 20;
const MAX_TOTAL_BYTES = 50 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 16_000_000;
const COMPRESSION_CONFIG = {
  inputThresholdBytes: 1024 * 1024,
  maxPageDimension: 1800,
  levels: {
    low: [
      { scale: 1.35, quality: 0.92 },
      { scale: 1.2, quality: 0.88 },
      { scale: 1.05, quality: 0.84 },
      { scale: 0.9, quality: 0.8 },
    ],
    medium: [
      { scale: 1.2, quality: 0.88 },
      { scale: 1.05, quality: 0.84 },
      { scale: 0.95, quality: 0.8 },
      { scale: 0.85, quality: 0.76 },
      { scale: 0.75, quality: 0.7 },
    ],
    high: [
      { scale: 1.05, quality: 0.82 },
      { scale: 0.9, quality: 0.75 },
      { scale: 0.78, quality: 0.68 },
      { scale: 0.65, quality: 0.58 },
      { scale: 0.52, quality: 0.46 },
      { scale: 0.42, quality: 0.35 },
      { scale: 0.32, quality: 0.25 },
      { scale: 0.25, quality: 0.18 },
      { scale: 0.18, quality: 0.1 },
    ],
  },
};
const IMAGE_EXTENSIONS = new Set([".bmp", ".gif", ".jpeg", ".jpg", ".png", ".webp"]);
const statusElement = document.querySelector("#status");

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdfjs/pdf.worker.mjs", import.meta.url).toString();

function showStatus(message, isError = false) {
  statusElement.textContent = message;
  statusElement.classList.toggle("error", isError);
}

function formatFileSize(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function timestampForFilename(date = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function fileExtension(name) {
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot).toLowerCase();
}

function readImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Couldn't read "${file.name}" as an image.`));
    };
    image.src = objectUrl;
  });
}

async function imageToPdf(files) {
  const { PDFDocument, rgb } = PDFLib;
  const pdf = await PDFDocument.create();
  let totalPixels = 0;

  for (const [index, file] of files.entries()) {
    showStatus(`Adding image ${index + 1} of ${files.length}…`);
    if (!IMAGE_EXTENSIONS.has(fileExtension(file.name))) {
      throw new Error(`Unsupported image format: ${file.name}`);
    }

    const image = await readImage(file);
    totalPixels += image.naturalWidth * image.naturalHeight;
    if (totalPixels > MAX_IMAGE_PIXELS) {
      throw new Error("Images must be no more than 16 megapixels in total.");
    }

    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Your browser couldn't prepare the selected images.");
    }
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0);

    const jpeg = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error(`Couldn't convert "${file.name}".`))),
        "image/jpeg",
        0.92,
      );
    });
    const embeddedImage = await pdf.embedJpg(await jpeg.arrayBuffer());

    const landscape = embeddedImage.width > embeddedImage.height;
    const pageWidth = landscape ? 842 : 595;
    const pageHeight = landscape ? 595 : 842;
    const margin = 24;
    const scale = Math.min(
      (pageWidth - margin * 2) / embeddedImage.width,
      (pageHeight - margin * 2) / embeddedImage.height,
    );
    const width = embeddedImage.width * scale;
    const height = embeddedImage.height * scale;
    const page = pdf.addPage([pageWidth, pageHeight]);
    page.drawRectangle({ x: 0, y: 0, width: pageWidth, height: pageHeight, color: rgb(1, 1, 1) });
    page.drawImage(embeddedImage, {
      x: (pageWidth - width) / 2,
      y: (pageHeight - height) / 2,
      width,
      height,
    });
  }

  return pdf.save();
}

async function mergePdfs(files) {
  const { PDFDocument } = PDFLib;
  const mergedPdf = await PDFDocument.create();

  for (const [index, file] of files.entries()) {
    showStatus(`Merging file ${index + 1} of ${files.length}…`);
    if (fileExtension(file.name) !== ".pdf") {
      throw new Error(`Please select PDF files only: ${file.name}`);
    }
    const sourcePdf = await PDFDocument.load(await file.arrayBuffer());
    const pages = await mergedPdf.copyPages(sourcePdf, sourcePdf.getPageIndices());
    for (const page of pages) {
      mergedPdf.addPage(page);
    }
  }

  return mergedPdf.save();
}

async function compressPdf(bytes, compressionLevel = "medium") {
  const { PDFDocument } = PDFLib;
  const source = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
  if (source.numPages === 0) {
    await source.destroy();
    throw new Error("The PDF doesn't contain any pages to compress.");
  }
  let bestBytes;
  const presets = COMPRESSION_CONFIG.levels[compressionLevel] || COMPRESSION_CONFIG.levels.medium;

  try {
    showStatus("Trying structural PDF optimization…");
    try {
      const sourcePdf = await PDFDocument.load(bytes);
      const optimizedBytes = await sourcePdf.save({ useObjectStreams: true });
      if (optimizedBytes.length < bytes.length) {
        bestBytes = optimizedBytes;
      }
    } catch {
      showStatus("Structural optimization wasn't available; trying raster compression…");
    }

    if (compressionLevel === "low" && bestBytes) {
      return { bytes: bestBytes, compressed: true };
    }

    for (const [pass, preset] of presets.entries()) {
      const compressedPdf = await PDFDocument.create();

      for (let pageNumber = 1; pageNumber <= source.numPages; pageNumber += 1) {
        showStatus(`Compressing: pass ${pass + 1} of ${presets.length}, page ${pageNumber} of ${source.numPages}…`);
        const sourcePage = await source.getPage(pageNumber);
        const pageSize = sourcePage.getViewport({ scale: 1 });
        const scale = Math.min(
          preset.scale,
          COMPRESSION_CONFIG.maxPageDimension / Math.max(pageSize.width, pageSize.height),
        );
        const viewport = sourcePage.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.ceil(viewport.width));
        canvas.height = Math.max(1, Math.ceil(viewport.height));
        try {
          const context = canvas.getContext("2d");
          if (!context) {
            throw new Error("Your browser couldn't prepare the PDF pages for compression.");
          }
          await sourcePage.render({ canvasContext: context, viewport, background: "#ffffff" }).promise;

          const jpeg = await new Promise((resolve, reject) => {
            canvas.toBlob(
              (blob) => (blob ? resolve(blob) : reject(new Error("Couldn't compress a PDF page."))),
              "image/jpeg",
              preset.quality,
            );
          });
          const embeddedImage = await compressedPdf.embedJpg(await jpeg.arrayBuffer());
          const page = compressedPdf.addPage([pageSize.width, pageSize.height]);
          page.drawImage(embeddedImage, {
            x: 0,
            y: 0,
            width: pageSize.width,
            height: pageSize.height,
          });
        } finally {
          sourcePage.cleanup();
          canvas.width = 0;
          canvas.height = 0;
        }
      }

      const candidate = await compressedPdf.save();
      if (
        candidate.length < bytes.length &&
        (!bestBytes || candidate.length < bestBytes.length)
      ) {
        bestBytes = candidate;
        if (compressionLevel === "low") break;
      }
    }

    return {
      bytes: bestBytes,
      compressed: Boolean(bestBytes),
    };
  } finally {
    await source.destroy();
  }
}

function downloadPdf(bytes, name) {
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

const forms = document.querySelectorAll("form[data-mode]");

// Blocks all tools while one is running, so two jobs can't share the status line.
function setBusy(busy) {
  for (const form of forms) form.inert = busy;
}

// Adds drag and drop plus a reorderable file list. input.files stays the source of truth.
function setUpPicker(form) {
  const input = form.elements.files;
  const card = form.closest(".card");
  const list = document.createElement("ol");
  list.className = "file-list";
  input.after(list);
  let picked = [];

  function update(next) {
    picked = next;
    const transfer = new DataTransfer();
    for (const file of picked) transfer.items.add(file);
    input.files = transfer.files;
    list.replaceChildren(...picked.map(row));
    if (statusElement.previousElementSibling === form) showStatus("");
  }

  function move(from, to) {
    const next = [...picked];
    next.splice(to, 0, ...next.splice(from, 1));
    update(next);
  }

  function row(file, index) {
    const item = document.createElement("li");
    const name = document.createElement("span");
    name.textContent = `${input.multiple ? `${index + 1}. ` : ""}${file.name} (${formatFileSize(file.size)})`;
    name.title = file.name;
    item.append(name);
    const action = (text, label, disabled, run) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.disabled = disabled;
      button.setAttribute("aria-label", `${label} ${file.name}`);
      button.addEventListener("click", run);
      item.append(button);
    };
    if (input.multiple) {
      action("↑", "Move up", index === 0, () => move(index, index - 1));
      action("↓", "Move down", index === picked.length - 1, () => move(index, index + 1));
    }
    action("×", "Remove", false, () => update(picked.filter((_, i) => i !== index)));
    return item;
  }

  const add = (files) => {
    if (files.length) update(input.multiple ? [...picked, ...files] : [files[0]]);
  };
  input.addEventListener("change", () => add(Array.from(input.files)));
  card.addEventListener("dragover", (event) => {
    event.preventDefault();
    card.classList.add("dragging");
  });
  card.addEventListener("dragleave", (event) => {
    if (!card.contains(event.relatedTarget)) card.classList.remove("dragging");
  });
  card.addEventListener("drop", (event) => {
    event.preventDefault();
    card.classList.remove("dragging");
    if (!form.inert) add(Array.from(event.dataTransfer.files));
  });
}

// A file dropped outside a card would otherwise replace the page.
for (const type of ["dragover", "drop"]) window.addEventListener(type, (event) => event.preventDefault());

for (const form of forms) {
  setUpPicker(form);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const files = Array.from(form.elements.files.files);
    if (files.length === 0) {
      showStatus("Choose at least one file.", true);
      return;
    }
    if (files.length > MAX_FILES) {
      showStatus(`Choose no more than ${MAX_FILES} files.`, true);
      return;
    }
    if (files.reduce((total, file) => total + file.size, 0) > MAX_TOTAL_BYTES) {
      showStatus("The selected files must be no larger than 50 MB total.", true);
      return;
    }
    if (!window.PDFLib) {
      showStatus("The PDF library didn't load. Refresh the page and try again.", true);
      return;
    }

    form.after(statusElement);
    setBusy(true);
    showStatus("Processing files in your browser…");
    try {
      const mode = form.dataset.mode;
      let result;
      let filename;
      let completionMessage = "Done.";

      if (mode === "images") {
        result = await imageToPdf(files);
        filename = `merged-images-${timestampForFilename()}.pdf`;
      } else if (mode === "pdfs") {
        result = await mergePdfs(files);
        filename = `merged-${timestampForFilename()}.pdf`;
      } else {
        const [file] = files;
        if (fileExtension(file.name) !== ".pdf") {
          throw new Error(`Please select a PDF file: ${file.name}`);
        }
        if (file.size <= COMPRESSION_CONFIG.inputThresholdBytes) {
          showStatus("This PDF is 1 MiB or smaller, so compression wasn't needed.");
          return;
        }
        showStatus("Compressing pages and selecting the smallest result…");
        const compressionLevelField = form.elements.namedItem("compression-level");
        const compressionLevel = compressionLevelField instanceof HTMLSelectElement
          ? compressionLevelField.value
          : "medium";
        const compressed = await compressPdf(new Uint8Array(await file.arrayBuffer()), compressionLevel);
        if (!compressed.compressed) {
          const message = "Compression couldn't make this PDF smaller. Try High compression, or this PDF may already be compressed.";
          showStatus(message, true);
          return;
        }
        result = compressed.bytes;
        filename = `${file.name.replace(/\.pdf$/i, "")}-compressed.pdf`;
        completionMessage = `Compressed to ${formatFileSize(result.length)}. Text is no longer selectable.`;
      }

      downloadPdf(result, filename);
      showStatus(`${completionMessage} Your PDF download has started.`);
    } catch (error) {
      showStatus(error instanceof Error ? error.message : "Couldn't process these files.", true);
    } finally {
      setBusy(false);
    }
  });
}

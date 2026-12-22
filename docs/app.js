const MAX_FILES = 20;
const MAX_TOTAL_BYTES = 25 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 16_000_000;
const IMAGE_EXTENSIONS = new Set([".bmp", ".gif", ".jpeg", ".jpg", ".png", ".webp"]);
const statusElement = document.querySelector("#status");

function showStatus(message, isError = false) {
  statusElement.textContent = message;
  statusElement.classList.toggle("error", isError);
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

  for (const file of files) {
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

  for (const file of files) {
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

for (const form of document.querySelectorAll("form[data-mode]")) {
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
      showStatus("The selected files must be no larger than 25 MB total.", true);
      return;
    }
    if (!window.PDFLib) {
      showStatus("The PDF library didn't load. Refresh the page and try again.", true);
      return;
    }

    const button = form.querySelector("button");
    button.disabled = true;
    showStatus("Processing files in your browser…");
    try {
      const isImages = form.dataset.mode === "images";
      const result = isImages ? await imageToPdf(files) : await mergePdfs(files);
      downloadPdf(result, isImages ? "merged-images.pdf" : "merged-pdfs.pdf");
      showStatus("Done. Your PDF download has started.");
    } catch (error) {
      showStatus(error instanceof Error ? error.message : "Couldn't process these files.", true);
    } finally {
      button.disabled = false;
    }
  });
}

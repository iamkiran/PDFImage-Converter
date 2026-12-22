import argparse
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image
from pypdf import PdfWriter


IMAGE_INPUT_DIR = Path("images")
IMAGE_OUTPUT_DIR = Path("merged-images")
PDF_INPUT_DIR = Path("pdf")
PDF_OUTPUT_DIR = Path(
    f"merged-pdfs-{datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')}"
)
IMAGE_EXTENSIONS = {".bmp", ".gif", ".jpeg", ".jpg", ".png", ".tif", ".tiff", ".webp"}


def list_files(input_dir: Path, extensions: set[str]) -> list[Path]:
    return sorted(
        (
            path
            for path in input_dir.iterdir()
            if path.is_file() and path.suffix.lower() in extensions
        ),
        key=lambda path: path.name.casefold(),
    )


def output_path(output_dir: Path, prefix: str) -> Path:
    output_dir.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    return output_dir / f"{prefix}{timestamp}.pdf"


def merge_images(
    input_dir: Path = IMAGE_INPUT_DIR, output_dir: Path = IMAGE_OUTPUT_DIR
) -> Path:
    image_paths = list_files(input_dir, IMAGE_EXTENSIONS)
    if not image_paths:
        raise FileNotFoundError(f"No supported images found in {input_dir}")

    pages = []
    for image_path in image_paths:
        with Image.open(image_path) as image:
            pages.append(image.convert("RGB"))

    result_path = output_path(output_dir, "merged-images-")
    try:
        pages[0].save(result_path, save_all=True, append_images=pages[1:])
    finally:
        for page in pages:
            page.close()

    print(f"Created {result_path} from {len(image_paths)} images")
    return result_path


def merge_pdfs(
    input_dir: Path = PDF_INPUT_DIR, output_dir: Path = PDF_OUTPUT_DIR
) -> Path:
    pdf_paths = list_files(input_dir, {".pdf"})
    if not pdf_paths:
        raise FileNotFoundError(f"No PDF files found in {input_dir}")

    result_path = output_path(output_dir, "merged-pdfs-")
    writer = PdfWriter()
    try:
        for pdf_path in pdf_paths:
            writer.append(pdf_path)
        with result_path.open("wb") as output_file:
            writer.write(output_file)
    finally:
        writer.close()

    print(f"Created {result_path} from {len(pdf_paths)} PDF files")
    return result_path


def main(mode: str = "all") -> None:
    if mode == "images":
        merge_images()
        return
    if mode == "pdfs":
        merge_pdfs()
        return

    image_paths = list_files(IMAGE_INPUT_DIR, IMAGE_EXTENSIONS)
    pdf_paths = list_files(PDF_INPUT_DIR, {".pdf"})
    if not image_paths and not pdf_paths:
        raise FileNotFoundError(
            "No supported images found in images/ and no PDF files found in pdf/"
        )

    if image_paths:
        merge_images()
    if pdf_paths:
        merge_pdfs()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Merge images or PDF files.")
    parser.add_argument(
        "mode",
        choices=("images", "pdfs", "all"),
        nargs="?",
        default="all",
        help="input type to merge (default: merge both available types)",
    )
    main(parser.parse_args().mode)

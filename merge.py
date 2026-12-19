from datetime import datetime, timezone

from pypdf import PdfWriter


pdf_files = ["Cancelled-cheque-smutt.pdf", "Adobe Scan 19 Dec 2026.pdf"]
writer = PdfWriter()

# Append every PDF in the array, in order.
for pdf_file in pdf_files:
    writer.append(pdf_file)

timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
output_path = f"merged{timestamp}.pdf"

with open(output_path, "wb") as output_file:
    writer.write(output_file)

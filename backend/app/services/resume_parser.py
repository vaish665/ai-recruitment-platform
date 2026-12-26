from pathlib import Path
import uuid
import fitz  # PyMuPDF
from fastapi import HTTPException, UploadFile, status
from app.core.config import settings


async def save_and_extract_pdf(upload: UploadFile) -> dict:
    filename = upload.filename or "resume.pdf"
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF files (.pdf) are allowed for resume upload.",
        )

    content = await upload.read()
    max_bytes = settings.MAX_RESUME_SIZE_MB * 1024 * 1024
    if len(content) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File exceeds maximum size of {settings.MAX_RESUME_SIZE_MB} MB.",
        )
    if not content.startswith(b"%PDF-"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid PDF signature. Please upload a genuine PDF resume.",
        )

    safe_name = f"{uuid.uuid4().hex}.pdf"
    dest_dir = Path(settings.UPLOAD_DIR)
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest_path = dest_dir / safe_name
    dest_path.write_bytes(content)

    # Extract text with PyMuPDF
    extracted_pages = []
    try:
        with fitz.open(stream=content, filetype="pdf") as doc:
            for page in doc:
                extracted_pages.append(page.get_text("text"))
    except Exception as exc:
        dest_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Failed to parse PDF text: {str(exc)[:150]}",
        )

    raw_text = "\n".join(extracted_pages).strip()
    return {
        "original_filename": filename[:255],
        "stored_path": str(dest_path),
        "file_size": len(content),
        "mime_type": "application/pdf",
        "raw_text": raw_text,
    }

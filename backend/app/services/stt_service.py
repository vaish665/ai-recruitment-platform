import httpx
from app.core.config import settings


async def transcribe_audio_bytes(filename: str, content: bytes, content_type: str = "audio/webm") -> dict:
    """Delegate audio transcription to configured STT API (Whisper-compatible)."""
    if not settings.STT_API_URL.strip() or not settings.STT_API_KEY.strip():
        return {
            "configured": False,
            "transcript": None,
            "message": "Server-side STT is not configured (set STT_API_URL & STT_API_KEY in backend/.env). Use browser voice dictation or typed answer instead.",
        }

    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.post(
            settings.STT_API_URL.strip(),
            headers={"Authorization": f"Bearer {settings.STT_API_KEY.strip()}"},
            files={"file": (filename, content, content_type)},
            data={"model": "whisper-1"},
        )
        resp.raise_for_status()
        text = resp.json().get("text", "")
        return {"configured": True, "transcript": text, "message": "Transcribed successfully."}

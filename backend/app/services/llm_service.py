import json
import httpx
from app.core.config import settings


def llm_status() -> dict:
    if settings.OPENAI_API_KEY.strip():
        return {"configured": True, "provider": "openai", "model": settings.OPENAI_MODEL}
    if settings.GEMINI_API_KEY.strip():
        return {"configured": True, "provider": "gemini", "model": "gemini-2.0-flash"}
    return {"configured": False, "provider": "structured_fallback", "model": "local-templates"}


async def generate_llm_text(system_prompt: str, user_prompt: str) -> tuple[str | None, str]:
    """Call configured LLM provider (OpenAI or Gemini) or return (None, 'structured_fallback')."""
    if settings.OPENAI_API_KEY.strip():
        try:
            async with httpx.AsyncClient(timeout=25.0) as client:
                resp = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {settings.OPENAI_API_KEY.strip()}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": settings.OPENAI_MODEL,
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt},
                        ],
                        "temperature": 0.4,
                    },
                )
                resp.raise_for_status()
                text = resp.json()["choices"][0]["message"]["content"]
                return text, "openai"
        except Exception:
            return None, "structured_fallback"

    if settings.GEMINI_API_KEY.strip():
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={settings.GEMINI_API_KEY.strip()}"
            async with httpx.AsyncClient(timeout=25.0) as client:
                resp = await client.post(
                    url,
                    json={
                        "contents": [
                            {"role": "user", "parts": [{"text": f"{system_prompt}\n\n{user_prompt}"}]}
                        ]
                    },
                )
                resp.raise_for_status()
                data = resp.json()
                text = data["candidates"][0]["content"]["parts"][0]["text"]
                return text, "gemini"
        except Exception:
            return None, "structured_fallback"

    return None, "structured_fallback"


def try_parse_json(text: str | None):
    if not text:
        return None
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.strip("`").removeprefix("json").strip()
    try:
        return json.loads(cleaned)
    except Exception:
        return None

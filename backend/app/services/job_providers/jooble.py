from datetime import datetime
import httpx
from app.core.config import settings
from app.core.security import is_safe_http_url
from app.services.job_providers.base import (
    BaseJobProvider,
    NormalizedJob,
    infer_experience_level,
    infer_work_mode,
    strip_html,
)


class JoobleProvider(BaseJobProvider):
    slug = "jooble"
    name = "Jooble"
    requires_api_key = True
    docs_url = "https://jooble.org/api/about"

    def is_configured(self) -> bool:
        return bool(settings.JOOBLE_API_KEY.strip())

    async def fetch_jobs(
        self,
        query: str = "software developer",
        location: str = "India",
        limit: int = 25,
    ) -> list[NormalizedJob]:
        if not self.is_configured():
            return []

        url = f"https://jooble.org/api/{settings.JOOBLE_API_KEY.strip()}"
        payload = {"keywords": query or "software", "location": location or "India", "ResultOnPage": min(limit, 50)}

        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(url, json=payload)
            resp.raise_for_status()
            data = resp.json()

        jobs: list[NormalizedJob] = []
        for item in (data.get("jobs") or [])[:limit]:
            apply_url = item.get("link") or ""
            if not is_safe_http_url(apply_url):
                continue
            title = (item.get("title") or "").strip()
            company = (item.get("company") or "Unknown Company").strip()
            loc = (item.get("location") or location or "India").strip()
            desc = strip_html(item.get("snippet") or "")
            sal_display = (item.get("salary") or "").strip() or None
            posted_at = None
            updated = item.get("updated")
            if updated:
                try:
                    posted_at = datetime.fromisoformat(updated.replace("Z", "+00:00"))
                except ValueError:
                    posted_at = None

            jobs.append(
                NormalizedJob(
                    external_id=str(item.get("id") or ""),
                    title=title,
                    company=company,
                    location=loc,
                    country="India" if "india" in loc.lower() else location or "India",
                    work_mode=infer_work_mode(f"{title} {loc} {desc}"),
                    job_type=(item.get("type") or "Full-time").strip() or "Full-time",
                    experience_level=infer_experience_level(title, desc),
                    description=desc or "View official listing for details.",
                    apply_url=apply_url,
                    salary_display=sal_display,
                    posted_at=posted_at,
                )
            )
        return jobs

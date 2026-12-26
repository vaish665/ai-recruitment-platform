from datetime import datetime
import httpx
from app.core.config import settings
from app.core.security import is_safe_http_url
from app.services.job_providers.base import (
    BaseJobProvider,
    NormalizedJob,
    infer_experience_level,
    strip_html,
)


class RemotiveProvider(BaseJobProvider):
    slug = "remotive"
    name = "Remotive (Public API)"
    requires_api_key = False
    docs_url = "https://remotive.com/api-documentation"

    def is_configured(self) -> bool:
        return bool(settings.ENABLE_REMOTIVE)

    async def fetch_jobs(
        self,
        query: str = "software developer",
        location: str = "India",
        limit: int = 25,
    ) -> list[NormalizedJob]:
        if not self.is_configured():
            return []

        url = "https://remotive.com/api/remote-jobs"
        params = {"search": query or "software", "limit": min(limit, 50)}
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            data = resp.json()

        jobs: list[NormalizedJob] = []
        for item in (data.get("jobs") or [])[:limit]:
            apply_url = item.get("url") or ""
            if not is_safe_http_url(apply_url):
                continue
            title = (item.get("title") or "").strip()
            company = (item.get("company_name") or "Unknown Company").strip()
            loc = (item.get("candidate_required_location") or "Worldwide (Remote)").strip()
            desc = strip_html(item.get("description") or "")[:4000]
            sal_display = (item.get("salary") or "").strip() or None
            posted_at = None
            pub = item.get("publication_date")
            if pub:
                try:
                    posted_at = datetime.fromisoformat(pub.replace("Z", "+00:00"))
                except ValueError:
                    posted_at = None

            country = "India" if "india" in loc.lower() or "worldwide" in loc.lower() or "anywhere" in loc.lower() else loc
            tags = [str(t) for t in (item.get("tags") or [])[:10]]
            job_type = (item.get("job_type") or "Full-time").replace("_", " ").title()
            jobs.append(
                NormalizedJob(
                    external_id=str(item.get("id") or ""),
                    title=title,
                    company=company,
                    location=loc,
                    country=country,
                    work_mode="remote",
                    job_type=job_type,
                    experience_level=infer_experience_level(title, desc),
                    description=desc or "View official listing for full description.",
                    apply_url=apply_url,
                    salary_display=sal_display,
                    required_skills=tags,
                    posted_at=posted_at,
                )
            )
        return jobs

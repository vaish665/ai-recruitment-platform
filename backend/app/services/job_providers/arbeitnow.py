from datetime import datetime, timezone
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


class ArbeitnowProvider(BaseJobProvider):
    slug = "arbeitnow"
    name = "Arbeitnow (Public API)"
    requires_api_key = False
    docs_url = "https://www.arbeitnow.com/blog/job-board-api"

    def is_configured(self) -> bool:
        return bool(settings.ENABLE_ARBEITNOW)

    async def fetch_jobs(
        self,
        query: str = "software developer",
        location: str = "India",
        limit: int = 25,
    ) -> list[NormalizedJob]:
        if not self.is_configured():
            return []

        url = "https://www.arbeitnow.com/api/job-board-api"
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.get(url)
            resp.raise_for_status()
            data = resp.json()

        q_lower = (query or "").strip().lower()
        q_tokens = [t for t in q_lower.split() if len(t) >= 3]

        jobs: list[NormalizedJob] = []
        for item in data.get("data") or []:
            if len(jobs) >= limit:
                break
            apply_url = item.get("url") or ""
            if not is_safe_http_url(apply_url):
                continue
            title = (item.get("title") or "").strip()
            desc = strip_html(item.get("description") or "")[:4000]
            tags = [str(t) for t in (item.get("tags") or [])[:10]]

            if q_tokens:
                blob = f"{title} {' '.join(tags)}".lower()
                if not any(tok in blob for tok in q_tokens):
                    continue

            company = (item.get("company_name") or "Unknown Company").strip()
            loc = (item.get("location") or "Remote").strip()
            is_remote = bool(item.get("remote"))
            posted_at = None
            ts = item.get("created_at")
            if ts:
                try:
                    posted_at = datetime.fromtimestamp(float(ts), tz=timezone.utc)
                except Exception:
                    posted_at = None

            job_types = item.get("job_types") or []
            job_type = job_types[0] if job_types else "Full-time"

            jobs.append(
                NormalizedJob(
                    external_id=str(item.get("slug") or ""),
                    title=title,
                    company=company,
                    location=loc,
                    country="Remote" if is_remote else loc,
                    work_mode=infer_work_mode(f"{title} {loc} {desc}", remote_flag=is_remote),
                    job_type=str(job_type),
                    experience_level=infer_experience_level(title, desc),
                    description=desc or "View official listing for full description.",
                    apply_url=apply_url,
                    required_skills=tags,
                    posted_at=posted_at,
                )
            )
        return jobs

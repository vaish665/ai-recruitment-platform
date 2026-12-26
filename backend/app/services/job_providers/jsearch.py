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


class JSearchProvider(BaseJobProvider):
    slug = "jsearch"
    name = "JSearch (RapidAPI)"
    requires_api_key = True
    docs_url = "https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch"

    def is_configured(self) -> bool:
        return bool(settings.JSEARCH_API_KEY.strip())

    async def fetch_jobs(
        self,
        query: str = "software developer",
        location: str = "India",
        limit: int = 25,
    ) -> list[NormalizedJob]:
        if not self.is_configured():
            return []

        url = f"https://{settings.JSEARCH_API_HOST}/search"
        headers = {
            "X-RapidAPI-Key": settings.JSEARCH_API_KEY.strip(),
            "X-RapidAPI-Host": settings.JSEARCH_API_HOST.strip(),
        }
        q_text = f"{query} in {location}" if location else query
        params = {"query": q_text, "page": "1", "num_pages": "1"}

        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.get(url, headers=headers, params=params)
            resp.raise_for_status()
            data = resp.json()

        jobs: list[NormalizedJob] = []
        for item in (data.get("data") or [])[:limit]:
            apply_url = item.get("job_apply_link") or item.get("job_google_link") or ""
            if not is_safe_http_url(apply_url):
                continue
            title = (item.get("job_title") or "").strip()
            company = (item.get("employer_name") or "Unknown Company").strip()
            city = item.get("job_city") or ""
            state = item.get("job_state") or ""
            country = item.get("job_country") or location or "India"
            loc = ", ".join(p for p in [city, state, country] if p) or country
            desc = strip_html(item.get("job_description") or "")
            is_remote = bool(item.get("job_is_remote"))
            sal_min = item.get("job_min_salary")
            sal_max = item.get("job_max_salary")
            sal_cur = item.get("job_salary_currency") or ""
            sal_display = None
            if sal_min or sal_max:
                if sal_min and sal_max:
                    sal_display = f"{sal_cur} {int(sal_min):,} – {int(sal_max):,}".strip()
                elif sal_min:
                    sal_display = f"{sal_cur} {int(sal_min):,}+".strip()
                else:
                    sal_display = f"Up to {sal_cur} {int(sal_max):,}".strip()

            posted_at = None
            ts = item.get("job_posted_at_timestamp")
            if ts:
                try:
                    posted_at = datetime.fromtimestamp(float(ts), tz=timezone.utc)
                except Exception:
                    posted_at = None

            emp_type = (item.get("job_employment_type") or "Full-time").replace("_", " ").title()
            jobs.append(
                NormalizedJob(
                    external_id=str(item.get("job_id") or ""),
                    title=title,
                    company=company,
                    location=loc,
                    country="India" if country.upper() in ("IN", "INDIA") else country,
                    work_mode=infer_work_mode(f"{title} {desc}", remote_flag=is_remote),
                    job_type=emp_type,
                    experience_level=infer_experience_level(title, desc),
                    description=desc[:4000] if desc else "View official listing for details.",
                    apply_url=apply_url,
                    salary_min=float(sal_min) if sal_min is not None else None,
                    salary_max=float(sal_max) if sal_max is not None else None,
                    salary_currency=sal_cur or None,
                    salary_display=sal_display,
                    required_skills=list(item.get("job_required_skills") or [])[:12],
                    posted_at=posted_at,
                )
            )
        return jobs

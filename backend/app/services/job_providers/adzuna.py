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


class AdzunaIndiaProvider(BaseJobProvider):
    slug = "adzuna_in"
    name = "Adzuna India"
    requires_api_key = True
    docs_url = "https://developer.adzuna.com/"

    def is_configured(self) -> bool:
        return bool(settings.ADZUNA_APP_ID.strip() and settings.ADZUNA_APP_KEY.strip())

    async def fetch_jobs(
        self,
        query: str = "software developer",
        location: str = "India",
        limit: int = 25,
    ) -> list[NormalizedJob]:
        if not self.is_configured():
            return []

        url = "https://api.adzuna.com/v1/api/jobs/in/search/1"
        params = {
            "app_id": settings.ADZUNA_APP_ID.strip(),
            "app_key": settings.ADZUNA_APP_KEY.strip(),
            "results_per_page": min(limit, 50),
            "what": query or "software",
            "where": "" if location.lower() in ("india", "all", "") else location,
            "content-type": "application/json",
        }
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            data = resp.json()

        jobs: list[NormalizedJob] = []
        for item in data.get("results", []):
            apply_url = item.get("redirect_url") or ""
            if not is_safe_http_url(apply_url):
                continue
            title = (item.get("title") or "").strip()
            company = (item.get("company", {}) or {}).get("display_name") or "Unknown Company"
            loc = (item.get("location", {}) or {}).get("display_name") or "India"
            desc = strip_html(item.get("description") or "")
            sal_min = item.get("salary_min")
            sal_max = item.get("salary_max")
            sal_display = None
            if sal_min or sal_max:
                if sal_min and sal_max:
                    sal_display = f"INR {int(sal_min):,} – {int(sal_max):,}"
                elif sal_min:
                    sal_display = f"INR {int(sal_min):,}+"
                else:
                    sal_display = f"Up to INR {int(sal_max):,}"

            posted_at = None
            created_str = item.get("created")
            if created_str:
                try:
                    posted_at = datetime.fromisoformat(created_str.replace("Z", "+00:00"))
                except ValueError:
                    posted_at = datetime.now(timezone.utc)

            contract = (item.get("contract_type") or item.get("contract_time") or "Full-time").replace("_", " ").title()
            jobs.append(
                NormalizedJob(
                    external_id=str(item.get("id") or ""),
                    title=title,
                    company=company,
                    location=loc,
                    country="India",
                    work_mode=infer_work_mode(f"{title} {loc} {desc}"),
                    job_type=contract,
                    experience_level=infer_experience_level(title, desc),
                    description=desc or "View official listing for full description.",
                    apply_url=apply_url,
                    salary_min=float(sal_min) if sal_min is not None else None,
                    salary_max=float(sal_max) if sal_max is not None else None,
                    salary_currency="INR" if (sal_min or sal_max) else None,
                    salary_display=sal_display,
                    posted_at=posted_at,
                )
            )
        return jobs

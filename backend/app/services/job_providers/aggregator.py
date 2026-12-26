from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.core.security import is_safe_http_url
from app.models.job import Job, JobSource
from app.services.job_providers.adzuna import AdzunaIndiaProvider
from app.services.job_providers.arbeitnow import ArbeitnowProvider
from app.services.job_providers.base import BaseJobProvider, compute_dedup_hash
from app.services.job_providers.jooble import JoobleProvider
from app.services.job_providers.jsearch import JSearchProvider
from app.services.job_providers.remotive import RemotiveProvider
from app.services.nlp_matcher import extract_skills_from_text

ALL_PROVIDERS: list[BaseJobProvider] = [
    AdzunaIndiaProvider(),
    JSearchProvider(),
    JoobleProvider(),
    RemotiveProvider(),
    ArbeitnowProvider(),
]


def ensure_job_sources(db: Session) -> None:
    """Seed or update metadata rows for every provider adapter & manual verified source."""
    for provider in ALL_PROVIDERS:
        configured = provider.is_configured()
        src = db.query(JobSource).filter(JobSource.slug == provider.slug).first()
        if not src:
            src = JobSource(
                slug=provider.slug,
                name=provider.name,
                provider_type="external_api",
                is_enabled=True,
                is_configured=configured,
                requires_api_key=provider.requires_api_key,
                docs_url=provider.docs_url,
                last_sync_status="never_synced" if configured else "not_configured",
            )
            db.add(src)
        else:
            src.is_configured = configured
            src.name = provider.name
            src.docs_url = provider.docs_url
            if not configured and src.last_sync_status == "never_synced":
                src.last_sync_status = "not_configured"

    manual = db.query(JobSource).filter(JobSource.slug == "manual_verified").first()
    if not manual:
        db.add(
            JobSource(
                slug="manual_verified",
                name="Verified Manual Listings",
                provider_type="manual_verified",
                is_enabled=True,
                is_configured=True,
                requires_api_key=False,
                docs_url="",
                last_sync_status="ok",
            )
        )
    db.commit()


async def sync_all_providers(
    db: Session,
    query: str = "software developer",
    location: str = "India",
    limit_per_provider: int = 25,
) -> dict:
    """Fetch genuine vacancies from all enabled & configured providers and deduplicate into DB."""
    ensure_job_sources(db)
    now = datetime.now(timezone.utc)
    summary = {
        "synced_at": now.isoformat(),
        "total_inserted": 0,
        "total_updated": 0,
        "total_duplicates_skipped": 0,
        "providers": [],
    }

    for provider in ALL_PROVIDERS:
        src = db.query(JobSource).filter(JobSource.slug == provider.slug).first()
        if not src or not src.is_enabled:
            summary["providers"].append({
                "slug": provider.slug,
                "name": provider.name,
                "status": "disabled",
                "inserted": 0,
                "updated": 0,
                "message": "Provider disabled by administrator.",
            })
            continue

        if not provider.is_configured():
            src.is_configured = False
            src.last_sync_status = "not_configured"
            src.last_error = "API key not configured in backend environment variables."
            db.commit()
            summary["providers"].append({
                "slug": provider.slug,
                "name": provider.name,
                "status": "not_configured",
                "inserted": 0,
                "updated": 0,
                "message": "Not connected — add API key in backend/.env to enable.",
            })
            continue

        inserted = 0
        updated = 0
        duplicates = 0
        try:
            fetched = await provider.fetch_jobs(query=query, location=location, limit=limit_per_provider)
            for item in fetched:
                if not item.title or not is_safe_http_url(item.apply_url):
                    continue
                dedup_hash = compute_dedup_hash(item.title, item.company, item.location, item.apply_url)
                existing = db.query(Job).filter(Job.dedup_hash == dedup_hash).first()

                skills = item.required_skills or extract_skills_from_text(f"{item.title} {item.description}")
                if existing:
                    if existing.source_id == src.id:
                        existing.last_fetched_at = now
                        existing.salary_display = item.salary_display or existing.salary_display
                        existing.required_skills = skills or existing.required_skills
                        updated += 1
                    else:
                        duplicates += 1
                    continue

                job = Job(
                    source_id=src.id,
                    external_id=item.external_id,
                    dedup_hash=dedup_hash,
                    is_external=True,
                    is_verified=True,
                    verification_note=f"Fetched from {provider.name}",
                    title=item.title[:255],
                    company=item.company[:180],
                    location=item.location[:200],
                    country=item.country[:80],
                    work_mode=item.work_mode,
                    job_type=item.job_type[:60],
                    experience_level=item.experience_level[:60],
                    salary_min=item.salary_min,
                    salary_max=item.salary_max,
                    salary_currency=item.salary_currency,
                    salary_display=item.salary_display,
                    required_skills=skills[:15],
                    description=item.description,
                    apply_url=item.apply_url[:1000],
                    posted_at=item.posted_at,
                    last_fetched_at=now,
                    status="active",
                )
                db.add(job)
                inserted += 1

            src.last_sync_at = now
            src.last_sync_status = "ok"
            src.last_error = None
            src.jobs_fetched_count = (
                db.query(Job).filter(Job.source_id == src.id, Job.status == "active").count() + inserted
            )
            db.commit()

            # Recompute accurate active count
            src.jobs_fetched_count = db.query(Job).filter(Job.source_id == src.id, Job.status == "active").count()
            db.commit()

            summary["total_inserted"] += inserted
            summary["total_updated"] += updated
            summary["total_duplicates_skipped"] += duplicates
            summary["providers"].append({
                "slug": provider.slug,
                "name": provider.name,
                "status": "ok",
                "inserted": inserted,
                "updated": updated,
                "duplicates_skipped": duplicates,
                "message": f"Fetched {inserted + updated} live listings.",
            })
        except Exception as exc:
            db.rollback()
            src = db.query(JobSource).filter(JobSource.slug == provider.slug).first()
            if src:
                src.last_sync_at = now
                src.last_sync_status = "error"
                src.last_error = str(exc)[:500]
                db.commit()
            summary["providers"].append({
                "slug": provider.slug,
                "name": provider.name,
                "status": "error",
                "inserted": 0,
                "updated": 0,
                "message": f"Sync error: {str(exc)[:200]}",
            })

    return summary

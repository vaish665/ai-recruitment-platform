from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.deps import get_optional_user, require_role
from app.models.job import Job, JobSource, SavedJob
from app.models.user import Candidate, User
from app.services.job_providers.aggregator import ensure_job_sources, sync_all_providers

router = APIRouter(prefix="/jobs", tags=["Real-Time Jobs"])


class RefreshRequest(BaseModel):
    query: str = "software developer"
    location: str = "India"
    limit_per_provider: int = 25


class ReportRequest(BaseModel):
    reason: str = "Job link expired or unavailable"


def _serialize_job(job: Job, saved_ids: set[str] | None = None) -> dict:
    return {
        "id": job.id,
        "title": job.title,
        "company": job.company,
        "location": job.location,
        "country": job.country,
        "work_mode": job.work_mode,
        "job_type": job.job_type,
        "experience_level": job.experience_level,
        "salary_min": job.salary_min,
        "salary_max": job.salary_max,
        "salary_currency": job.salary_currency,
        "salary_display": job.salary_display,
        "required_skills": job.required_skills or [],
        "description": job.description,
        "apply_url": job.apply_url,
        "is_external": job.is_external,
        "is_verified": job.is_verified,
        "verification_note": job.verification_note,
        "source_slug": job.source.slug if job.source else "manual_verified",
        "source_name": job.source.name if job.source else "Verified Manual Listings",
        "posted_at": job.posted_at.isoformat() if job.posted_at else None,
        "last_fetched_at": job.last_fetched_at.isoformat() if job.last_fetched_at else None,
        "status": job.status,
        "is_saved": job.id in saved_ids if saved_ids is not None else False,
    }


@router.get("/providers")
def list_providers(db: Session = Depends(get_db)):
    ensure_job_sources(db)
    sources = db.query(JobSource).order_by(JobSource.provider_type.asc(), JobSource.name.asc()).all()
    return {
        "providers": [
            {
                "id": s.id,
                "slug": s.slug,
                "name": s.name,
                "provider_type": s.provider_type,
                "is_enabled": s.is_enabled,
                "is_configured": s.is_configured,
                "requires_api_key": s.requires_api_key,
                "docs_url": s.docs_url,
                "last_sync_at": s.last_sync_at.isoformat() if s.last_sync_at else None,
                "last_sync_status": s.last_sync_status,
                "last_error": s.last_error,
                "active_jobs_count": db.query(Job).filter(Job.source_id == s.id, Job.status == "active").count(),
            }
            for s in sources
        ]
    }


@router.post("/refresh")
async def refresh_jobs(payload: RefreshRequest | None = None, db: Session = Depends(get_db)):
    req = payload or RefreshRequest()
    return await sync_all_providers(
        db=db,
        query=req.query.strip() or "software developer",
        location=req.location.strip() or "India",
        limit_per_provider=max(5, min(req.limit_per_provider, 50)),
    )


@router.get("/saved/me")
def list_saved_jobs(user: User = Depends(require_role("candidate")), db: Session = Depends(get_db)):
    cand = db.query(Candidate).filter(Candidate.user_id == user.id).first()
    if not cand:
        return {"items": []}
    rows = db.query(SavedJob).filter(SavedJob.candidate_id == cand.id).order_by(SavedJob.created_at.desc()).all()
    items = []
    for row in rows:
        job = db.query(Job).filter(Job.id == row.job_id).first()
        if job:
            items.append(_serialize_job(job, saved_ids={job.id}))
    return {"items": items}


@router.get("")
def list_jobs(
    q: str = Query(default="", max_length=120),
    location: str = Query(default="", max_length=120),
    work_mode: str = Query(default=""),
    job_type: str = Query(default=""),
    experience_level: str = Query(default=""),
    source_type: str = Query(default=""),  # external | manual
    min_salary: float | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=60),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    ensure_job_sources(db)
    query = db.query(Job).filter(Job.status == "active")

    if q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Job.title.ilike(like),
                Job.company.ilike(like),
                Job.description.ilike(like),
                Job.location.ilike(like),
            )
        )
    if location.strip():
        like_loc = f"%{location.strip()}%"
        query = query.filter(or_(Job.location.ilike(like_loc), Job.country.ilike(like_loc)))
    if work_mode.strip():
        query = query.filter(Job.work_mode == work_mode.strip().lower())
    if job_type.strip():
        query = query.filter(Job.job_type.ilike(f"%{job_type.strip()}%"))
    if experience_level.strip():
        query = query.filter(Job.experience_level.ilike(f"%{experience_level.strip()}%"))
    if source_type == "external":
        query = query.filter(Job.is_external == True)
    elif source_type == "manual":
        query = query.filter(Job.is_external == False)
    if min_salary is not None:
        query = query.filter(or_(Job.salary_min >= min_salary, Job.salary_max >= min_salary))

    total = query.count()
    items = (
        query.order_by(Job.last_fetched_at.desc(), Job.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    saved_ids: set[str] | None = None
    if current_user and current_user.role == "candidate":
        cand = db.query(Candidate).filter(Candidate.user_id == current_user.id).first()
        if cand:
            saved_ids = {r.job_id for r in db.query(SavedJob.job_id).filter(SavedJob.candidate_id == cand.id).all()}

    # Most recent fetch timestamp across active external jobs
    latest_external = (
        db.query(Job.last_fetched_at)
        .filter(Job.is_external == True, Job.last_fetched_at.isnot(None))
        .order_by(Job.last_fetched_at.desc())
        .first()
    )

    return {
        "items": [_serialize_job(j, saved_ids) for j in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "last_external_sync_at": latest_external[0].isoformat() if latest_external and latest_external[0] else None,
        "data_integrity_note": "Listings are sourced strictly from authorized external job APIs or admin/recruiter-verified manual postings. No synthetic jobs are generated.",
    }


@router.get("/{job_id}")
def get_job(
    job_id: str,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job listing not found.")
    saved_ids = None
    if current_user and current_user.role == "candidate":
        cand = db.query(Candidate).filter(Candidate.user_id == current_user.id).first()
        if cand:
            saved = db.query(SavedJob).filter(SavedJob.candidate_id == cand.id, SavedJob.job_id == job.id).first()
            saved_ids = {job.id} if saved else set()
    return _serialize_job(job, saved_ids)


@router.post("/{job_id}/save", status_code=status.HTTP_201_CREATED)
def save_job(job_id: str, user: User = Depends(require_role("candidate")), db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    cand = db.query(Candidate).filter(Candidate.user_id == user.id).first()
    if not cand:
        cand = Candidate(user_id=user.id, location="India", skills=[])
        db.add(cand)
        db.flush()
    existing = db.query(SavedJob).filter(SavedJob.candidate_id == cand.id, SavedJob.job_id == job_id).first()
    if not existing:
        db.add(SavedJob(candidate_id=cand.id, job_id=job_id))
        db.commit()
    return {"saved": True, "job_id": job_id}


@router.delete("/{job_id}/save")
def unsave_job(job_id: str, user: User = Depends(require_role("candidate")), db: Session = Depends(get_db)):
    cand = db.query(Candidate).filter(Candidate.user_id == user.id).first()
    if cand:
        db.query(SavedJob).filter(SavedJob.candidate_id == cand.id, SavedJob.job_id == job_id).delete()
        db.commit()
    return {"saved": False, "job_id": job_id}


@router.post("/{job_id}/report")
def report_job(job_id: str, payload: ReportRequest, db: Session = Depends(get_db)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    job.status = "reported"
    job.report_reason = payload.reason.strip()[:400]
    db.commit()
    return {"reported": True, "job_id": job_id, "status": job.status}

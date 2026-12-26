from datetime import datetime, timezone
import hashlib
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.deps import require_role
from app.core.security import is_safe_http_url
from app.models.assessment import Assessment, CodingResult, Interview
from app.models.intelligence import ActivityLog
from app.models.job import Application, Job, JobSource
from app.models.user import User
from app.services.job_providers.aggregator import ensure_job_sources

router = APIRouter(prefix="/admin", tags=["Admin Portal"])


class UserActiveUpdate(BaseModel):
    is_active: bool


class ProviderToggleUpdate(BaseModel):
    is_enabled: bool


class JobStatusUpdate(BaseModel):
    status: str = Field(pattern="^(active|expired|reported|closed)$")


class ManualJobCreate(BaseModel):
    title: str = Field(min_length=2, max_length=255)
    company: str = Field(min_length=2, max_length=180)
    location: str = Field(default="India", max_length=200)
    work_mode: str = Field(default="hybrid", pattern="^(remote|hybrid|onsite|unknown)$")
    job_type: str = "Full-time"
    experience_level: str = "Fresher"
    salary_display: str | None = None
    required_skills: list[str] = []
    description: str = Field(min_length=10)
    apply_url: str


@router.get("/overview")
def admin_overview(user: User = Depends(require_role("admin")), db: Session = Depends(get_db)):
    ensure_job_sources(db)
    return {
        "total_candidates": db.query(User).filter(User.role == "candidate").count(),
        "total_recruiters": db.query(User).filter(User.role == "recruiter").count(),
        "total_jobs": db.query(Job).count(),
        "active_jobs": db.query(Job).filter(Job.status == "active").count(),
        "external_jobs": db.query(Job).filter(Job.is_external == True).count(),
        "manual_jobs": db.query(Job).filter(Job.is_external == False).count(),
        "reported_or_expired_jobs": db.query(Job).filter(Job.status.in_(["reported", "expired"])).count(),
        "total_applications": db.query(Application).count(),
        "assessment_stats": {
            "mock_tests_submitted": db.query(Assessment).filter(Assessment.status == "submitted").count(),
            "voice_interviews_completed": db.query(Interview).filter(Interview.status == "completed").count(),
            "coding_submissions": db.query(CodingResult).count(),
        },
    }


@router.get("/users")
def list_users(user: User = Depends(require_role("admin")), db: Session = Depends(get_db)):
    rows = db.query(User).order_by(User.created_at.desc()).all()
    return {
        "items": [
            {
                "id": u.id,
                "email": u.email,
                "full_name": u.full_name,
                "role": u.role,
                "is_active": u.is_active,
                "created_at": u.created_at.isoformat() if u.created_at else None,
            }
            for u in rows
        ]
    }


@router.patch("/users/{target_user_id}")
def toggle_user_status(
    target_user_id: str,
    payload: UserActiveUpdate,
    user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == target_user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    if target.id == user.id and not payload.is_active:
        raise HTTPException(status_code=400, detail="Admins cannot deactivate their own account.")
    target.is_active = payload.is_active
    db.add(ActivityLog(actor_user_id=user.id, action="admin_toggle_user", entity_type="user", entity_id=target.id, details={"is_active": payload.is_active}))
    db.commit()
    return {"id": target.id, "is_active": target.is_active}


@router.get("/jobs")
def list_all_jobs(user: User = Depends(require_role("admin")), db: Session = Depends(get_db)):
    jobs = db.query(Job).order_by(Job.created_at.desc()).limit(200).all()
    return {
        "items": [
            {
                "id": j.id,
                "title": j.title,
                "company": j.company,
                "location": j.location,
                "is_external": j.is_external,
                "source_name": j.source.name if j.source else "Manual",
                "status": j.status,
                "report_reason": j.report_reason,
                "last_fetched_at": j.last_fetched_at.isoformat() if j.last_fetched_at else None,
            }
            for j in jobs
        ]
    }


@router.post("/jobs/manual", status_code=status.HTTP_201_CREATED)
def create_manual_verified_job(
    payload: ManualJobCreate,
    user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    ensure_job_sources(db)
    if not is_safe_http_url(payload.apply_url):
        raise HTTPException(status_code=400, detail="Official apply_url must start with http:// or https://")
    src = db.query(JobSource).filter(JobSource.slug == "manual_verified").first()
    dedup = hashlib.sha256(f"admin|{payload.title}|{payload.company}|{datetime.now(timezone.utc).timestamp()}".encode()).hexdigest()
    job = Job(
        source_id=src.id if src else None,
        dedup_hash=dedup,
        is_external=False,
        is_verified=True,
        verification_note="Manually verified and added by Admin",
        title=payload.title.strip(),
        company=payload.company.strip(),
        location=payload.location.strip(),
        country="India",
        work_mode=payload.work_mode,
        job_type=payload.job_type,
        experience_level=payload.experience_level,
        salary_display=payload.salary_display,
        required_skills=[s.strip() for s in payload.required_skills if s.strip()],
        description=payload.description.strip(),
        apply_url=payload.apply_url.strip(),
        posted_at=datetime.now(timezone.utc),
        last_fetched_at=datetime.now(timezone.utc),
        status="active",
    )
    db.add(job)
    db.add(ActivityLog(actor_user_id=user.id, action="admin_created_manual_job", entity_type="job", entity_id=job.id, details={"title": job.title}))
    db.commit()
    db.refresh(job)
    return {"id": job.id, "title": job.title, "is_external": False}


@router.patch("/jobs/{job_id}")
def update_job_status(
    job_id: str,
    payload: JobStatusUpdate,
    user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    job.status = payload.status
    db.add(ActivityLog(actor_user_id=user.id, action="admin_update_job_status", entity_type="job", entity_id=job.id, details={"status": payload.status}))
    db.commit()
    return {"id": job.id, "status": job.status}


@router.delete("/jobs/{job_id}")
def delete_job(
    job_id: str,
    user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    db.delete(job)
    db.commit()
    return {"deleted": True, "id": job_id}


@router.patch("/providers/{slug}")
def toggle_provider(
    slug: str,
    payload: ProviderToggleUpdate,
    user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
):
    ensure_job_sources(db)
    src = db.query(JobSource).filter(JobSource.slug == slug).first()
    if not src:
        raise HTTPException(status_code=404, detail="Provider not found.")
    src.is_enabled = payload.is_enabled
    db.commit()
    return {"slug": src.slug, "is_enabled": src.is_enabled}


@router.get("/activity")
def view_activity_logs(user: User = Depends(require_role("admin")), db: Session = Depends(get_db)):
    rows = db.query(ActivityLog).order_by(ActivityLog.created_at.desc()).limit(50).all()
    return {
        "items": [
            {
                "id": r.id,
                "action": r.action,
                "entity_type": r.entity_type,
                "entity_id": r.entity_id,
                "details": r.details,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ]
    }

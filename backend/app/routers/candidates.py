from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.deps import require_role
from app.models.intelligence import Notification
from app.models.job import Application, Job
from app.models.resume import Resume
from app.models.user import Candidate, User

router = APIRouter(prefix="/candidates", tags=["Candidates"])


class ProfileUpdate(BaseModel):
    full_name: str | None = None
    education: str | None = None
    experience_years: int | None = Field(default=None, ge=0, le=50)
    experience_summary: str | None = None
    location: str | None = None
    preferred_role: str | None = None
    bio: str | None = None
    skills: list[str] | None = None
    phone: str | None = None


class ApplicationCreate(BaseModel):
    job_id: str
    cover_note: str = ""
    resume_id: str | None = None


def _get_candidate(db: Session, user: User) -> Candidate:
    cand = db.query(Candidate).filter(Candidate.user_id == user.id).first()
    if not cand:
        cand = Candidate(user_id=user.id, location="India", skills=[])
        db.add(cand)
        db.commit()
        db.refresh(cand)
    return cand


@router.get("/me")
def get_my_profile(user: User = Depends(require_role("candidate")), db: Session = Depends(get_db)):
    cand = _get_candidate(db, user)
    resumes = db.query(Resume).filter(Resume.candidate_id == cand.id).order_by(Resume.uploaded_at.desc()).all()
    return {
        "id": cand.id,
        "user_id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "education": cand.education,
        "experience_years": cand.experience_years,
        "experience_summary": cand.experience_summary,
        "location": cand.location,
        "preferred_role": cand.preferred_role,
        "bio": cand.bio,
        "skills": cand.skills or [],
        "phone": cand.phone,
        "resume_count": len(resumes),
        "primary_resume_id": resumes[0].id if resumes else None,
        "updated_at": cand.updated_at.isoformat() if cand.updated_at else None,
    }


@router.put("/me")
def update_my_profile(
    payload: ProfileUpdate,
    user: User = Depends(require_role("candidate")),
    db: Session = Depends(get_db),
):
    cand = _get_candidate(db, user)
    if payload.full_name is not None and payload.full_name.strip():
        user.full_name = payload.full_name.strip()
    for field in ("education", "experience_summary", "location", "preferred_role", "bio", "phone"):
        val = getattr(payload, field)
        if val is not None:
            setattr(cand, field, val.strip())
    if payload.experience_years is not None:
        cand.experience_years = payload.experience_years
    if payload.skills is not None:
        cand.skills = [s.strip() for s in payload.skills if s.strip()][:40]
    db.commit()
    return get_my_profile(user=user, db=db)


@router.get("/me/recommendations")
def get_job_recommendations(
    limit: int = 10,
    user: User = Depends(require_role("candidate")),
    db: Session = Depends(get_db),
):
    cand = _get_candidate(db, user)
    cand_skills = {s.lower() for s in (cand.skills or [])}
    pref = (cand.preferred_role or "").lower()

    active_jobs = db.query(Job).filter(Job.status == "active").order_by(Job.last_fetched_at.desc()).limit(150).all()
    scored = []
    for job in active_jobs:
        req = [s for s in (job.required_skills or [])]
        req_lower = {s.lower() for s in req}
        overlap = cand_skills & req_lower
        skill_pct = (len(overlap) / len(req_lower) * 100.0) if req_lower else 0.0
        role_bonus = 25.0 if pref and any(w in job.title.lower() for w in pref.split() if len(w) >= 3) else 0.0
        score = round(min(100.0, skill_pct * 0.75 + role_bonus), 1)
        if cand_skills or pref:
            scored.append({
                "id": job.id,
                "title": job.title,
                "company": job.company,
                "location": job.location,
                "work_mode": job.work_mode,
                "job_type": job.job_type,
                "experience_level": job.experience_level,
                "salary_display": job.salary_display,
                "required_skills": req,
                "matched_skills": sorted(list(overlap)),
                "is_external": job.is_external,
                "source_name": job.source.name if job.source else "Unknown",
                "apply_url": job.apply_url,
                "last_fetched_at": job.last_fetched_at.isoformat() if job.last_fetched_at else None,
                "recommendation_score": score,
            })
    scored.sort(key=lambda x: x["recommendation_score"], reverse=True)
    return {"items": scored[:limit], "based_on_skills": cand.skills or [], "preferred_role": cand.preferred_role}


@router.get("/me/applications")
def list_my_applications(user: User = Depends(require_role("candidate")), db: Session = Depends(get_db)):
    cand = _get_candidate(db, user)
    apps = db.query(Application).filter(Application.candidate_id == cand.id).order_by(Application.applied_at.desc()).all()
    items = []
    for a in apps:
        job = db.query(Job).filter(Job.id == a.job_id).first()
        items.append({
            "id": a.id,
            "job_id": a.job_id,
            "job_title": job.title if job else "Unavailable Job",
            "company": job.company if job else "",
            "location": job.location if job else "",
            "is_external": job.is_external if job else False,
            "apply_url": job.apply_url if job else "",
            "status": a.status,
            "match_score": a.match_score,
            "cover_note": a.cover_note,
            "recruiter_notes": a.recruiter_notes,
            "applied_at": a.applied_at.isoformat() if a.applied_at else None,
            "updated_at": a.updated_at.isoformat() if a.updated_at else None,
        })
    return {"items": items}


@router.post("/me/applications", status_code=status.HTTP_201_CREATED)
def apply_to_job(
    payload: ApplicationCreate,
    user: User = Depends(require_role("candidate")),
    db: Session = Depends(get_db),
):
    cand = _get_candidate(db, user)
    job = db.query(Job).filter(Job.id == payload.job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    if job.status != "active":
        raise HTTPException(status_code=400, detail="This job listing is no longer active.")

    existing = (
        db.query(Application)
        .filter(Application.candidate_id == cand.id, Application.job_id == job.id)
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="You have already tracked/applied for this job.")

    # Compute lightweight skill match if candidate has skills
    cand_skills = {s.lower() for s in (cand.skills or [])}
    req_skills = {s.lower() for s in (job.required_skills or [])}
    match_score = round((len(cand_skills & req_skills) / len(req_skills)) * 100.0, 1) if (cand_skills and req_skills) else None

    app_row = Application(
        candidate_id=cand.id,
        job_id=job.id,
        resume_id=payload.resume_id,
        status="applied",
        match_score=match_score,
        cover_note=payload.cover_note.strip(),
    )
    db.add(app_row)
    db.add(
        Notification(
            user_id=user.id,
            type="application",
            title="Application Tracked",
            message=f"You tracked your application for {job.title} at {job.company}.",
        )
    )
    db.commit()
    db.refresh(app_row)
    return {
        "id": app_row.id,
        "job_id": job.id,
        "status": app_row.status,
        "match_score": app_row.match_score,
        "applied_at": app_row.applied_at.isoformat() if app_row.applied_at else None,
    }

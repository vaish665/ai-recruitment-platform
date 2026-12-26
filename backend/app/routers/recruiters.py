from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.deps import require_role
from app.core.security import is_safe_http_url
from app.models.assessment import Assessment, CodingResult, Interview
from app.models.intelligence import ActivityLog, InterviewSchedule, Notification
from app.models.job import Application, Job, JobSource
from app.models.resume import Resume
from app.models.user import Candidate, Recruiter, User
from app.services.email_service import send_email_notification
from app.services.job_providers.aggregator import ensure_job_sources
from app.services.job_providers.base import compute_dedup_hash
from app.services.llm_service import generate_llm_text, try_parse_json
from app.services.scorecard_engine import check_resume_integrity

router = APIRouter(prefix="/recruiters", tags=["Recruiter Intelligence"])


class JobCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=255)
    company: str = Field(default="", max_length=180)
    location: str = Field(default="India", max_length=200)
    work_mode: str = Field(default="hybrid", pattern="^(remote|hybrid|onsite|unknown)$")
    job_type: str = Field(default="Full-time", max_length=60)
    experience_level: str = Field(default="Fresher", max_length=60)
    salary_min: float | None = None
    salary_max: float | None = None
    salary_currency: str = "INR"
    salary_display: str | None = None
    required_skills: list[str] = []
    description: str = Field(min_length=10)
    apply_url: str = "https://example.com/apply"


class ApplicationStatusUpdate(BaseModel):
    status: str = Field(pattern="^(applied|screening|shortlisted|interview|offer|hired|rejected)$")
    recruiter_notes: str | None = None


class ScheduleInterviewRequest(BaseModel):
    application_id: str
    scheduled_at: str  # ISO datetime string
    meeting_link: str = ""
    round_type: str = "Technical Interview"


class InterviewQuestionsRequest(BaseModel):
    job_title: str
    skills: list[str] = []
    experience_level: str = "Fresher"


def _get_recruiter(db: Session, user: User) -> Recruiter:
    rec = db.query(Recruiter).filter(Recruiter.user_id == user.id).first()
    if not rec:
        rec = Recruiter(user_id=user.id, company_name=user.full_name, location="India")
        db.add(rec)
        db.commit()
        db.refresh(rec)
    return rec


def _candidate_snapshot(db: Session, cand: Candidate) -> dict:
    user = db.query(User).filter(User.id == cand.user_id).first()
    latest_test = (
        db.query(Assessment)
        .filter(Assessment.candidate_id == cand.id, Assessment.status == "submitted", Assessment.score_pct.isnot(None))
        .order_by(Assessment.submitted_at.desc())
        .first()
    )
    latest_int = (
        db.query(Interview)
        .filter(Interview.candidate_id == cand.id, Interview.status == "completed", Interview.overall_score.isnot(None))
        .order_by(Interview.completed_at.desc())
        .first()
    )
    latest_code = (
        db.query(CodingResult)
        .filter(CodingResult.candidate_id == cand.id, CodingResult.score_pct.isnot(None))
        .order_by(CodingResult.created_at.desc())
        .first()
    )
    latest_resume = db.query(Resume).filter(Resume.candidate_id == cand.id).order_by(Resume.uploaded_at.desc()).first()

    mock_pct = latest_test.score_pct if latest_test else None
    int_pct = latest_int.overall_score if latest_int else None
    code_pct = latest_code.score_pct if latest_code else None
    flags = check_resume_integrity(cand.skills or [], mock_pct, int_pct, code_pct)

    return {
        "candidate_id": cand.id,
        "full_name": user.full_name if user else "Candidate",
        "email": user.email if user else "",
        "location": cand.location,
        "education": cand.education,
        "experience_years": cand.experience_years,
        "preferred_role": cand.preferred_role,
        "skills": cand.skills or [],
        "has_resume": bool(latest_resume),
        "resume_filename": latest_resume.original_filename if latest_resume else None,
        "mock_test_pct": mock_pct,
        "interview_pct": int_pct,
        "coding_pct": code_pct,
        "integrity_flags": flags,
    }


@router.get("/dashboard")
def recruiter_dashboard(user: User = Depends(require_role("recruiter")), db: Session = Depends(get_db)):
    rec = _get_recruiter(db, user)
    my_jobs = db.query(Job).filter(Job.recruiter_id == rec.id).order_by(Job.created_at.desc()).all()
    job_ids = [j.id for j in my_jobs]
    apps = db.query(Application).filter(Application.job_id.in_(job_ids)).all() if job_ids else []
    schedules = (
        db.query(InterviewSchedule)
        .filter(InterviewSchedule.recruiter_id == rec.id)
        .order_by(InterviewSchedule.scheduled_at.asc())
        .all()
    )

    stage_counts: dict[str, int] = {}
    for a in apps:
        stage_counts[a.status] = stage_counts.get(a.status, 0) + 1

    return {
        "company_name": rec.company_name,
        "stats": {
            "total_jobs": len(my_jobs),
            "active_jobs": sum(1 for j in my_jobs if j.status == "active"),
            "total_applications": len(apps),
            "shortlisted": stage_counts.get("shortlisted", 0) + stage_counts.get("interview", 0),
            "scheduled_interviews": sum(1 for s in schedules if s.status == "scheduled"),
        },
        "stage_breakdown": [{"stage": k, "count": v} for k, v in stage_counts.items()],
        "recent_jobs": [
            {
                "id": j.id,
                "title": j.title,
                "location": j.location,
                "status": j.status,
                "applications_count": sum(1 for a in apps if a.job_id == j.id),
                "created_at": j.created_at.isoformat() if j.created_at else None,
            }
            for j in my_jobs[:6]
        ],
    }


@router.get("/jobs")
def list_my_jobs(user: User = Depends(require_role("recruiter")), db: Session = Depends(get_db)):
    rec = _get_recruiter(db, user)
    jobs = db.query(Job).filter(Job.recruiter_id == rec.id).order_by(Job.created_at.desc()).all()
    return {
        "items": [
            {
                "id": j.id,
                "title": j.title,
                "company": j.company,
                "location": j.location,
                "work_mode": j.work_mode,
                "job_type": j.job_type,
                "experience_level": j.experience_level,
                "salary_display": j.salary_display,
                "required_skills": j.required_skills or [],
                "description": j.description,
                "apply_url": j.apply_url,
                "status": j.status,
                "applications_count": db.query(Application).filter(Application.job_id == j.id).count(),
                "created_at": j.created_at.isoformat() if j.created_at else None,
            }
            for j in jobs
        ]
    }


@router.post("/jobs", status_code=status.HTTP_201_CREATED)
def create_job(
    payload: JobCreateRequest,
    user: User = Depends(require_role("recruiter")),
    db: Session = Depends(get_db),
):
    ensure_job_sources(db)
    rec = _get_recruiter(db, user)
    if not is_safe_http_url(payload.apply_url):
        raise HTTPException(status_code=400, detail="Application URL must start with http:// or https://")

    manual_src = db.query(JobSource).filter(JobSource.slug == "manual_verified").first()
    company = payload.company.strip() or rec.company_name or user.full_name
    dedup_hash = compute_dedup_hash(payload.title, company, payload.location, payload.apply_url)
    # Append recruiter id slice if recruiter intentionally reposts with same host
    if db.query(Job).filter(Job.dedup_hash == dedup_hash).first():
        import hashlib
        dedup_hash = hashlib.sha256(f"{dedup_hash}|{datetime.now(timezone.utc).timestamp()}".encode()).hexdigest()

    sal_display = payload.salary_display
    if not sal_display and (payload.salary_min or payload.salary_max):
        if payload.salary_min and payload.salary_max:
            sal_display = f"{payload.salary_currency} {int(payload.salary_min):,} – {int(payload.salary_max):,}"
        elif payload.salary_min:
            sal_display = f"{payload.salary_currency} {int(payload.salary_min):,}+"

    job = Job(
        source_id=manual_src.id if manual_src else None,
        recruiter_id=rec.id,
        dedup_hash=dedup_hash,
        is_external=False,
        is_verified=True,
        verification_note="Posted directly by registered recruiter",
        title=payload.title.strip(),
        company=company,
        location=payload.location.strip() or "India",
        country="India",
        work_mode=payload.work_mode,
        job_type=payload.job_type.strip(),
        experience_level=payload.experience_level.strip(),
        salary_min=payload.salary_min,
        salary_max=payload.salary_max,
        salary_currency=payload.salary_currency if (payload.salary_min or payload.salary_max) else None,
        salary_display=sal_display,
        required_skills=[s.strip() for s in payload.required_skills if s.strip()][:20],
        description=payload.description.strip(),
        apply_url=payload.apply_url.strip(),
        posted_at=datetime.now(timezone.utc),
        last_fetched_at=datetime.now(timezone.utc),
        status="active",
    )
    db.add(job)
    db.add(ActivityLog(actor_user_id=user.id, action="recruiter_created_job", entity_type="job", entity_id=job.id, details={"title": job.title}))
    db.commit()
    db.refresh(job)
    return {"id": job.id, "title": job.title, "status": job.status}


@router.put("/jobs/{job_id}")
def update_job(
    job_id: str,
    payload: JobCreateRequest,
    user: User = Depends(require_role("recruiter")),
    db: Session = Depends(get_db),
):
    rec = _get_recruiter(db, user)
    job = db.query(Job).filter(Job.id == job_id, Job.recruiter_id == rec.id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found or not owned by you.")
    if not is_safe_http_url(payload.apply_url):
        raise HTTPException(status_code=400, detail="Application URL must start with http:// or https://")

    job.title = payload.title.strip()
    job.company = payload.company.strip() or job.company
    job.location = payload.location.strip() or job.location
    job.work_mode = payload.work_mode
    job.job_type = payload.job_type
    job.experience_level = payload.experience_level
    job.salary_display = payload.salary_display
    job.required_skills = [s.strip() for s in payload.required_skills if s.strip()][:20]
    job.description = payload.description.strip()
    job.apply_url = payload.apply_url.strip()
    db.commit()
    return {"id": job.id, "updated": True}


@router.delete("/jobs/{job_id}")
def delete_job(
    job_id: str,
    user: User = Depends(require_role("recruiter")),
    db: Session = Depends(get_db),
):
    rec = _get_recruiter(db, user)
    job = db.query(Job).filter(Job.id == job_id, Job.recruiter_id == rec.id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found or not owned by you.")
    db.delete(job)
    db.commit()
    return {"deleted": True, "id": job_id}


@router.get("/candidates")
def view_candidates(user: User = Depends(require_role("recruiter")), db: Session = Depends(get_db)):
    rec = _get_recruiter(db, user)
    my_job_ids = [j.id for j in db.query(Job.id).filter(Job.recruiter_id == rec.id).all()]
    apps = db.query(Application).filter(Application.job_id.in_(my_job_ids)).order_by(Application.applied_at.desc()).all() if my_job_ids else []

    items = []
    for a in apps:
        cand = db.query(Candidate).filter(Candidate.id == a.candidate_id).first()
        job = db.query(Job).filter(Job.id == a.job_id).first()
        if not cand:
            continue
        snap = _candidate_snapshot(db, cand)
        items.append({
            "application_id": a.id,
            "job_id": a.job_id,
            "job_title": job.title if job else "",
            "status": a.status,
            "match_score": a.match_score,
            "recruiter_notes": a.recruiter_notes,
            "applied_at": a.applied_at.isoformat() if a.applied_at else None,
            **snap,
        })
    return {"items": items}


@router.get("/compare")
def compare_candidates(
    job_id: str | None = Query(default=None),
    user: User = Depends(require_role("recruiter")),
    db: Session = Depends(get_db),
):
    rec = _get_recruiter(db, user)
    my_jobs = db.query(Job).filter(Job.recruiter_id == rec.id).all()
    target_ids = [job_id] if job_id else [j.id for j in my_jobs]
    apps = db.query(Application).filter(Application.job_id.in_(target_ids)).all() if target_ids else []

    seen = set()
    rows = []
    for a in apps:
        if a.candidate_id in seen:
            continue
        seen.add(a.candidate_id)
        cand = db.query(Candidate).filter(Candidate.id == a.candidate_id).first()
        if not cand:
            continue
        snap = _candidate_snapshot(db, cand)
        rows.append({"match_score": a.match_score, "status": a.status, **snap})

    # Rank strictly by available numeric signals (never coerce missing to 0)
    def _rank_key(r):
        vals = [v for v in (r["match_score"], r["mock_test_pct"], r["interview_pct"], r["coding_pct"]) if v is not None]
        return sum(vals) / len(vals) if vals else -1

    rows.sort(key=_rank_key, reverse=True)
    return {
        "items": rows,
        "note": "Incomplete assessments remain blank (null) and are never treated as zero. AI scores support human decisions.",
    }


@router.patch("/applications/{application_id}/status")
def update_application_status(
    application_id: str,
    payload: ApplicationStatusUpdate,
    user: User = Depends(require_role("recruiter")),
    db: Session = Depends(get_db),
):
    rec = _get_recruiter(db, user)
    app_row = db.query(Application).filter(Application.id == application_id).first()
    if not app_row:
        raise HTTPException(status_code=404, detail="Application not found.")
    job = db.query(Job).filter(Job.id == app_row.job_id, Job.recruiter_id == rec.id).first()
    if not job:
        raise HTTPException(status_code=403, detail="You can only update applications for your own job listings.")

    app_row.status = payload.status
    if payload.recruiter_notes is not None:
        app_row.recruiter_notes = payload.recruiter_notes.strip()

    cand = db.query(Candidate).filter(Candidate.id == app_row.candidate_id).first()
    if cand:
        cand_user = db.query(User).filter(User.id == cand.user_id).first()
        if cand_user:
            db.add(
                Notification(
                    user_id=cand_user.id,
                    type="status_update",
                    title=f"Application Update: {job.title}",
                    message=f"Your application status is now '{payload.status}'.",
                )
            )
            send_email_notification(
                cand_user.email,
                f"Application update for {job.title}",
                f"Hello {cand_user.full_name},\n\nYour application for {job.title} at {job.company} has been updated to: {payload.status}.\n",
            )
    db.commit()
    return {"id": app_row.id, "status": app_row.status, "recruiter_notes": app_row.recruiter_notes}


@router.post("/interviews/schedule", status_code=status.HTTP_201_CREATED)
def schedule_interview(
    payload: ScheduleInterviewRequest,
    user: User = Depends(require_role("recruiter")),
    db: Session = Depends(get_db),
):
    rec = _get_recruiter(db, user)
    app_row = db.query(Application).filter(Application.id == payload.application_id).first()
    if not app_row:
        raise HTTPException(status_code=404, detail="Application not found.")
    job = db.query(Job).filter(Job.id == app_row.job_id, Job.recruiter_id == rec.id).first()
    if not job:
        raise HTTPException(status_code=403, detail="Not authorized for this application.")

    try:
        dt = datetime.fromisoformat(payload.scheduled_at.replace("Z", "+00:00"))
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid ISO datetime for scheduled_at.")

    if payload.meeting_link and not is_safe_http_url(payload.meeting_link):
        raise HTTPException(status_code=400, detail="Meeting link must be a valid http(s) URL.")

    sched = InterviewSchedule(
        application_id=app_row.id,
        recruiter_id=rec.id,
        candidate_id=app_row.candidate_id,
        scheduled_at=dt,
        meeting_link=payload.meeting_link.strip(),
        round_type=payload.round_type.strip(),
        status="scheduled",
    )
    app_row.status = "interview"
    db.add(sched)
    cand = db.query(Candidate).filter(Candidate.id == app_row.candidate_id).first()
    if cand:
        db.add(
            Notification(
                user_id=cand.user_id,
                type="interview",
                title=f"Interview Scheduled: {job.title}",
                message=f"{payload.round_type} scheduled for {dt.isoformat()}.",
            )
        )
    db.commit()
    db.refresh(sched)
    return {"id": sched.id, "status": sched.status, "scheduled_at": sched.scheduled_at.isoformat()}


@router.get("/interviews/scheduled")
def list_scheduled_interviews(user: User = Depends(require_role("recruiter")), db: Session = Depends(get_db)):
    rec = _get_recruiter(db, user)
    rows = db.query(InterviewSchedule).filter(InterviewSchedule.recruiter_id == rec.id).order_by(InterviewSchedule.scheduled_at.asc()).all()
    items = []
    for s in rows:
        cand = db.query(Candidate).filter(Candidate.id == s.candidate_id).first()
        cand_user = db.query(User).filter(User.id == cand.user_id).first() if cand else None
        app_row = db.query(Application).filter(Application.id == s.application_id).first()
        job = db.query(Job).filter(Job.id == app_row.job_id).first() if app_row else None
        items.append({
            "id": s.id,
            "application_id": s.application_id,
            "candidate_name": cand_user.full_name if cand_user else "Candidate",
            "job_title": job.title if job else "",
            "round_type": s.round_type,
            "scheduled_at": s.scheduled_at.isoformat() if s.scheduled_at else None,
            "meeting_link": s.meeting_link,
            "status": s.status,
            "human_feedback": s.human_feedback,
        })
    return {"items": items}


@router.post("/interview-questions")
async def generate_job_questions(
    payload: InterviewQuestionsRequest,
    user: User = Depends(require_role("recruiter")),
):
    llm_out, mode = await generate_llm_text(
        "Return strictly a JSON array of 6 role-specific interview question strings.",
        f"Job Title: {payload.job_title}\nLevel: {payload.experience_level}\nSkills: {', '.join(payload.skills)}",
    )
    parsed = try_parse_json(llm_out)
    if isinstance(parsed, list) and parsed:
        return {"questions": [str(q) for q in parsed[:8]], "mode": mode}

    skills = payload.skills[:3] or ["core architecture", "problem solving", "debugging"]
    return {
        "mode": "structured_fallback",
        "questions": [
            f"Walk through a real project where you applied {skills[0]} for a {payload.job_title} problem.",
            f"How do you handle testing, performance bottlenecks, or edge cases when working with {skills[min(1, len(skills)-1)]}?",
            f"Explain the trade-offs of a technical design decision you made recently as a {payload.experience_level} candidate.",
            f"How would you ramp up quickly on {skills[min(2, len(skills)-1)]} in your first 30 days?",
            "Describe a production bug or failing test you diagnosed and the steps you used to isolate the root cause.",
            "Give an example of collaborating across teammates when requirements changed mid-sprint.",
        ],
    }


@router.get("/analytics")
def hiring_analytics(user: User = Depends(require_role("recruiter")), db: Session = Depends(get_db)):
    rec = _get_recruiter(db, user)
    my_jobs = db.query(Job).filter(Job.recruiter_id == rec.id).all()
    job_ids = [j.id for j in my_jobs]
    apps = db.query(Application).filter(Application.job_id.in_(job_ids)).all() if job_ids else []

    by_status: dict[str, int] = {}
    for a in apps:
        by_status[a.status] = by_status.get(a.status, 0) + 1

    by_job = [
        {"job": j.title[:22], "applications": sum(1 for a in apps if a.job_id == j.id)}
        for j in my_jobs[:8]
    ]

    match_vals = [a.match_score for a in apps if a.match_score is not None]
    avg_match = round(sum(match_vals) / len(match_vals), 1) if match_vals else None

    return {
        "total_jobs": len(my_jobs),
        "total_applications": len(apps),
        "average_match_pct": avg_match,
        "by_status": [{"stage": k.title(), "count": v} for k, v in by_status.items()],
        "by_job": by_job,
    }

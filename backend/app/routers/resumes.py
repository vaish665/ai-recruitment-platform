from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.deps import require_role
from app.models.job import Job
from app.models.resume import ExtractedSkill, Resume
from app.models.user import Candidate, User
from app.services.llm_service import generate_llm_text
from app.services.nlp_matcher import (
    analyze_resume_against_jd,
    extract_education,
    extract_experience,
    extract_skills_with_categories,
)
from app.services.resume_parser import save_and_extract_pdf

router = APIRouter(prefix="/resumes", tags=["AI Resume Intelligence"])


class AnalyzeRequest(BaseModel):
    job_id: str | None = None
    job_description: str = ""
    resume_text_override: str | None = None


class BuildResumeRequest(BaseModel):
    full_name: str
    email: str
    phone: str = ""
    location: str = "India"
    target_role: str
    summary: str = ""
    skills: list[str] = []
    education: str = ""
    experience_bullets: list[str] = []
    projects: list[str] = []


def _ensure_candidate(db: Session, user: User) -> Candidate:
    cand = db.query(Candidate).filter(Candidate.user_id == user.id).first()
    if not cand:
        cand = Candidate(user_id=user.id, location="India", skills=[])
        db.add(cand)
        db.commit()
        db.refresh(cand)
    return cand


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_resume(
    file: UploadFile = File(...),
    user: User = Depends(require_role("candidate")),
    db: Session = Depends(get_db),
):
    cand = _ensure_candidate(db, user)
    parsed = await save_and_extract_pdf(file)
    skills = extract_skills_with_categories(parsed["raw_text"])
    edu = extract_education(parsed["raw_text"])
    exp = extract_experience(parsed["raw_text"])

    # Mark previous resumes non-primary
    db.query(Resume).filter(Resume.candidate_id == cand.id).update({"is_primary": False})

    resume = Resume(
        candidate_id=cand.id,
        original_filename=parsed["original_filename"],
        stored_path=parsed["stored_path"],
        mime_type=parsed["mime_type"],
        file_size=parsed["file_size"],
        raw_text=parsed["raw_text"],
        parsed_education=edu,
        parsed_experience=[exp],
        is_primary=True,
    )
    db.add(resume)
    db.flush()

    for s in skills:
        db.add(
            ExtractedSkill(
                resume_id=resume.id,
                skill_name=s["skill_name"],
                category=s["category"],
                confidence=s["confidence"],
                source="nlp",
            )
        )

    # Sync newly extracted skills to candidate profile (non-destructive merge)
    existing_lower = {x.lower() for x in (cand.skills or [])}
    merged = list(cand.skills or [])
    for s in skills:
        if s["skill_name"].lower() not in existing_lower:
            merged.append(s["skill_name"])
            existing_lower.add(s["skill_name"].lower())
    cand.skills = merged[:40]
    if not cand.education and edu:
        cand.education = edu[0][:250]
    if cand.experience_years == 0 and exp.get("estimated_years", 0) > 0:
        cand.experience_years = exp["estimated_years"]

    db.commit()
    db.refresh(resume)
    return {
        "id": resume.id,
        "original_filename": resume.original_filename,
        "file_size": resume.file_size,
        "extracted_skills": skills,
        "education": edu,
        "experience": exp,
        "raw_text_preview": resume.raw_text[:1000],
        "uploaded_at": resume.uploaded_at.isoformat() if resume.uploaded_at else None,
    }


@router.get("/me")
def list_my_resumes(user: User = Depends(require_role("candidate")), db: Session = Depends(get_db)):
    cand = _ensure_candidate(db, user)
    resumes = db.query(Resume).filter(Resume.candidate_id == cand.id).order_by(Resume.uploaded_at.desc()).all()
    return {
        "items": [
            {
                "id": r.id,
                "original_filename": r.original_filename,
                "file_size": r.file_size,
                "is_primary": r.is_primary,
                "extracted_skills": [s.skill_name for s in r.extracted_skills],
                "education": r.parsed_education or [],
                "experience": r.parsed_experience[0] if r.parsed_experience else {"estimated_years": 0, "highlights": []},
                "raw_text_preview": (r.raw_text or "")[:600],
                "uploaded_at": r.uploaded_at.isoformat() if r.uploaded_at else None,
            }
            for r in resumes
        ]
    }


@router.post("/analyze-text")
def analyze_text_resume(
    payload: AnalyzeRequest,
    user: User = Depends(require_role("candidate")),
    db: Session = Depends(get_db),
):
    text = (payload.resume_text_override or "").strip()
    if not text:
        cand = _ensure_candidate(db, user)
        latest = (
            db.query(Resume)
            .filter(Resume.candidate_id == cand.id)
            .order_by(Resume.uploaded_at.desc())
            .first()
        )
        if not latest:
            raise HTTPException(status_code=400, detail="Upload a PDF resume or paste resume text to analyze.")
        text = latest.raw_text

    jd = payload.job_description
    req_skills = None
    if payload.job_id:
        job = db.query(Job).filter(Job.id == payload.job_id).first()
        if job:
            jd = f"{job.title}\n{job.description}"
            req_skills = job.required_skills or []

    return analyze_resume_against_jd(text, jd, required_skills=req_skills)


@router.post("/{resume_id}/analyze")
def analyze_specific_resume(
    resume_id: str,
    payload: AnalyzeRequest,
    user: User = Depends(require_role("candidate")),
    db: Session = Depends(get_db),
):
    cand = _ensure_candidate(db, user)
    resume = db.query(Resume).filter(Resume.id == resume_id, Resume.candidate_id == cand.id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found.")

    jd = payload.job_description
    req_skills = None
    if payload.job_id:
        job = db.query(Job).filter(Job.id == payload.job_id).first()
        if job:
            jd = f"{job.title}\n{job.description}"
            req_skills = job.required_skills or []

    return analyze_resume_against_jd(payload.resume_text_override or resume.raw_text, jd, required_skills=req_skills)


@router.post("/build")
async def build_improved_resume(
    payload: BuildResumeRequest,
    user: User = Depends(require_role("candidate")),
):
    sys_prompt = "You are a professional technical resume writer. Return a clean, ATS-friendly markdown resume without inventing credentials or fake metrics."
    usr_prompt = (
        f"Name: {payload.full_name}\nEmail: {payload.email}\nPhone: {payload.phone}\n"
        f"Location: {payload.location}\nTarget Role: {payload.target_role}\n"
        f"Summary: {payload.summary}\nSkills: {', '.join(payload.skills)}\n"
        f"Education: {payload.education}\nExperience: {payload.experience_bullets}\n"
        f"Projects: {payload.projects}"
    )
    llm_out, mode = await generate_llm_text(sys_prompt, usr_prompt)
    if llm_out:
        return {"markdown": llm_out, "mode": mode}

    bullets = "\n".join(f"- {b.strip()}" for b in payload.experience_bullets if b.strip()) or "- Add your quantified role or internship achievements here."
    proj_lines = "\n".join(f"- {p.strip()}" for p in payload.projects if p.strip()) or "- Add key academic or personal projects with stack and outcomes."
    summary = payload.summary.strip() or (
        f"Motivated {payload.target_role} candidate with hands-on skills in {', '.join(payload.skills[:6]) or 'software engineering'}."
    )
    markdown = f"""# {payload.full_name}
{payload.location} | {payload.email}{(' | ' + payload.phone) if payload.phone else ''}

## Target Role
{payload.target_role}

## Professional Summary
{summary}

## Technical Skills
{', '.join(payload.skills) if payload.skills else 'Add core languages, frameworks, and tools.'}

## Experience
{bullets}

## Projects
{proj_lines}

## Education
{payload.education or 'Add degree, institution, graduation year, and CGPA.'}
"""
    return {"markdown": markdown, "mode": "structured_fallback"}

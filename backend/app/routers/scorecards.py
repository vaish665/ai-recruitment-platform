from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.deps import require_role
from app.models.assessment import Assessment, CodingResult, Interview
from app.models.intelligence import LearningRoadmap, Scorecard
from app.models.job import Job
from app.models.resume import Resume
from app.models.user import Candidate, User
from app.services.nlp_matcher import analyze_resume_against_jd
from app.services.scorecard_engine import build_explainable_scorecard

router = APIRouter(tags=["Candidate Intelligence"])


class ScorecardGenerateRequest(BaseModel):
    job_id: str | None = None


class RoadmapGenerateRequest(BaseModel):
    target_role: str = ""


class MilestoneToggleRequest(BaseModel):
    milestone_index: int
    completed: bool


def _get_candidate(db: Session, user: User) -> Candidate:
    cand = db.query(Candidate).filter(Candidate.user_id == user.id).first()
    if not cand:
        cand = Candidate(user_id=user.id, location="India", skills=[])
        db.add(cand)
        db.commit()
        db.refresh(cand)
    return cand


def _serialize_scorecard(sc: Scorecard) -> dict:
    return {
        "id": sc.id,
        "candidate_id": sc.candidate_id,
        "job_id": sc.job_id,
        "resume_match_pct": sc.resume_match_pct,
        "mock_test_pct": sc.mock_test_pct,
        "interview_pct": sc.interview_pct,
        "coding_pct": sc.coding_pct,
        "overall_pct": sc.overall_pct,
        "completed_components": sc.completed_components or [],
        "incomplete_components": sc.incomplete_components or [],
        "explanation": sc.explanation or {},
        "strengths": sc.strengths or [],
        "improvements": sc.improvements or [],
        "recommended_topics": sc.recommended_topics or [],
        "integrity_flags": sc.integrity_flags or [],
        "human_review_note": sc.human_review_note,
        "generated_at": sc.generated_at.isoformat() if sc.generated_at else None,
    }


@router.post("/scorecards/generate")
def generate_scorecard(
    payload: ScorecardGenerateRequest | None = None,
    user: User = Depends(require_role("candidate")),
    db: Session = Depends(get_db),
):
    cand = _get_candidate(db, user)
    req = payload or ScorecardGenerateRequest()

    # Latest completed assessments ONLY — missing stays None (never 0)
    latest_test = (
        db.query(Assessment)
        .filter(Assessment.candidate_id == cand.id, Assessment.status == "submitted", Assessment.score_pct.isnot(None))
        .order_by(Assessment.submitted_at.desc())
        .first()
    )
    latest_interview = (
        db.query(Interview)
        .filter(Interview.candidate_id == cand.id, Interview.status == "completed", Interview.overall_score.isnot(None))
        .order_by(Interview.completed_at.desc())
        .first()
    )
    latest_coding = (
        db.query(CodingResult)
        .filter(CodingResult.candidate_id == cand.id, CodingResult.score_pct.isnot(None))
        .order_by(CodingResult.created_at.desc())
        .first()
    )
    latest_resume = (
        db.query(Resume)
        .filter(Resume.candidate_id == cand.id)
        .order_by(Resume.uploaded_at.desc())
        .first()
    )

    resume_match_pct = None
    missing_skills: list[str] = []
    target_job = db.query(Job).filter(Job.id == req.job_id).first() if req.job_id else None

    if latest_resume and target_job:
        analysis = analyze_resume_against_jd(
            latest_resume.raw_text or "",
            f"{target_job.title}\n{target_job.description}",
            required_skills=target_job.required_skills or [],
        )
        resume_match_pct = analysis["match_percentage"]
        missing_skills = analysis["missing_skills"]
    elif cand.skills and target_job and target_job.required_skills:
        cand_lower = {s.lower() for s in cand.skills}
        req_lower = [s for s in target_job.required_skills]
        matched = [s for s in req_lower if s.lower() in cand_lower]
        missing_skills = [s for s in req_lower if s.lower() not in cand_lower]
        resume_match_pct = round((len(matched) / len(req_lower)) * 100.0, 1) if req_lower else None

    data = build_explainable_scorecard(
        resume_match_pct=resume_match_pct,
        mock_test_pct=latest_test.score_pct if latest_test else None,
        interview_pct=latest_interview.overall_score if latest_interview else None,
        coding_pct=latest_coding.score_pct if latest_coding else None,
        claimed_skills=cand.skills or [],
        missing_skills=missing_skills,
    )

    sc = Scorecard(
        candidate_id=cand.id,
        job_id=req.job_id,
        **data,
        generated_at=datetime.now(timezone.utc),
    )
    db.add(sc)
    db.commit()
    db.refresh(sc)
    return _serialize_scorecard(sc)


@router.get("/scorecards/me")
def get_my_scorecards(user: User = Depends(require_role("candidate")), db: Session = Depends(get_db)):
    cand = _get_candidate(db, user)
    rows = db.query(Scorecard).filter(Scorecard.candidate_id == cand.id).order_by(Scorecard.generated_at.desc()).all()
    if not rows:
        # Build a live unsaved preview from current records
        latest_test = db.query(Assessment).filter(Assessment.candidate_id == cand.id, Assessment.status == "submitted", Assessment.score_pct.isnot(None)).order_by(Assessment.submitted_at.desc()).first()
        latest_int = db.query(Interview).filter(Interview.candidate_id == cand.id, Interview.status == "completed", Interview.overall_score.isnot(None)).order_by(Interview.completed_at.desc()).first()
        latest_code = db.query(CodingResult).filter(CodingResult.candidate_id == cand.id, CodingResult.score_pct.isnot(None)).order_by(CodingResult.created_at.desc()).first()
        preview = build_explainable_scorecard(
            resume_match_pct=None,
            mock_test_pct=latest_test.score_pct if latest_test else None,
            interview_pct=latest_int.overall_score if latest_int else None,
            coding_pct=latest_code.score_pct if latest_code else None,
            claimed_skills=cand.skills or [],
            missing_skills=[],
        )
        return {"latest": preview, "history": []}

    return {
        "latest": _serialize_scorecard(rows[0]),
        "history": [_serialize_scorecard(r) for r in rows[:10]],
    }


@router.get("/roadmaps/me")
def get_my_roadmap(user: User = Depends(require_role("candidate")), db: Session = Depends(get_db)):
    cand = _get_candidate(db, user)
    roadmap = db.query(LearningRoadmap).filter(LearningRoadmap.candidate_id == cand.id).order_by(LearningRoadmap.updated_at.desc()).first()
    if not roadmap:
        return {"roadmap": None}
    return {
        "roadmap": {
            "id": roadmap.id,
            "target_role": roadmap.target_role,
            "skill_gaps": roadmap.skill_gaps or [],
            "milestones": roadmap.milestones or [],
            "progress_pct": roadmap.progress_pct,
            "updated_at": roadmap.updated_at.isoformat() if roadmap.updated_at else None,
        }
    }


@router.post("/roadmaps/generate")
def generate_roadmap(
    payload: RoadmapGenerateRequest | None = None,
    user: User = Depends(require_role("candidate")),
    db: Session = Depends(get_db),
):
    cand = _get_candidate(db, user)
    role = (payload.target_role if payload else "").strip() or cand.preferred_role or "Full-Stack Software Engineer"
    role_lower = role.lower()

    if any(k in role_lower for k in ("ml", "machine learning", "ai", "data")):
        core = ["Python", "SQL", "Pandas", "Scikit-learn", "PyTorch", "NLP", "FastAPI", "Docker"]
    elif any(k in role_lower for k in ("frontend", "react", "ui")):
        core = ["JavaScript", "TypeScript", "React", "Tailwind CSS", "Accessibility", "REST API", "Testing", "Vite"]
    else:
        core = ["Python", "JavaScript", "React", "FastAPI", "PostgreSQL", "Docker", "Git", "System Design"]

    existing_lower = {s.lower() for s in (cand.skills or [])}
    gaps = [s for s in core if s.lower() not in existing_lower]
    if not gaps:
        gaps = ["System Design", "Behavioral STAR Prep", "Cloud Deployment"]

    milestones = [
        {
            "week": idx + 1,
            "topic": topic,
            "goal": f"Build hands-on proficiency in {topic} for {role} roles.",
            "action": f"Complete core concepts, build one mini-project using {topic}, and attempt a mock question set.",
            "completed": False,
        }
        for idx, topic in enumerate(gaps[:6])
    ]

    roadmap = db.query(LearningRoadmap).filter(LearningRoadmap.candidate_id == cand.id).first()
    if roadmap:
        roadmap.target_role = role
        roadmap.skill_gaps = gaps
        roadmap.milestones = milestones
        roadmap.progress_pct = 0.0
    else:
        roadmap = LearningRoadmap(
            candidate_id=cand.id,
            target_role=role,
            skill_gaps=gaps,
            milestones=milestones,
            progress_pct=0.0,
        )
        db.add(roadmap)
    db.commit()
    db.refresh(roadmap)
    return {
        "roadmap": {
            "id": roadmap.id,
            "target_role": roadmap.target_role,
            "skill_gaps": roadmap.skill_gaps,
            "milestones": roadmap.milestones,
            "progress_pct": roadmap.progress_pct,
            "updated_at": roadmap.updated_at.isoformat() if roadmap.updated_at else None,
        }
    }


@router.patch("/roadmaps/me/milestone")
def toggle_roadmap_milestone(
    payload: MilestoneToggleRequest,
    user: User = Depends(require_role("candidate")),
    db: Session = Depends(get_db),
):
    cand = _get_candidate(db, user)
    roadmap = db.query(LearningRoadmap).filter(LearningRoadmap.candidate_id == cand.id).first()
    if not roadmap:
        raise HTTPException(status_code=404, detail="Learning roadmap not found. Generate one first.")
    milestones = list(roadmap.milestones or [])
    if payload.milestone_index < 0 or payload.milestone_index >= len(milestones):
        raise HTTPException(status_code=400, detail="Invalid milestone index.")
    milestones[payload.milestone_index] = {
        **milestones[payload.milestone_index],
        "completed": payload.completed,
    }
    done = sum(1 for m in milestones if m.get("completed"))
    roadmap.milestones = milestones
    roadmap.progress_pct = round((done / len(milestones)) * 100.0, 1) if milestones else 0.0
    db.commit()
    return {
        "roadmap": {
            "id": roadmap.id,
            "target_role": roadmap.target_role,
            "skill_gaps": roadmap.skill_gaps,
            "milestones": roadmap.milestones,
            "progress_pct": roadmap.progress_pct,
            "updated_at": roadmap.updated_at.isoformat() if roadmap.updated_at else None,
        }
    }

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.deps import require_role
from app.models.assessment import CodingResult
from app.models.user import Candidate, User
from app.services.code_runner import CODING_PROBLEMS, execute_against_tests, get_sandbox_status

router = APIRouter(prefix="/coding", tags=["Coding Assessment"])


class CodeSubmission(BaseModel):
    problem_id: str
    language: str = "python"
    code: str


def _get_candidate(db: Session, user: User) -> Candidate:
    cand = db.query(Candidate).filter(Candidate.user_id == user.id).first()
    if not cand:
        cand = Candidate(user_id=user.id, location="India", skills=[])
        db.add(cand)
        db.commit()
        db.refresh(cand)
    return cand


@router.get("/problems")
def list_problems():
    return {
        "sandbox_status": get_sandbox_status(),
        "items": [
            {
                "id": p["id"],
                "title": p["title"],
                "difficulty": p["difficulty"],
                "category": p["category"],
                "description": p["description"],
                "starter_code": p["starter_code"],
                "sample_test": p["test_cases"][0] if p["test_cases"] else None,
                "total_tests": len(p["test_cases"]),
            }
            for p in CODING_PROBLEMS
        ],
    }


@router.post("/submit")
async def submit_code(
    payload: CodeSubmission,
    user: User = Depends(require_role("candidate")),
    db: Session = Depends(get_db),
):
    problem = next((p for p in CODING_PROBLEMS if p["id"] == payload.problem_id), None)
    if not problem:
        raise HTTPException(status_code=404, detail="Coding problem not found.")
    if not payload.code.strip():
        raise HTTPException(status_code=400, detail="Submitted code cannot be empty.")

    cand = _get_candidate(db, user)
    exec_result = await execute_against_tests(payload.language, payload.code, problem["test_cases"])

    row = CodingResult(
        candidate_id=cand.id,
        problem_id=problem["id"],
        problem_title=problem["title"],
        language=payload.language,
        submitted_code=payload.code,
        passed_count=exec_result["passed_count"],
        total_tests=exec_result["total_tests"],
        score_pct=exec_result["score_pct"],
        execution_mode=exec_result["execution_mode"],
        stdout_summary=exec_result["stdout_summary"],
    )
    db.add(row)
    db.commit()
    db.refresh(row)

    return {
        "id": row.id,
        **exec_result,
    }


@router.get("/results/me")
def list_my_results(user: User = Depends(require_role("candidate")), db: Session = Depends(get_db)):
    cand = _get_candidate(db, user)
    rows = db.query(CodingResult).filter(CodingResult.candidate_id == cand.id).order_by(CodingResult.created_at.desc()).all()
    return {
        "items": [
            {
                "id": r.id,
                "problem_id": r.problem_id,
                "problem_title": r.problem_title,
                "language": r.language,
                "passed_count": r.passed_count,
                "total_tests": r.total_tests,
                "score_pct": r.score_pct,
                "execution_mode": r.execution_mode,
                "stdout_summary": r.stdout_summary,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ]
    }

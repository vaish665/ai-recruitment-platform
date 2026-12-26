from datetime import datetime, timezone
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.deps import require_role
from app.models.assessment import Interview
from app.models.user import Candidate, User
from app.services.llm_service import generate_llm_text, try_parse_json
from app.services.stt_service import transcribe_audio_bytes

router = APIRouter(prefix="/interviews", tags=["AI Voice Interview"])


class StartInterviewRequest(BaseModel):
    target_role: str = "Software Developer"
    job_id: str | None = None
    num_questions: int = 4


class RespondRequest(BaseModel):
    question_index: int
    transcript: str


def _get_candidate(db: Session, user: User) -> Candidate:
    cand = db.query(Candidate).filter(Candidate.user_id == user.id).first()
    if not cand:
        cand = Candidate(user_id=user.id, location="India", skills=[])
        db.add(cand)
        db.commit()
        db.refresh(cand)
    return cand


def _heuristic_eval(answer: str) -> tuple[float, str]:
    words = answer.split()
    wc = len(words)
    if wc < 10:
        return 42.0, "Answer is quite brief. Add specific examples, technical steps, and measurable outcomes (STAR method)."
    score = 62.0
    if wc >= 30:
        score += 14.0
    if any(k in answer.lower() for k in ("because", "trade-off", "result", "reduced", "improved", "built", "designed", "tested", "%")):
        score += 14.0
    score = min(94.0, score)
    feedback = (
        "Clear, structured explanation with relevant reasoning."
        if score >= 80
        else "Good foundation. Strengthen your answer with concrete trade-offs, metrics, and edge cases."
    )
    return round(score, 1), feedback


@router.post("/start", status_code=status.HTTP_201_CREATED)
async def start_interview(
    payload: StartInterviewRequest,
    user: User = Depends(require_role("candidate")),
    db: Session = Depends(get_db),
):
    cand = _get_candidate(db, user)
    llm_out, mode = await generate_llm_text(
        "Return strictly a JSON array of concise interview question strings.",
        f"Generate {payload.num_questions} interview questions for a {payload.target_role} role.",
    )
    parsed = try_parse_json(llm_out)
    if isinstance(parsed, list) and parsed:
        questions = [str(q) for q in parsed[: payload.num_questions]]
    else:
        questions = [
            f"Tell me about a project that best demonstrates your fit for a {payload.target_role} role.",
            f"Walk through a difficult technical bug or bottleneck you solved recently. What was your debugging process?",
            f"How do you design maintainable, testable code or systems for {payload.target_role} work?",
            "Describe a time you had to learn a new tool or framework quickly under a deadline.",
        ][: payload.num_questions]

    turns = [{"index": i, "question": q, "transcript": "", "score": None, "feedback": ""} for i, q in enumerate(questions)]
    row = Interview(
        candidate_id=cand.id,
        job_id=payload.job_id,
        target_role=payload.target_role.strip() or "Software Developer",
        status="in_progress",
        turns=turns,
        overall_score=None,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {
        "id": row.id,
        "target_role": row.target_role,
        "status": row.status,
        "engine_mode": mode,
        "turns": row.turns,
    }


@router.post("/transcribe")
async def transcribe_voice(
    file: UploadFile = File(...),
    user: User = Depends(require_role("candidate")),
):
    content = await file.read()
    return await transcribe_audio_bytes(file.filename or "audio.webm", content, file.content_type or "audio/webm")


@router.post("/{interview_id}/respond")
async def submit_turn_response(
    interview_id: str,
    payload: RespondRequest,
    user: User = Depends(require_role("candidate")),
    db: Session = Depends(get_db),
):
    cand = _get_candidate(db, user)
    row = db.query(Interview).filter(Interview.id == interview_id, Interview.candidate_id == cand.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Interview session not found.")

    turns = list(row.turns or [])
    if payload.question_index < 0 or payload.question_index >= len(turns):
        raise HTTPException(status_code=400, detail="Invalid question index.")

    q_text = turns[payload.question_index]["question"]
    llm_out, _mode = await generate_llm_text(
        "Evaluate an interview answer. Respond strictly with JSON: {\"score\": number 0-100, \"feedback\": \"concise coaching feedback\"}.",
        f"Role: {row.target_role}\nQuestion: {q_text}\nCandidate Answer: {payload.transcript}",
    )
    parsed = try_parse_json(llm_out)
    if isinstance(parsed, dict) and "score" in parsed:
        score = max(0.0, min(100.0, float(parsed["score"])))
        feedback = str(parsed.get("feedback", ""))
    else:
        score, feedback = _heuristic_eval(payload.transcript)

    turns[payload.question_index] = {
        **turns[payload.question_index],
        "transcript": payload.transcript.strip(),
        "score": round(score, 1),
        "feedback": feedback,
    }
    row.turns = turns
    db.commit()
    return {"turn": turns[payload.question_index], "turns": row.turns}


@router.post("/{interview_id}/complete")
def complete_interview(
    interview_id: str,
    user: User = Depends(require_role("candidate")),
    db: Session = Depends(get_db),
):
    cand = _get_candidate(db, user)
    row = db.query(Interview).filter(Interview.id == interview_id, Interview.candidate_id == cand.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Interview session not found.")

    scores = [t["score"] for t in (row.turns or []) if t.get("score") is not None]
    overall = round(sum(scores) / len(scores), 1) if scores else None
    row.status = "completed"
    row.overall_score = overall
    row.completed_at = datetime.now(timezone.utc)
    row.feedback_summary = (
        f"Completed {len(scores)} of {len(row.turns or [])} responses. "
        + ("Strong technical communication across answered prompts." if (overall or 0) >= 80 else "Focus on adding concrete examples and measurable results using the STAR framework.")
    )
    db.commit()
    return {
        "id": row.id,
        "status": row.status,
        "overall_score": row.overall_score,
        "feedback_summary": row.feedback_summary,
        "turns": row.turns,
    }


@router.get("/me")
def list_my_interviews(user: User = Depends(require_role("candidate")), db: Session = Depends(get_db)):
    cand = _get_candidate(db, user)
    rows = db.query(Interview).filter(Interview.candidate_id == cand.id).order_by(Interview.created_at.desc()).all()
    return {
        "items": [
            {
                "id": r.id,
                "target_role": r.target_role,
                "status": r.status,
                "overall_score": r.overall_score,
                "feedback_summary": r.feedback_summary,
                "turns": r.turns,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ]
    }

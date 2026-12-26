from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.deps import require_role
from app.models.assessment import Answer, Assessment, Question
from app.models.user import Candidate, User
from app.services.llm_service import generate_llm_text, try_parse_json

router = APIRouter(prefix="/assessments", tags=["AI Assessments"])

QUESTION_BANK = [
    {
        "topic": "Python",
        "difficulty": "easy",
        "prompt": "Which built-in Python data structure preserves insertion order and enforces unique keys?",
        "options": ["list", "dict", "set", "tuple"],
        "correct_answer": "dict",
        "explanation": "Since Python 3.7, dicts preserve insertion order and store unique keys.",
    },
    {
        "topic": "DSA",
        "difficulty": "medium",
        "prompt": "What is the average time complexity of searching for a key in a hash table?",
        "options": ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
        "correct_answer": "O(1)",
        "explanation": "Hash tables achieve constant-time average lookup via hash indexing.",
    },
    {
        "topic": "SQL & Databases",
        "difficulty": "medium",
        "prompt": "Which SQL clause filters grouped aggregate results after GROUP BY?",
        "options": ["WHERE", "HAVING", "ORDER BY", "DISTINCT"],
        "correct_answer": "HAVING",
        "explanation": "WHERE filters rows before grouping; HAVING filters aggregated groups.",
    },
    {
        "topic": "Web & APIs",
        "difficulty": "easy",
        "prompt": "Which HTTP status code indicates that authentication credentials are missing or invalid?",
        "options": ["200", "401", "404", "500"],
        "correct_answer": "401",
        "explanation": "401 Unauthorized signals missing or invalid auth credentials.",
    },
    {
        "topic": "AI/ML",
        "difficulty": "medium",
        "prompt": "Which metric is best suited for evaluating a binary classifier on a heavily imbalanced dataset?",
        "options": ["Accuracy", "F1-Score", "MSE", "R-squared"],
        "correct_answer": "F1-Score",
        "explanation": "F1-Score balances precision and recall, avoiding misleading accuracy on imbalanced classes.",
    },
    {
        "topic": "System Design",
        "difficulty": "hard",
        "prompt": "Which strategy helps prevent duplicate job ingestion from multiple external APIs?",
        "options": ["Disabling indexes", "Unique deduplication hash constraint", "Randomizing IDs", "Ignoring HTTP errors"],
        "correct_answer": "Unique deduplication hash constraint",
        "explanation": "A unique hash over normalized (title, company, location, host) ensures idempotent deduplication.",
    },
    {
        "topic": "Aptitude",
        "difficulty": "easy",
        "prompt": "If an API processes 120 requests in 4 seconds, how many requests does it handle in 15 seconds at the same rate?",
        "options": ["360", "420", "450", "480"],
        "correct_answer": "450",
        "explanation": "Rate is 30 req/sec; 30 * 15 = 450 requests.",
    },
    {
        "topic": "React & Frontend",
        "difficulty": "medium",
        "prompt": "Which React hook is primarily used to synchronize a component with an external API or side effect?",
        "options": ["useState", "useEffect", "useMemo", "useRef"],
        "correct_answer": "useEffect",
        "explanation": "useEffect executes side effects like API fetches after render.",
    },
]


class StartAssessmentRequest(BaseModel):
    topic: str = "Full-Stack & CS Fundamentals"
    difficulty: str = Field(default="mixed", pattern="^(easy|medium|hard|mixed)$")
    num_questions: int = Field(default=6, ge=3, le=12)
    duration_minutes: int = Field(default=15, ge=5, le=60)
    assessment_type: str = Field(default="mock_test", pattern="^(mock_test|adaptive)$")
    job_id: str | None = None


class AnswerRequest(BaseModel):
    question_id: str
    selected_answer: str


def _get_candidate(db: Session, user: User) -> Candidate:
    cand = db.query(Candidate).filter(Candidate.user_id == user.id).first()
    if not cand:
        cand = Candidate(user_id=user.id, location="India", skills=[])
        db.add(cand)
        db.commit()
        db.refresh(cand)
    return cand


@router.post("/start", status_code=status.HTTP_201_CREATED)
async def start_assessment(
    payload: StartAssessmentRequest,
    user: User = Depends(require_role("candidate")),
    db: Session = Depends(get_db),
):
    cand = _get_candidate(db, user)

    questions_data = None
    if payload.assessment_type == "adaptive" or payload.topic:
        llm_out, _mode = await generate_llm_text(
            "You generate multiple-choice technical assessment questions. Respond strictly with a JSON array of objects containing keys: topic, difficulty, prompt, options (4 strings), correct_answer (must match one option exactly), explanation.",
            f"Generate {payload.num_questions} {payload.difficulty} MCQ questions on '{payload.topic}'.",
        )
        parsed = try_parse_json(llm_out)
        if isinstance(parsed, list) and len(parsed) >= 3:
            questions_data = parsed[: payload.num_questions]

    if not questions_data:
        pool = [
            q for q in QUESTION_BANK
            if payload.difficulty == "mixed" or q["difficulty"] == payload.difficulty
        ]
        if len(pool) < payload.num_questions:
            pool = QUESTION_BANK
        questions_data = pool[: payload.num_questions]

    assessment = Assessment(
        candidate_id=cand.id,
        job_id=payload.job_id,
        title=f"{payload.topic} ({payload.difficulty.title()})",
        assessment_type=payload.assessment_type,
        topic=payload.topic,
        difficulty=payload.difficulty,
        duration_minutes=payload.duration_minutes,
        status="in_progress",
        score_pct=None,
        total_questions=len(questions_data),
    )
    db.add(assessment)
    db.flush()

    created_q = []
    for idx, q in enumerate(questions_data):
        row = Question(
            assessment_id=assessment.id,
            order_index=idx,
            topic=str(q.get("topic", payload.topic)),
            difficulty=str(q.get("difficulty", "medium")),
            question_type="mcq",
            prompt=str(q["prompt"]),
            options=list(q.get("options", [])),
            correct_answer=str(q["correct_answer"]),
            explanation=str(q.get("explanation", "")),
        )
        db.add(row)
        db.flush()
        created_q.append({
            "id": row.id,
            "order_index": row.order_index,
            "topic": row.topic,
            "difficulty": row.difficulty,
            "prompt": row.prompt,
            "options": row.options,
        })

    db.commit()
    return {
        "id": assessment.id,
        "title": assessment.title,
        "duration_minutes": assessment.duration_minutes,
        "status": assessment.status,
        "started_at": assessment.started_at.isoformat(),
        "questions": created_q,
    }


@router.get("/me")
def list_my_assessments(user: User = Depends(require_role("candidate")), db: Session = Depends(get_db)):
    cand = _get_candidate(db, user)
    rows = db.query(Assessment).filter(Assessment.candidate_id == cand.id).order_by(Assessment.started_at.desc()).all()
    return {
        "items": [
            {
                "id": a.id,
                "title": a.title,
                "topic": a.topic,
                "difficulty": a.difficulty,
                "assessment_type": a.assessment_type,
                "status": a.status,
                "score_pct": a.score_pct,
                "correct_count": a.correct_count,
                "total_questions": a.total_questions,
                "started_at": a.started_at.isoformat() if a.started_at else None,
                "submitted_at": a.submitted_at.isoformat() if a.submitted_at else None,
            }
            for a in rows
        ]
    }


@router.post("/{assessment_id}/answer")
def save_answer(
    assessment_id: str,
    payload: AnswerRequest,
    user: User = Depends(require_role("candidate")),
    db: Session = Depends(get_db),
):
    cand = _get_candidate(db, user)
    assessment = db.query(Assessment).filter(Assessment.id == assessment_id, Assessment.candidate_id == cand.id).first()
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found.")
    if assessment.status != "in_progress":
        raise HTTPException(status_code=400, detail="Assessment has already been submitted.")

    question = db.query(Question).filter(Question.id == payload.question_id, Question.assessment_id == assessment_id).first()
    if not question:
        raise HTTPException(status_code=404, detail="Question not found.")

    is_correct = payload.selected_answer.strip().lower() == question.correct_answer.strip().lower()
    existing = db.query(Answer).filter(Answer.question_id == question.id, Answer.candidate_id == cand.id).first()
    if existing:
        existing.selected_answer = payload.selected_answer
        existing.is_correct = is_correct
        existing.points_awarded = 1.0 if is_correct else 0.0
    else:
        db.add(
            Answer(
                question_id=question.id,
                candidate_id=cand.id,
                selected_answer=payload.selected_answer,
                is_correct=is_correct,
                points_awarded=1.0 if is_correct else 0.0,
            )
        )
    db.commit()
    return {"saved": True, "question_id": question.id}


@router.post("/{assessment_id}/submit")
def submit_assessment(
    assessment_id: str,
    user: User = Depends(require_role("candidate")),
    db: Session = Depends(get_db),
):
    cand = _get_candidate(db, user)
    assessment = db.query(Assessment).filter(Assessment.id == assessment_id, Assessment.candidate_id == cand.id).first()
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found.")

    questions = db.query(Question).filter(Question.assessment_id == assessment_id).order_by(Question.order_index).all()
    answers = {
        a.question_id: a
        for a in db.query(Answer).filter(Answer.candidate_id == cand.id, Answer.question_id.in_([q.id for q in questions])).all()
    }

    correct = 0
    review = []
    for q in questions:
        ans = answers.get(q.id)
        ok = bool(ans and ans.is_correct)
        if ok:
            correct += 1
        review.append({
            "question_id": q.id,
            "prompt": q.prompt,
            "topic": q.topic,
            "selected_answer": ans.selected_answer if ans else None,
            "correct_answer": q.correct_answer,
            "is_correct": ok,
            "explanation": q.explanation,
        })

    total = max(1, len(questions))
    score_pct = round((correct / total) * 100.0, 1)
    assessment.status = "submitted"
    assessment.correct_count = correct
    assessment.total_questions = len(questions)
    assessment.score_pct = score_pct
    assessment.submitted_at = datetime.now(timezone.utc)
    db.commit()

    return {
        "id": assessment.id,
        "status": assessment.status,
        "correct_count": correct,
        "total_questions": len(questions),
        "score_pct": score_pct,
        "review": review,
    }

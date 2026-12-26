from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.intelligence import Notification
from app.models.user import User
from app.services.llm_service import generate_llm_text, llm_status

router = APIRouter(tags=["AI Career Assistant & Notifications"])


class ChatRequest(BaseModel):
    message: str
    context_role: str = ""


def _fallback_career_reply(msg: str, role: str) -> str:
    m = msg.lower()
    target = role or "your target tech role"
    if "resume" in m or "cv" in m or "ats" in m:
        return (
            f"For {target}, keep your resume to 1 page (for freshers/0-3 yrs), use a clean single-column layout, "
            "lead each bullet with a strong action verb + tool + measurable outcome (e.g., 'Reduced API latency by 35% using Redis caching'), "
            "and tailor your top 8–10 skills directly to the job description. Upload your PDF in **Resume Analyzer** for instant gap scoring."
        )
    if "interview" in m or "hr" in m or "star" in m:
        return (
            "Structure behavioral answers using **STAR** (Situation, Task, Action, Result) in under 90 seconds. "
            "For technical rounds, clarify constraints first, talk through brute-force vs. optimal trade-offs, and narrate your testing strategy. "
            "Practice role-specific prompts in the **Voice Interview** module."
        )
    if "roadmap" in m or "skill" in m or "learn" in m or "fresher" in m:
        return (
            f"A strong 6-week roadmap for {target}: (1) Core language & DSA patterns (arrays, hash maps, trees, graphs), "
            "(2) SQL + relational database design, (3) One deployed full-stack or ML project with README + live link, "
            "(4) Git/GitHub + REST API fundamentals, (5) Timed mock tests & coding drills, (6) Weekly resume-to-JD alignment checks."
        )
    if "job" in m or "apply" in m or "salary" in m:
        return (
            "Check the **Live Jobs** page for current external listings and filter by India / Remote / Fresher / Internship. "
            "Apply early via the official link, save roles you want to track, and customize your resume keywords before submitting."
        )
    return (
        f"Great question about {target}! Focus on three pillars: (1) verified hands-on projects with measurable outcomes, "
        "(2) consistent DSA & core CS fundamentals practice, and (3) targeted applications aligned with your real skills. "
        "Ask me specifically about **resume tips**, **interview prep**, **skill roadmaps**, or **job search strategy**."
    )


@router.get("/assistant/status")
def assistant_status():
    return llm_status()


@router.post("/assistant/chat")
async def chat_with_assistant(
    payload: ChatRequest,
    user: User = Depends(get_current_user),
):
    sys_prompt = (
        "You are an ethical, practical AI Career Assistant for Indian engineering students and software/AI job seekers. "
        "Give concise, actionable advice on careers, resumes, interviews, job prep, and skill development. "
        "Never fabricate live job listings or salaries."
    )
    usr_prompt = f"User role: {user.role}. Target role: {payload.context_role or 'Not specified'}.\nQuestion: {payload.message}"
    llm_out, mode = await generate_llm_text(sys_prompt, usr_prompt)
    return {
        "reply": llm_out or _fallback_career_reply(payload.message, payload.context_role),
        "mode": mode,
    }


@router.get("/notifications/me")
def list_my_notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Notification).filter(Notification.user_id == user.id).order_by(Notification.created_at.desc()).limit(25).all()
    return {
        "items": [
            {
                "id": n.id,
                "type": n.type,
                "title": n.title,
                "message": n.message,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat() if n.created_at else None,
            }
            for n in rows
        ]
    }


@router.patch("/notifications/{notif_id}/read")
def mark_notification_read(
    notif_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    n = db.query(Notification).filter(Notification.id == notif_id, Notification.user_id == user.id).first()
    if n:
        n.is_read = True
        db.commit()
    return {"ok": True}

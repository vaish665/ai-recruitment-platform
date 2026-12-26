from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.models.intelligence import ActivityLog
from app.models.user import Candidate, Recruiter, User

router = APIRouter(prefix="/auth", tags=["Authentication"])


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    role: str = Field(default="candidate", pattern="^(candidate|recruiter)$")
    company_name: str = ""
    preferred_role: str = ""
    location: str = "India"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


def _serialize_user(user: User, db: Session) -> dict:
    data = {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "is_active": user.is_active,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }
    if user.role == "candidate":
        profile = db.query(Candidate).filter(Candidate.user_id == user.id).first()
        if profile:
            data["candidate_id"] = profile.id
            data["profile"] = {
                "education": profile.education,
                "experience_years": profile.experience_years,
                "experience_summary": profile.experience_summary,
                "location": profile.location,
                "preferred_role": profile.preferred_role,
                "bio": profile.bio,
                "skills": profile.skills or [],
                "phone": profile.phone,
            }
    elif user.role == "recruiter":
        profile = db.query(Recruiter).filter(Recruiter.user_id == user.id).first()
        if profile:
            data["recruiter_id"] = profile.id
            data["profile"] = {
                "company_name": profile.company_name,
                "company_website": profile.company_website,
                "designation": profile.designation,
                "location": profile.location,
                "verified": profile.verified,
            }
    return data


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email_norm = payload.email.strip().lower()
    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    user = User(
        email=email_norm,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        role=payload.role,
        is_active=True,
    )
    db.add(user)
    db.flush()

    if payload.role == "candidate":
        db.add(
            Candidate(
                user_id=user.id,
                preferred_role=payload.preferred_role.strip(),
                location=payload.location.strip() or "India",
                skills=[],
            )
        )
    elif payload.role == "recruiter":
        db.add(
            Recruiter(
                user_id=user.id,
                company_name=payload.company_name.strip() or "Independent Employer",
                location=payload.location.strip() or "India",
            )
        )

    db.add(
        ActivityLog(
            actor_user_id=user.id,
            action="user_registered",
            entity_type="user",
            entity_id=user.id,
            details={"role": user.role},
        )
    )
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.role, user.email)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": _serialize_user(user, db),
    }


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email_norm = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email_norm).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated by an administrator.",
        )

    token = create_access_token(user.id, user.role, user.email)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": _serialize_user(user, db),
    }


@router.get("/me")
def me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _serialize_user(current_user, db)

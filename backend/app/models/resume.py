from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.user import new_uuid, utcnow


class Resume(Base):
    __tablename__ = "resumes"

    id = Column(String(36), primary_key=True, default=new_uuid)
    candidate_id = Column(String(36), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False, index=True)
    original_filename = Column(String(255), nullable=False)
    stored_path = Column(String(500), nullable=False)
    mime_type = Column(String(100), default="application/pdf", nullable=False)
    file_size = Column(Integer, default=0, nullable=False)
    raw_text = Column(Text, default="", nullable=False)
    parsed_education = Column(JSON, default=list, nullable=False)
    parsed_experience = Column(JSON, default=list, nullable=False)
    is_primary = Column(Boolean, default=True, nullable=False)
    uploaded_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    candidate = relationship("Candidate", back_populates="resumes")
    extracted_skills = relationship("ExtractedSkill", back_populates="resume", cascade="all, delete-orphan")


class ExtractedSkill(Base):
    __tablename__ = "extracted_skills"

    id = Column(String(36), primary_key=True, default=new_uuid)
    resume_id = Column(String(36), ForeignKey("resumes.id", ondelete="CASCADE"), nullable=False, index=True)
    skill_name = Column(String(120), nullable=False, index=True)
    category = Column(String(80), default="Technical", nullable=False)
    confidence = Column(Float, default=0.9, nullable=False)
    source = Column(String(32), default="nlp", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    resume = relationship("Resume", back_populates="extracted_skills")

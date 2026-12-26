from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.user import new_uuid, utcnow


class JobSource(Base):
    __tablename__ = "job_sources"

    id = Column(String(36), primary_key=True, default=new_uuid)
    slug = Column(String(64), unique=True, index=True, nullable=False)
    name = Column(String(120), nullable=False)
    provider_type = Column(String(40), nullable=False, default="external_api")  # external_api | manual_verified
    is_enabled = Column(Boolean, default=True, nullable=False)
    is_configured = Column(Boolean, default=False, nullable=False)
    requires_api_key = Column(Boolean, default=True, nullable=False)
    docs_url = Column(String(255), default="", nullable=False)
    last_sync_at = Column(DateTime(timezone=True), nullable=True)
    last_sync_status = Column(String(40), default="never_synced", nullable=False)  # ok | error | not_configured | never_synced
    last_error = Column(Text, nullable=True)
    jobs_fetched_count = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    jobs = relationship("Job", back_populates="source")


class Job(Base):
    __tablename__ = "jobs"
    __table_args__ = (
        Index("ix_jobs_status_country", "status", "country"),
        Index("ix_jobs_title_company", "title", "company"),
    )

    id = Column(String(36), primary_key=True, default=new_uuid)
    source_id = Column(String(36), ForeignKey("job_sources.id", ondelete="SET NULL"), nullable=True)
    recruiter_id = Column(String(36), ForeignKey("recruiters.id", ondelete="SET NULL"), nullable=True)
    external_id = Column(String(255), nullable=True)
    dedup_hash = Column(String(64), unique=True, index=True, nullable=False)
    is_external = Column(Boolean, default=True, nullable=False)
    is_verified = Column(Boolean, default=False, nullable=False)
    verification_note = Column(String(255), default="", nullable=False)

    title = Column(String(255), index=True, nullable=False)
    company = Column(String(180), index=True, nullable=False)
    location = Column(String(200), default="India", nullable=False)
    country = Column(String(80), default="India", nullable=False)
    work_mode = Column(String(40), default="unknown", nullable=False)  # remote | hybrid | onsite | unknown
    job_type = Column(String(60), default="Full-time", nullable=False)  # Full-time | Internship | Contract | Part-time
    experience_level = Column(String(60), default="Not specified", nullable=False)  # Fresher | Internship | Mid | Senior | Experienced
    salary_min = Column(Float, nullable=True)
    salary_max = Column(Float, nullable=True)
    salary_currency = Column(String(16), nullable=True)
    salary_display = Column(String(120), nullable=True)
    required_skills = Column(JSON, default=list, nullable=False)
    description = Column(Text, nullable=False)
    apply_url = Column(String(1000), nullable=False)
    posted_at = Column(DateTime(timezone=True), nullable=True)
    last_fetched_at = Column(DateTime(timezone=True), nullable=True, index=True)
    status = Column(String(32), default="active", index=True, nullable=False)  # active | expired | reported | closed
    report_reason = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    source = relationship("JobSource", back_populates="jobs")
    recruiter = relationship("Recruiter", back_populates="jobs")
    saved_by = relationship("SavedJob", back_populates="job", cascade="all, delete-orphan")
    applications = relationship("Application", back_populates="job", cascade="all, delete-orphan")


class SavedJob(Base):
    __tablename__ = "saved_jobs"
    __table_args__ = (UniqueConstraint("candidate_id", "job_id", name="uq_saved_candidate_job"),)

    id = Column(String(36), primary_key=True, default=new_uuid)
    candidate_id = Column(String(36), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False, index=True)
    job_id = Column(String(36), ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    candidate = relationship("Candidate", back_populates="saved_jobs")
    job = relationship("Job", back_populates="saved_by")


class Application(Base):
    __tablename__ = "applications"
    __table_args__ = (UniqueConstraint("candidate_id", "job_id", name="uq_application_candidate_job"),)

    id = Column(String(36), primary_key=True, default=new_uuid)
    candidate_id = Column(String(36), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False, index=True)
    job_id = Column(String(36), ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False, index=True)
    resume_id = Column(String(36), ForeignKey("resumes.id", ondelete="SET NULL"), nullable=True)
    status = Column(String(40), default="applied", index=True, nullable=False)  # applied | screening | shortlisted | interview | offer | hired | rejected
    match_score = Column(Float, nullable=True)
    cover_note = Column(Text, default="", nullable=False)
    recruiter_notes = Column(Text, default="", nullable=False)
    applied_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    candidate = relationship("Candidate", back_populates="applications")
    job = relationship("Job", back_populates="applications")

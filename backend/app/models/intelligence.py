from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, JSON, String, Text
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.user import new_uuid, utcnow


class Scorecard(Base):
    __tablename__ = "scorecards"

    id = Column(String(36), primary_key=True, default=new_uuid)
    candidate_id = Column(String(36), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False, index=True)
    job_id = Column(String(36), ForeignKey("jobs.id", ondelete="SET NULL"), nullable=True, index=True)
    resume_match_pct = Column(Float, nullable=True)
    mock_test_pct = Column(Float, nullable=True)
    interview_pct = Column(Float, nullable=True)
    coding_pct = Column(Float, nullable=True)
    overall_pct = Column(Float, nullable=True)
    completed_components = Column(JSON, default=list, nullable=False)
    incomplete_components = Column(JSON, default=list, nullable=False)
    explanation = Column(JSON, default=dict, nullable=False)
    strengths = Column(JSON, default=list, nullable=False)
    improvements = Column(JSON, default=list, nullable=False)
    recommended_topics = Column(JSON, default=list, nullable=False)
    integrity_flags = Column(JSON, default=list, nullable=False)
    human_review_note = Column(Text, default="AI scores support human review and do not independently make hiring decisions.", nullable=False)
    generated_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class LearningRoadmap(Base):
    __tablename__ = "learning_roadmaps"

    id = Column(String(36), primary_key=True, default=new_uuid)
    candidate_id = Column(String(36), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False, index=True)
    target_role = Column(String(180), nullable=False)
    skill_gaps = Column(JSON, default=list, nullable=False)
    milestones = Column(JSON, default=list, nullable=False)
    progress_pct = Column(Float, default=0.0, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String(36), primary_key=True, default=new_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    type = Column(String(50), default="info", nullable=False)
    title = Column(String(180), nullable=False)
    message = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="notifications")


class InterviewSchedule(Base):
    __tablename__ = "interview_schedules"

    id = Column(String(36), primary_key=True, default=new_uuid)
    application_id = Column(String(36), ForeignKey("applications.id", ondelete="CASCADE"), nullable=False, index=True)
    recruiter_id = Column(String(36), ForeignKey("recruiters.id", ondelete="CASCADE"), nullable=False)
    candidate_id = Column(String(36), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False)
    scheduled_at = Column(DateTime(timezone=True), nullable=False, index=True)
    meeting_link = Column(String(500), default="", nullable=False)
    round_type = Column(String(80), default="Technical Interview", nullable=False)
    status = Column(String(32), default="scheduled", nullable=False)  # scheduled | completed | cancelled
    human_feedback = Column(Text, default="", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id = Column(String(36), primary_key=True, default=new_uuid)
    actor_user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    action = Column(String(120), nullable=False, index=True)
    entity_type = Column(String(80), default="", nullable=False)
    entity_id = Column(String(80), default="", nullable=False)
    details = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

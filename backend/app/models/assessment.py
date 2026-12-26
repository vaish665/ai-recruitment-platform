from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.user import new_uuid, utcnow


class Assessment(Base):
    __tablename__ = "assessments"

    id = Column(String(36), primary_key=True, default=new_uuid)
    candidate_id = Column(String(36), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False, index=True)
    job_id = Column(String(36), ForeignKey("jobs.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(200), nullable=False)
    assessment_type = Column(String(40), default="mock_test", nullable=False)  # mock_test | adaptive
    topic = Column(String(120), default="Software Engineering", nullable=False)
    difficulty = Column(String(32), default="mixed", nullable=False)  # easy | medium | hard | mixed
    duration_minutes = Column(Integer, default=15, nullable=False)
    status = Column(String(32), default="in_progress", nullable=False)  # in_progress | submitted | expired
    score_pct = Column(Float, nullable=True)  # NULL when incomplete — never coerce missing to 0
    correct_count = Column(Integer, default=0, nullable=False)
    total_questions = Column(Integer, default=0, nullable=False)
    started_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    submitted_at = Column(DateTime(timezone=True), nullable=True)

    questions = relationship("Question", back_populates="assessment", cascade="all, delete-orphan")


class Question(Base):
    __tablename__ = "questions"

    id = Column(String(36), primary_key=True, default=new_uuid)
    assessment_id = Column(String(36), ForeignKey("assessments.id", ondelete="CASCADE"), nullable=False, index=True)
    order_index = Column(Integer, default=0, nullable=False)
    topic = Column(String(100), default="General", nullable=False)
    difficulty = Column(String(24), default="medium", nullable=False)
    question_type = Column(String(24), default="mcq", nullable=False)  # mcq | short
    prompt = Column(Text, nullable=False)
    options = Column(JSON, default=list, nullable=False)
    correct_answer = Column(String(500), nullable=False)
    explanation = Column(Text, default="", nullable=False)

    assessment = relationship("Assessment", back_populates="questions")
    answers = relationship("Answer", back_populates="question", cascade="all, delete-orphan")


class Answer(Base):
    __tablename__ = "answers"
    __table_args__ = (UniqueConstraint("question_id", "candidate_id", name="uq_answer_question_candidate"),)

    id = Column(String(36), primary_key=True, default=new_uuid)
    question_id = Column(String(36), ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, index=True)
    candidate_id = Column(String(36), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False, index=True)
    selected_answer = Column(Text, nullable=False)
    is_correct = Column(Boolean, nullable=True)
    points_awarded = Column(Float, default=0.0, nullable=False)
    answered_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    question = relationship("Question", back_populates="answers")


class Interview(Base):
    __tablename__ = "interviews"

    id = Column(String(36), primary_key=True, default=new_uuid)
    candidate_id = Column(String(36), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False, index=True)
    job_id = Column(String(36), ForeignKey("jobs.id", ondelete="SET NULL"), nullable=True)
    target_role = Column(String(180), nullable=False)
    status = Column(String(32), default="in_progress", nullable=False)  # in_progress | completed
    turns = Column(JSON, default=list, nullable=False)
    overall_score = Column(Float, nullable=True)
    feedback_summary = Column(Text, default="", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)


class CodingResult(Base):
    __tablename__ = "coding_results"

    id = Column(String(36), primary_key=True, default=new_uuid)
    candidate_id = Column(String(36), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False, index=True)
    problem_id = Column(String(80), nullable=False)
    problem_title = Column(String(200), nullable=False)
    language = Column(String(40), nullable=False)
    submitted_code = Column(Text, nullable=False)
    passed_count = Column(Integer, default=0, nullable=False)
    total_tests = Column(Integer, default=0, nullable=False)
    score_pct = Column(Float, nullable=True)
    execution_mode = Column(String(50), nullable=False)  # judge0 | piston | sandbox_unconfigured
    stdout_summary = Column(Text, default="", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

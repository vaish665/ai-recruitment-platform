from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
import hashlib
import re
from urllib.parse import urlparse


def strip_html(text: str | None) -> str:
    if not text:
        return ""
    cleaned = re.sub(r"<[^>]+>", " ", text)
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned.strip()


def infer_work_mode(text: str, remote_flag: bool = False) -> str:
    if remote_flag:
        return "remote"
    lower = (text or "").lower()
    if "remote" in lower or "work from home" in lower or "wfh" in lower:
        return "remote"
    if "hybrid" in lower:
        return "hybrid"
    if "on-site" in lower or "onsite" in lower or "in-office" in lower:
        return "onsite"
    return "unknown"


def infer_experience_level(title: str, description: str) -> str:
    combined = f"{title} {description}".lower()
    if "intern" in combined:
        return "Internship"
    if any(k in combined for k in ("fresher", "entry level", "entry-level", "graduate", "0-1 year", "0-2 year")):
        return "Fresher"
    if any(k in combined for k in ("senior", "sr.", "lead", "staff", "principal", "architect")):
        return "Senior"
    if any(k in combined for k in ("mid-level", "2-5 year", "3+ year", "4+ year")):
        return "Mid"
    return "Experienced"


def compute_dedup_hash(title: str, company: str, location: str, apply_url: str) -> str:
    host = urlparse(apply_url or "").netloc.lower()
    norm = "|".join([
        re.sub(r"\s+", " ", (title or "").strip().lower()),
        re.sub(r"\s+", " ", (company or "").strip().lower()),
        re.sub(r"\s+", " ", (location or "").strip().lower())[:60],
        host,
    ])
    return hashlib.sha256(norm.encode("utf-8")).hexdigest()


@dataclass
class NormalizedJob:
    external_id: str
    title: str
    company: str
    location: str
    country: str
    work_mode: str
    job_type: str
    experience_level: str
    description: str
    apply_url: str
    salary_min: float | None = None
    salary_max: float | None = None
    salary_currency: str | None = None
    salary_display: str | None = None
    required_skills: list[str] = field(default_factory=list)
    posted_at: datetime | None = None


class BaseJobProvider(ABC):
    slug: str = ""
    name: str = ""
    requires_api_key: bool = True
    docs_url: str = ""

    @abstractmethod
    def is_configured(self) -> bool:
        raise NotImplementedError

    @abstractmethod
    async def fetch_jobs(
        self,
        query: str = "software developer",
        location: str = "India",
        limit: int = 25,
    ) -> list[NormalizedJob]:
        raise NotImplementedError

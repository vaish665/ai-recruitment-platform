from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "SmartRecruit AI"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    CORS_ORIGIN_REGEX: str = ""

    SECRET_KEY: str = "dev-insecure-change-me-in-production-env"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    JWT_ALGORITHM: str = "HS256"

    DATABASE_URL: str = f"sqlite:///{(BASE_DIR / 'smart_recruitment_dev.db').as_posix()}"

    UPLOAD_DIR: str = str(BASE_DIR / "uploads" / "resumes")
    MAX_RESUME_SIZE_MB: int = 5

    # Job provider settings
    JOB_SYNC_INTERVAL_MINUTES: int = 120
    JOB_SYNC_ON_STARTUP: bool = False
    ADZUNA_APP_ID: str = ""
    ADZUNA_APP_KEY: str = ""
    JSEARCH_API_KEY: str = ""
    JSEARCH_API_HOST: str = "jsearch.p.rapidapi.com"
    JOOBLE_API_KEY: str = ""
    ENABLE_REMOTIVE: bool = True
    ENABLE_ARBEITNOW: bool = True

    # Optional AI / LLM
    LLM_PROVIDER: str = ""
    GEMINI_API_KEY: str = ""
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"

    # Optional Isolated Code Sandbox
    CODE_RUNNER_PROVIDER: str = ""
    JUDGE0_API_URL: str = ""
    JUDGE0_API_KEY: str = ""
    PISTON_API_URL: str = ""

    # Optional STT
    STT_API_URL: str = ""
    STT_API_KEY: str = ""

    # Optional SMTP
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = "noreply@smartrecruit.local"

    # Optional admin seed
    ADMIN_SEED_EMAIL: str = ""
    ADMIN_SEED_PASSWORD: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def sqlalchemy_database_url(self) -> str:
        """Normalize cloud PostgreSQL URLs (Render/Heroku/Neon) for SQLAlchemy 2 + psycopg2."""
        url = (self.DATABASE_URL or "").strip()
        if url.startswith("postgres://"):
            return "postgresql+psycopg2://" + url[len("postgres://"):]
        if url.startswith("postgresql://") and "+psycopg" not in url:
            return "postgresql+psycopg2://" + url[len("postgresql://"):]
        return url

    @property
    def is_postgres(self) -> bool:
        return self.sqlalchemy_database_url.startswith("postgresql")

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT.strip().lower() == "production"

    @property
    def database_engine_label(self) -> str:
        return "postgresql" if self.is_postgres else "sqlite-dev-fallback"


settings = Settings()
Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)

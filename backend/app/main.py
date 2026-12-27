import asyncio
from contextlib import asynccontextmanager
import logging
import os
from pathlib import Path
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from sqlalchemy import text
from app.core.config import settings
from app.core.database import SessionLocal, engine
from app.core.schema_check import ensure_schema_safely
from app.core.security import hash_password
import app.models  # noqa: F401 — ensure all tables are registered
from app.models.user import User
from app.routers import (
    admin,
    assessments,
    assistant,
    auth,
    candidates,
    coding,
    interviews,
    jobs,
    recruiters,
    resumes,
    scorecards,
)
from app.services.job_providers.aggregator import ensure_job_sources, sync_all_providers

logger = logging.getLogger("smartrecruit")


async def _scheduled_job_sync():
    db = SessionLocal()
    try:
        logger.info("Running scheduled live job provider sync...")
        await sync_all_providers(db, query="software developer", location="India", limit_per_provider=25)
    except Exception as exc:
        logger.warning("Scheduled job sync encountered error: %s", exc)
    finally:
        db.close()


def _seed_optional_admin():
    """Only creates an admin account when ADMIN_SEED_EMAIL & ADMIN_SEED_PASSWORD are explicitly set in .env."""
    if not (settings.ADMIN_SEED_EMAIL.strip() and settings.ADMIN_SEED_PASSWORD.strip()):
        return
    db = SessionLocal()
    try:
        email = settings.ADMIN_SEED_EMAIL.strip().lower()
        if not db.query(User).filter(User.email == email).first():
            db.add(
                User(
                    email=email,
                    password_hash=hash_password(settings.ADMIN_SEED_PASSWORD),
                    full_name="Platform Administrator",
                    role="admin",
                    is_active=True,
                )
            )
            db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.is_production and settings.SECRET_KEY.startswith("dev-insecure"):
        logger.warning("SECURITY WARNING: Default SECRET_KEY is active in production! Set a strong SECRET_KEY env var.")
    if settings.is_production and not settings.is_postgres:
        logger.warning("DATABASE WARNING: Running without PostgreSQL in production mode. Set DATABASE_URL to your managed PostgreSQL connection string.")

    ensure_schema_safely(engine)
    db = SessionLocal()
    try:
        ensure_job_sources(db)
    finally:
        db.close()
    _seed_optional_admin()

    startup_sync_task = None
    if settings.JOB_SYNC_ON_STARTUP:
        # Run asynchronously so cloud health checks pass immediately during boot
        startup_sync_task = asyncio.create_task(_scheduled_job_sync())

    scheduler = AsyncIOScheduler()
    interval = max(15, int(settings.JOB_SYNC_INTERVAL_MINUTES))
    scheduler.add_job(_scheduled_job_sync, "interval", minutes=interval, id="job_sync", replace_existing=True)
    scheduler.start()
    yield
    if startup_sync_task and not startup_sync_task.done():
        startup_sync_task.cancel()
    scheduler.shutdown(wait=False)


app = FastAPI(
    title=settings.APP_NAME,
    description=(
        "AI-Powered Smart Recruitment, Interview & Candidate Assessment Platform API. "
        "Sources real-time job listings exclusively from authorized external providers or verified manual postings."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

cors_kwargs = {
    "allow_origins": settings.cors_origin_list,
    "allow_credentials": True,
    "allow_methods": ["*"],
    "allow_headers": ["*"],
}
if settings.CORS_ORIGIN_REGEX.strip():
    cors_kwargs["allow_origin_regex"] = settings.CORS_ORIGIN_REGEX.strip()

app.add_middleware(CORSMiddleware, **cors_kwargs)

API_PREFIX = "/api"
app.include_router(auth.router, prefix=API_PREFIX)
app.include_router(candidates.router, prefix=API_PREFIX)
app.include_router(jobs.router, prefix=API_PREFIX)
app.include_router(resumes.router, prefix=API_PREFIX)
app.include_router(assessments.router, prefix=API_PREFIX)
app.include_router(interviews.router, prefix=API_PREFIX)
app.include_router(coding.router, prefix=API_PREFIX)
app.include_router(scorecards.router, prefix=API_PREFIX)
app.include_router(recruiters.router, prefix=API_PREFIX)
app.include_router(assistant.router, prefix=API_PREFIX)
app.include_router(admin.router, prefix=API_PREFIX)


@app.get("/api/health", tags=["Health"])
def health_check():
    db_ok = False
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
            db_ok = True
    except Exception as exc:
        logger.error("Database health check failed: %s", exc)
        raise HTTPException(status_code=503, detail="Database connection unavailable.")
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "environment": settings.ENVIRONMENT,
        "database_engine": settings.database_engine_label,
        "database_connected": db_ok,
        "job_sync_interval_minutes": settings.JOB_SYNC_INTERVAL_MINUTES,
    }


def register_spa_fallback(fastapi_app: FastAPI, static_dir: Path) -> bool:
    """Serve built React SPA static files when STATIC_DIR contains index.html."""
    resolved_root = static_dir.resolve()
    index_file = resolved_root / "index.html"
    if not index_file.is_file():
        return False

    reserved_prefixes = ("api/", "docs", "redoc", "openapi.json")

    @fastapi_app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        if full_path == "api" or full_path.startswith(reserved_prefixes):
            raise HTTPException(status_code=404, detail="Not found")
        if full_path:
            candidate = (resolved_root / full_path).resolve()
            if candidate.is_relative_to(resolved_root) and candidate.is_file():
                return FileResponse(candidate)
        return FileResponse(index_file)

    return True


_configured_static_dir = Path(os.getenv("STATIC_DIR", "/app/static"))
_spa_enabled = register_spa_fallback(app, _configured_static_dir)
if _spa_enabled:
    logger.info("Serving built frontend SPA from %s", _configured_static_dir.resolve())
else:
    @app.get("/", tags=["Health"])
    def root():
        return {
            "app": settings.APP_NAME,
            "status": "running",
            "environment": settings.ENVIRONMENT,
            "docs_url": "/docs",
            "health_url": "/api/health",
        }

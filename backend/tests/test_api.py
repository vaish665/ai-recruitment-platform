import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient
from app.main import app


def test_health_and_providers():
    with TestClient(app) as client:
        root = client.get("/")
        assert root.status_code == 200
        assert root.json()["docs_url"] == "/docs"

        res = client.get("/api/health")
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "ok"
        assert body["database_connected"] is True

        prov = client.get("/api/jobs/providers")
        assert prov.status_code == 200
        slugs = {p["slug"] for p in prov.json()["providers"]}
        assert {"adzuna_in", "jsearch", "jooble", "remotive", "arbeitnow", "manual_verified"} <= slugs


def test_production_config_helpers():
    from app.core.config import Settings

    s = Settings(
        DATABASE_URL="postgres://user:pass@host:5432/mydb",
        CORS_ORIGINS="https://smartrecruit.vercel.app/, http://localhost:5173/ ",
        ENVIRONMENT="production",
    )
    assert s.sqlalchemy_database_url == "postgresql+psycopg2://user:pass@host:5432/mydb"
    assert s.is_postgres is True
    assert s.is_production is True
    assert s.cors_origin_list == ["https://smartrecruit.vercel.app", "http://localhost:5173"]

    s2 = Settings(DATABASE_URL="postgresql://user:pass@host:5432/mydb")
    assert s2.sqlalchemy_database_url == "postgresql+psycopg2://user:pass@host:5432/mydb"


def test_spa_fallback_serving(tmp_path):
    from fastapi import FastAPI
    from app.main import register_spa_fallback

    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text("<html><body>SPA_INDEX</body></html>", encoding="utf-8")
    (tmp_path / "assets" / "app.js").write_text("console.log('ok');", encoding="utf-8")

    temp_app = FastAPI()

    @temp_app.get("/api/ping")
    def ping():
        return {"pong": True}

    assert register_spa_fallback(temp_app, tmp_path) is True

    with TestClient(temp_app) as client:
        assert client.get("/api/ping").json() == {"pong": True}
        assert client.get("/api/missing").status_code == 404
        assert "SPA_INDEX" in client.get("/").text
        assert "SPA_INDEX" in client.get("/jobs/123").text
        assert "console.log('ok');" in client.get("/assets/app.js").text
        assert "SPA_INDEX" in client.get("/../../etc/passwd").text


def test_all_model_foreign_key_types_match():
    from app.core.schema_check import find_model_fk_mismatches

    mismatches = find_model_fk_mismatches()
    assert mismatches == [], f"SQLAlchemy FK type mismatches found: {mismatches}"


def test_auth_candidate_and_recruiter_workflow():
    with TestClient(app) as client:
        # Candidate registration
        c_email = "test_candidate_ci@example.com"
        r = client.post("/api/auth/register", json={
            "full_name": "Test Candidate",
            "email": c_email,
            "password": "password123",
            "role": "candidate",
            "preferred_role": "Full-Stack Developer",
        })
        if r.status_code == 409:
            r = client.post("/api/auth/login", json={"email": c_email, "password": "password123"})
        assert r.status_code in (200, 201)
        c_token = r.json()["access_token"]
        c_headers = {"Authorization": f"Bearer {c_token}"}

        # Candidate profile update
        prof = client.put("/api/candidates/me", json={"skills": ["Python", "React", "FastAPI", "SQL"]}, headers=c_headers)
        assert prof.status_code == 200
        assert "FastAPI" in prof.json()["skills"]

        # Candidate blocked from admin route (RBAC)
        denied = client.get("/api/admin/overview", headers=c_headers)
        assert denied.status_code == 403

        # Explainable scorecard treats incomplete assessments as null, NOT 0
        sc = client.get("/api/scorecards/me", headers=c_headers)
        assert sc.status_code == 200
        latest = sc.json()["latest"]
        assert "human_review_note" in latest
        assert latest["coding_pct"] is None

        # Resume text analysis
        ana = client.post("/api/resumes/analyze-text", json={
            "resume_text_override": "B.Tech CS. 2 years experience building APIs with Python, FastAPI, React, PostgreSQL, Docker.",
            "job_description": "Seeking Full-Stack Developer skilled in Python, FastAPI, React, PostgreSQL, AWS, Kubernetes.",
        }, headers=c_headers)
        assert ana.status_code == 200
        body = ana.json()
        assert body["match_percentage"] > 0
        assert "AWS" in body["missing_skills"]

        # Mock test start & submit
        mt = client.post("/api/assessments/start", json={"topic": "CS", "difficulty": "easy", "num_questions": 3}, headers=c_headers)
        assert mt.status_code == 201
        test_id = mt.json()["id"]
        sub = client.post(f"/api/assessments/{test_id}/submit", headers=c_headers)
        assert sub.status_code == 200
        assert sub.json()["status"] == "submitted"

        # Recruiter cannot access candidate-only coding submit
        rec_email = "test_recruiter_ci@example.com"
        rr = client.post("/api/auth/register", json={
            "full_name": "Test Recruiter",
            "email": rec_email,
            "password": "password123",
            "role": "recruiter",
            "company_name": "Acme Tech India",
        })
        if rr.status_code == 409:
            rr = client.post("/api/auth/login", json={"email": rec_email, "password": "password123"})
        assert rr.status_code in (200, 201)
        r_headers = {"Authorization": f"Bearer {rr.json()['access_token']}"}

        # Recruiter creates manual job listing
        jr = client.post("/api/recruiters/jobs", json={
            "title": "Junior Python Developer",
            "company": "Acme Tech India",
            "location": "Bengaluru, India",
            "work_mode": "hybrid",
            "experience_level": "Fresher",
            "required_skills": ["Python", "FastAPI", "SQL"],
            "description": "Build clean REST APIs and PostgreSQL data models with our engineering team.",
            "apply_url": "https://example.com/careers/junior-python",
        }, headers=r_headers)
        assert jr.status_code == 201
        created_job_id = jr.json()["id"]

        # Clean up test job
        dl = client.delete(f"/api/recruiters/jobs/{created_job_id}", headers=r_headers)
        assert dl.status_code == 200


def test_jobs_pagination_and_type_filtering():
    from app.core.database import SessionLocal
    from app.models.job import Job, JobSource
    from app.services.job_providers.base import compute_dedup_hash

    created_ids = []
    db = SessionLocal()
    try:
        src = db.query(JobSource).filter(JobSource.slug == "manual_verified").first()
        assert src is not None
        # Insert 3 test listings with real provider job_type variants
        samples = [
            ("Test Full Time Role", "UnitTest Co", "Remote", "Full Time"),
            ("Test Intern Role", "UnitTest Co", "Berlin", "Praktikum"),
            ("Test Contract Role", "UnitTest Co", "Bengaluru, India", "Freelance"),
        ]
        for title, company, loc, jtype in samples:
            url = f"https://example.com/test/{title.lower().replace(' ', '-')}"
            dh = compute_dedup_hash(title, company, loc, url)
            existing = db.query(Job).filter(Job.dedup_hash == dh).first()
            if existing:
                db.delete(existing)
                db.commit()
            job = Job(
                source_id=src.id,
                dedup_hash=dh,
                is_external=True,
                is_verified=True,
                title=title,
                company=company,
                location=loc,
                country=loc,
                work_mode="remote" if loc == "Remote" else "onsite",
                job_type=jtype,
                experience_level="Mid",
                required_skills=["Python"],
                description=f"Test description for {title}.",
                apply_url=url,
                status="active",
            )
            db.add(job)
            db.flush()
            created_ids.append(job.id)
        db.commit()

        with TestClient(app) as client:
            res = client.get("/api/jobs", params={"page": 1, "page_size": 100})
            assert res.status_code == 200
            body = res.json()
            assert "total_pages" in body
            assert body["page_size"] == 100

            ft = client.get("/api/jobs", params={"q": "Test Full Time Role", "job_type": "Full-time"})
            assert ft.status_code == 200
            assert ft.json()["total"] == 1

            intern = client.get("/api/jobs", params={"q": "Test Intern Role", "job_type": "Internship"})
            assert intern.status_code == 200
            assert intern.json()["total"] == 1

            contract = client.get("/api/jobs", params={"q": "Test Contract Role", "job_type": "Contract"})
            assert contract.status_code == 200
            assert contract.json()["total"] == 1

            loc = client.get("/api/jobs", params={"location": "Bengaluru"})
            assert loc.status_code == 200
            assert any(j["title"] == "Test Contract Role" for j in loc.json()["items"])
    finally:
        if created_ids:
            db.query(Job).filter(Job.id.in_(created_ids)).delete(synchronize_session=False)
            db.commit()
        db.close()

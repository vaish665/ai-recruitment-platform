# SmartRecruit AI — AI-Powered Smart Recruitment, Interview & Candidate Assessment Platform

A full-stack B.Tech final-year major project featuring **genuine real-time job discovery**, **JWT role-based portals** (Candidate, Recruiter, Admin), **PyMuPDF + NLP resume analysis**, **timed AI mock tests**, **voice interviews**, **isolated coding assessment adapters**, **explainable AI scorecards**, and **recruiter analytics**.

---

## Live Deployment

- **Frontend (Vercel):** https://ai-recruitment-platform-inky.vercel.app
- **Backend API (Railway):** https://smartrecruit-ai-api-production.up.railway.app
- **API Health Check:** https://smartrecruit-ai-api-production.up.railway.app/api/health
- **Interactive API Docs (Swagger):** https://smartrecruit-ai-api-production.up.railway.app/docs

---

## Architecture & Stack

- **Frontend (root)**: React 18, Vite 6, Tailwind CSS, React Router, Axios, Recharts, Lucide Icons
- **Backend (`backend/`)**: Python 3.12, FastAPI, SQLAlchemy ORM (19 tables), APScheduler, JWT (`PyJWT` + `bcrypt`)
- **Database**: **PostgreSQL** (`DATABASE_URL=postgresql+psycopg2://...`). Uses a local SQLite fallback ONLY if `DATABASE_URL` is unset during local development.
- **AI/NLP**: PyMuPDF (`fitz`) for PDF extraction, scikit-learn TF-IDF cosine similarity + structured NLP skill taxonomy, optional OpenAI / Gemini LLM integration.
- **Real-Time Jobs (Zero Fake Listings)**: Modular provider adapters for **Adzuna India**, **JSearch (RapidAPI)**, **Jooble**, **Remotive** (no key required), and **Arbeitnow** (no key required), plus clearly labeled **Verified Manual Listings**.
- **Security**: Never executes arbitrary candidate code on the backend host (delegates strictly to Piston/Judge0 when configured). Never exposes API keys in frontend code.

---

## Folder Structure

```text
AI_Recruitment_Platform/
├── backend/
│   ├── app/
│   │   ├── core/               # config, database, security (bcrypt/JWT), deps (RBAC)
│   │   ├── models/             # 19 SQLAlchemy tables
│   │   ├── routers/            # 11 FastAPI routers
│   │   ├── services/
│   │   │   ├── job_providers/  # Adzuna, JSearch, Jooble, Remotive, Arbeitnow + aggregator
│   │   │   ├── nlp_matcher.py
│   │   │   ├── resume_parser.py
│   │   │   ├── llm_service.py
│   │   │   ├── code_runner.py
│   │   │   ├── stt_service.py
│   │   │   ├── scorecard_engine.py
│   │   │   └── email_service.py
│   │   └── main.py
│   ├── tests/test_api.py
│   ├── requirements.txt
│   └── .env.example
├── src/
│   ├── api/client.js           # Axios instance with JWT interceptor
│   ├── context/AuthContext.jsx
│   ├── components/Layout.jsx
│   └── pages/
│       ├── public/             # Home, About, Login, Register, LiveJobs, JobDetails
│       ├── candidate/          # 12 candidate portal pages
│       ├── recruiter/          # 7 recruiter portal pages
│       └── admin/              # AdminDashboard
├── .env.example
├── netlify.toml
└── package.json
```

---

## Quick Setup Instructions

### 1. Backend Setup (`FastAPI` + `PostgreSQL`)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```

Edit `backend/.env` to configure:
- `DATABASE_URL` — your PostgreSQL URL (local Postgres, Neon, Supabase, or Render).
- `SECRET_KEY` — a strong random secret string.
- Optional **India live job API keys**: `ADZUNA_APP_ID` + `ADZUNA_APP_KEY`, `JSEARCH_API_KEY`, `JOOBLE_API_KEY`.
  - Providers without keys honestly display **"Not Connected (API key missing)"**.
  - **Remotive** and **Arbeitnow** work without API keys when outbound internet is available.
- Optional LLM key: `OPENAI_API_KEY` or `GEMINI_API_KEY`.
- Optional code sandbox: `PISTON_API_URL` or `JUDGE0_API_URL`.
- Optional Admin seed: `ADMIN_SEED_EMAIL` + `ADMIN_SEED_PASSWORD`.

Run the FastAPI server:
```powershell
uvicorn app.main:app --reload --port 8000
```
Interactive API docs: `http://localhost:8000/docs`

Run backend automated tests:
```powershell
pytest tests/test_api.py -v
```

### 2. Frontend Setup (`React` + `Vite` + `Tailwind`)

From the repository root:
```powershell
copy .env.example .env
npm.cmd install
npm.cmd run dev
```
Open `http://localhost:5173`.

Production build (also used by Netlify):
```powershell
npm.cmd run build
```

---

## Important Honesty & AI Ethics Guarantees

1. **No fabricated live vacancies**: All external listings come strictly from authorized APIs or recruiter/admin-verified manual postings.
2. **Incomplete != 0**: Missing mock test, voice interview, or coding scores are displayed as `Not Completed` (`null`) and excluded from weighted averages.
3. **Human-in-the-loop AI**: AI scores and resume consistency signals assist human reviewers and never independently make hiring decisions or accuse candidates of fraud.
4. **Safe code evaluation**: User-submitted code is never executed with `eval()`/`exec()`/`subprocess` on the main server.

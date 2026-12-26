# Production Deployment Guide — SmartRecruit AI

Deploy **SmartRecruit AI** with a public HTTPS URL accessible on mobile, tablet, and desktop:

- **Frontend**: Vercel (`vercel.json`)
- **Backend API**: Render (`render.yaml`, or Docker via `backend/Dockerfile`)
- **Database**: Render Managed PostgreSQL (also compatible with Neon / Supabase / Railway Postgres)

> **Security check before pushing:** Confirm `.gitignore` excludes `.env`, `backend/.env`, `*.db`, `backend/uploads/`, and `backend/.venv/`. Never commit secrets or API keys to GitHub.

---

## Step 1 — Push the Project to GitHub

If `git` is not installed yet, install Git for Windows (https://git-scm.com/download/win), then run from `C:\Users\HP\OneDrive\Desktop\AI_Recruitment_Platform`:

```powershell
git init
git add .
git status   # verify NO .env, *.db, or uploads/ files are staged
git commit -m "Prepare SmartRecruit AI for production deployment"
git branch -M main
git remote add origin https://github.com/<your-username>/smartrecruit-ai.git
git push -u origin main
```

---

## Step 2 — Deploy Backend on Render (Connected to Supabase PostgreSQL)

### Option A: One-Click Blueprint (Recommended)
1. First create your free **Supabase** project at https://supabase.com → copy **Project Settings → Database → Connection string → URI (Session Pooler)** and ensure `?sslmode=require` is at the end:
   ```
   postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?sslmode=require
   ```
2. Go to https://dashboard.render.com and click **New → Blueprint**.
3. Connect your GitHub repository (`smartrecruit-ai`).
4. Render detects [`render.yaml`](render.yaml) and provisions only the free Python 3.12 FastAPI Web Service (**`smartrecruit-api`**) — no expiring Render database is created.
   - `DATABASE_URL` = paste your Supabase Session Pooler URI (`postgres://` / `postgresql://` are normalized automatically to `postgresql+psycopg2://`).
   - `SECRET_KEY` = auto-generated securely by Render.
   - `ENVIRONMENT=production`, `DEBUG=false`, `JOB_SYNC_ON_STARTUP=true` (async startup sync).
   - Health check: `/api/health` (verifies Supabase DB connectivity via `SELECT 1`).
5. When prompted for `CORS_ORIGINS`, temporarily enter `https://placeholder.vercel.app` (you will replace this with your real Vercel URL in Step 4).
5. Optionally fill in any authorized API keys (never put these in Vercel):
   - India live job APIs: `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, `JSEARCH_API_KEY`, `JOOBLE_API_KEY`
   - LLM features: `OPENAI_API_KEY` or `GEMINI_API_KEY`
   - Isolated coding sandbox: `PISTON_API_URL` or `JUDGE0_API_URL` + `JUDGE0_API_KEY`
   - Speech-to-Text: `STT_API_URL` + `STT_API_KEY`
   - SMTP email notifications: `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`
   - First admin account: `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD`
6. Click **Apply** and wait for the build to go **Live**.
7. Verify your backend URLs:
   - `https://<your-render-service>.onrender.com/` → service status JSON
   - `https://<your-render-service>.onrender.com/api/health` → `"database_engine": "postgresql"`, `"database_connected": true`
   - `https://<your-render-service>.onrender.com/docs` → Swagger API Documentation

*(Alternative — Docker: Render can also deploy `backend/Dockerfile` directly if you choose Docker runtime.)*

---

## Step 3 — Deploy Frontend on Vercel

1. Go to https://vercel.com/new and import the same GitHub repository.
2. Vercel auto-detects [`vercel.json`](vercel.json) (Vite framework, build `npm run build`, output `dist`, SPA rewrites, and security headers).
3. Under **Environment Variables**, add:
   - Name: `VITE_API_BASE_URL`
   - Value: `https://<your-render-service>.onrender.com/api` *(no trailing slash; replace with your real Render URL from Step 2)*
4. Click **Deploy**.
5. Copy your final public HTTPS URL, e.g.: `https://smartrecruit-ai.vercel.app`.

---

## Step 4 — Lock Down CORS on Render

1. Return to Render Dashboard → **`smartrecruit-api`** → **Environment**.
2. Update:
   - `CORS_ORIGINS` = `https://smartrecruit-ai.vercel.app` *(your exact Vercel URL, no trailing slash)*
   - *(Optional)* `CORS_ORIGIN_REGEX` = `^https://.*\.vercel\.app$` *(only if you also want Vercel preview branch URLs to reach the API)*
3. Save — Render automatically redeploys with the updated CORS policy.

---

## Step 5 — Post-Deployment Smoke Test Checklist

Open your public Vercel HTTPS URL on **both a laptop and a mobile phone** (over cellular data or a different Wi-Fi):

- [ ] `/` Home page and `/about` load cleanly over HTTPS
- [ ] Hard-refreshing a nested route like `/jobs` or `/login` does **not** return 404 (verifies `vercel.json` rewrite)
- [ ] `https://<backend>.onrender.com/api/health` returns `"database_engine": "postgresql"` and `"database_connected": true`
- [ ] `/jobs` displays live external jobs from Remotive & Arbeitnow (and shows `Not Connected` honestly for any provider whose key isn't set)
- [ ] Register a Candidate account → Login → Update Profile → Reload page (JWT persists)
- [ ] Upload a PDF resume in `/candidate/resume-analyzer` → verify PyMuPDF extraction & TF-IDF match report
- [ ] Start and submit an AI Mock Test (`/candidate/mock-test`) → check `/candidate/scorecard`
- [ ] Register a Recruiter account → Create a manual job → View candidates → Check `/recruiter/analytics` charts
- [ ] Sign in as Admin (using `ADMIN_SEED_EMAIL`/`ADMIN_SEED_PASSWORD`) → verify `/admin/dashboard`

---

## Free-Tier Production Notes

1. **Render Free Web Service sleep:** Free services sleep after ~15 min of inactivity; the first request takes ~30–50 seconds to wake up. `src/api/client.js` uses a `60s` timeout and a friendly wake-up message to handle this smoothly.
2. **Render Free PostgreSQL expiry:** Render's free Postgres expires after 30 days. For long-term B.Tech viva demos, you can swap `DATABASE_URL` to a free persistent **Neon** or **Supabase** PostgreSQL connection string at any time with zero code changes.
3. **Uploaded PDF files on Render Free disk:** Render's filesystem is ephemeral (resets on redeploy). Text extracted from PDFs is safely stored in **PostgreSQL** (`resumes.raw_text`), so resume matching & analysis persist across redeploys. Attach a Render Persistent Disk mounted at `/app/uploads` (or S3/R2) if you also need original PDF binaries retained permanently.

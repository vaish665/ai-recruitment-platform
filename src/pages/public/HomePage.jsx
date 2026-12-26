import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Code2,
  FileSearch,
  Globe2,
  Mic,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { PublicNavbar } from '../../components/Layout';

export function HomePage() {
  const modules = [
    { icon: Globe2, title: 'Real-Time Job Discovery', desc: 'Aggregates genuine listings from authorized APIs (Adzuna India, JSearch, Jooble, Remotive, Arbeitnow) plus verified manual postings. Zero fake vacancies.' },
    { icon: FileSearch, title: 'AI Resume Intelligence', desc: 'PyMuPDF PDF parsing, NLP skill extraction, education/experience parsing, TF-IDF JD matching, and downloadable ATS-friendly resume builder.' },
    { icon: Sparkles, title: 'Adaptive AI Mock Tests', desc: 'Timed technical & aptitude tests across easy, medium, and hard levels with auto-submission and detailed answer explanations.' },
    { icon: Mic, title: 'AI Voice Interviewer', desc: 'Role-specific interview questions with browser voice dictation or server STT, instant feedback coaching, and structured STAR scoring.' },
    { icon: Code2, title: 'Isolated Coding Tests', desc: 'Multi-language coding editor connected to sandboxed execution adapters (Piston/Judge0). Never executes untrusted code on the main server.' },
    { icon: TrendingUp, title: 'Explainable Scorecards', desc: 'Transparent component breakdowns where missing assessments are marked incomplete (never coerced to zero). Always supports human review.' },
  ];

  return (
    <div className="min-h-screen bg-white">
      <PublicNavbar />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-brand-50 via-white to-sky-50 py-20 sm:py-24">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8">
          <div className="lg:col-span-7">
            <span className="badge mb-5 border border-brand-200 bg-brand-50 px-3 py-1 text-brand-700">
              <Sparkles className="h-3.5 w-3.5" /> Full-Stack AI Recruitment Platform
            </span>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-5xl">
              Smart Recruitment, Real-Time Jobs &amp;{' '}
              <span className="text-brand-600">Explainable AI Assessments</span>
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600">
              Connect candidates with genuine live job vacancies across India and remote teams while
              evaluating readiness through NLP resume matching, timed mock tests, voice interviews,
              coding assessments, and human-centered scorecards.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/jobs" className="btn-primary px-6 py-3 text-base">
                <Briefcase className="h-5 w-5" /> Browse Live Jobs <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/register" className="btn-secondary px-6 py-3 text-base">
                Create Free Account
              </Link>
            </div>
            <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
              <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-emerald-600" /> Verified External Sources</span>
              <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-emerald-600" /> JWT + Role-Based Security</span>
              <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-emerald-600" /> Human-in-the-Loop AI</span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="card border-brand-100 p-6 shadow-xl shadow-brand-900/5">
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-sm font-bold text-slate-800">Platform Architecture</span>
                <span className="badge bg-emerald-50 text-emerald-700">Live Stack</span>
              </div>
              <div className="space-y-3 text-sm">
                {[
                  ['Frontend', 'React + Vite + Tailwind + Recharts + Axios'],
                  ['Backend', 'FastAPI + SQLAlchemy + JWT RBAC'],
                  ['Database', 'PostgreSQL (19 Relational Tables)'],
                  ['AI / NLP', 'PyMuPDF + Scikit-learn TF-IDF + LLM API'],
                  ['Jobs Engine', '5 Modular Live Provider Adapters'],
                  ['Roles', 'Candidate · Recruiter · Admin Portals'],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-start justify-between gap-4 rounded-lg bg-slate-50 px-3.5 py-2.5">
                    <span className="font-semibold text-slate-700">{k}</span>
                    <span className="text-right text-xs text-slate-600">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Modules */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <div className="text-xs font-bold uppercase tracking-wider text-brand-600">Core Modules</div>
          <h2 className="mt-2 text-3xl font-extrabold text-slate-900">Built for Candidates, Recruiters &amp; Admins</h2>
          <p className="mt-3 text-slate-600">Every workflow connects cleanly to FastAPI REST APIs with honest provider status reporting and explainable AI scoring.</p>
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {modules.map((m) => {
            const Icon = m.icon;
            return (
              <div key={m.title} className="card p-6 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">{m.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{m.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Role CTA */}
      <section className="border-t border-slate-200 bg-slate-50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-3">
            {[
              { title: 'Candidate Portal', desc: 'Upload resumes, discover real-time jobs, take mock tests, practice voice & coding interviews, and track your learning roadmap.', to: '/register?role=candidate', cta: 'Join as Candidate' },
              { title: 'Recruiter Portal', desc: 'Post verified roles, review applications, compare candidates transparently, check resume-assessment signals, and view hiring analytics.', to: '/register?role=recruiter', cta: 'Join as Recruiter' },
              { title: 'Admin Console', desc: 'Monitor provider integrations, manage users, review reported or expired listings, and add admin-verified manual jobs.', to: '/login', cta: 'Admin Sign In' },
            ].map((r) => (
              <div key={r.title} className="card flex flex-col justify-between p-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{r.title}</h3>
                  <p className="mt-2 text-sm text-slate-600">{r.desc}</p>
                </div>
                <Link to={r.to} className="btn-secondary mt-6 w-full">{r.cta}</Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-slate-900 py-10 text-sm text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="font-semibold text-white">SmartRecruit AI — B.Tech Final-Year Major Project</div>
          <div className="flex gap-5">
            <Link to="/about" className="hover:text-white">About</Link>
            <Link to="/jobs" className="hover:text-white">Live Jobs</Link>
            <Link to="/login" className="hover:text-white">Login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

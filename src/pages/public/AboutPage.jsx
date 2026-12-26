import { Link } from 'react-router-dom';
import { ShieldCheck, Database, Cpu, Globe2 } from 'lucide-react';
import { PublicNavbar } from '../../components/Layout';

export function AboutPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <PublicNavbar />
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="card p-8 sm:p-10">
          <span className="badge bg-brand-50 text-brand-700">About the Project</span>
          <h1 className="mt-3 text-3xl font-extrabold text-slate-900">
            AI-Powered Smart Recruitment, Interview &amp; Candidate Assessment Platform
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Designed as a B.Tech final-year major project, SmartRecruit AI unites genuine real-time
            job discovery with transparent, ethical AI assessment tooling for candidates, recruiters,
            and platform administrators.
          </p>

          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            {[
              { icon: Globe2, title: 'Zero Fake Job Listings', body: 'All external listings are fetched strictly from authorized job APIs (Adzuna India, JSearch, Jooble, Remotive, Arbeitnow). Missing API keys clearly show "Not Connected" instead of generating mock vacancies.' },
              { icon: ShieldCheck, title: 'Responsible & Explainable AI', body: 'Incomplete assessments are marked separately and never treated as zero. AI scores and resume consistency signals exist solely to assist human reviewers.' },
              { icon: Cpu, title: 'Isolated Code Execution', body: 'Submitted code is never executed via eval/exec on the main backend server. Code assessments connect exclusively to isolated sandbox APIs (Piston / Judge0).' },
              { icon: Database, title: 'PostgreSQL + FastAPI Core', body: 'Built with SQLAlchemy ORM across 19 normalized tables covering users, jobs, resumes, extracted skills, assessments, interviews, scorecards, roadmaps, and activity logs.' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-xl border border-slate-200 bg-slate-50/60 p-5">
                  <Icon className="mb-3 h-5 w-5 text-brand-600" />
                  <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.body}</p>
                </div>
              );
            })}
          </div>

          <div className="mt-8 flex gap-3">
            <Link to="/jobs" className="btn-primary">Explore Live Jobs</Link>
            <Link to="/register" className="btn-secondary">Create Account</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Briefcase, ClipboardList, FileSearch, Sparkles, TrendingUp, ArrowRight } from 'lucide-react';
import { api } from '../../api/client';
import { DashboardLayout } from '../../components/Layout';

export function CandidateDashboard() {
  const [profile, setProfile] = useState(null);
  const [apps, setApps] = useState([]);
  const [saved, setSaved] = useState([]);
  const [recs, setRecs] = useState([]);
  const [scorecard, setScorecard] = useState(null);

  useEffect(() => {
    Promise.all([
      api.get('/candidates/me').catch(() => ({ data: null })),
      api.get('/candidates/me/applications').catch(() => ({ data: { items: [] } })),
      api.get('/jobs/saved/me').catch(() => ({ data: { items: [] } })),
      api.get('/candidates/me/recommendations?limit=4').catch(() => ({ data: { items: [] } })),
      api.get('/scorecards/me').catch(() => ({ data: { latest: null } })),
    ]).then(([p, a, s, r, sc]) => {
      setProfile(p.data);
      setApps(a.data.items || []);
      setSaved(s.data.items || []);
      setRecs(r.data.items || []);
      setScorecard(sc.data.latest);
    });
  }, []);

  return (
    <DashboardLayout title="Candidate Dashboard" subtitle="Track applications, AI match insights, and recommended live roles">
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Tracked Applications', val: apps.length, icon: ClipboardList, color: 'bg-brand-50 text-brand-600' },
            { label: 'Saved Jobs', val: saved.length, icon: Bookmark, color: 'bg-sky-50 text-sky-600' },
            { label: 'Profile Skills', val: profile?.skills?.length || 0, icon: FileSearch, color: 'bg-indigo-50 text-indigo-600' },
            { label: 'AI Readiness Score', val: scorecard?.overall_pct != null ? `${scorecard.overall_pct}%` : 'Incomplete', icon: TrendingUp, color: 'bg-emerald-50 text-emerald-600' },
          ].map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="card p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{k.label}</span>
                  <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${k.color}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <div className="mt-3 text-2xl font-extrabold text-slate-900">{k.val}</div>
              </div>
            );
          })}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="card p-5 lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Recommended Live Jobs</h2>
              <Link to="/jobs" className="text-xs font-semibold text-brand-600 hover:underline">View all →</Link>
            </div>
            {recs.length === 0 ? (
              <div className="rounded-lg bg-slate-50 p-6 text-center text-sm text-slate-500">
                Add your skills in <Link to="/candidate/profile" className="font-semibold text-brand-600">Profile</Link> and sync <Link to="/jobs" className="font-semibold text-brand-600">Live Jobs</Link> to unlock personalized recommendations.
              </div>
            ) : (
              <div className="space-y-3">
                {recs.map((job) => (
                  <Link key={job.id} to={`/jobs/${job.id}`} className="flex items-center justify-between rounded-lg border border-slate-100 p-3.5 transition hover:border-brand-200 hover:bg-brand-50/30">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-slate-900">{job.title}</div>
                      <div className="text-xs text-slate-500">{job.company} · {job.location} · {job.source_name}</div>
                    </div>
                    <span className="badge bg-emerald-50 text-emerald-700">{job.recommendation_score}% match</span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="card p-5">
            <h2 className="mb-4 text-base font-bold text-slate-900">Quick AI Actions</h2>
            <div className="flex flex-col gap-2.5">
              <Link to="/candidate/resume-analyzer" className="btn-primary justify-between">
                <span className="flex items-center gap-2"><FileSearch className="h-4 w-4" /> Analyze Resume PDF</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/candidate/mock-test" className="btn-secondary justify-between">
                <span className="flex items-center gap-2"><Sparkles className="h-4 w-4" /> Start AI Mock Test</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/candidate/voice-interview" className="btn-secondary justify-between">
                <span className="flex items-center gap-2"><Briefcase className="h-4 w-4" /> Practice Voice Interview</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/candidate/scorecard" className="btn-secondary justify-between">
                <span className="flex items-center gap-2"><TrendingUp className="h-4 w-4" /> View AI Scorecard</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

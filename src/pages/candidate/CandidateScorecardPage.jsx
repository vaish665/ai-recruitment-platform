import { useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck, AlertTriangle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/Layout';

export function CandidateScorecardPage() {
  const { notify } = useAuth();
  const [card, setCard] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => api.get('/scorecards/me').then((r) => setCard(r.data.latest));
  useEffect(() => { load(); }, []);

  const regenerate = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/scorecards/generate', {});
      setCard(data);
      notify('Scorecard recalculated!');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const chartData = card
    ? [
        { name: 'Resume Match', score: card.resume_match_pct },
        { name: 'Mock Test', score: card.mock_test_pct },
        { name: 'Interview', score: card.interview_pct },
        { name: 'Coding', score: card.coding_pct },
      ].filter((d) => d.score != null)
    : [];

  return (
    <DashboardLayout title="Explainable AI Scorecard" subtitle="Incomplete assessments are shown separately — never coerced to zero">
      <div className="space-y-6">
        <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-brand-600">Overall Readiness</div>
            <div className="text-4xl font-extrabold text-slate-900">
              {card?.overall_pct != null ? `${card.overall_pct}%` : 'Incomplete'}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {card?.explanation?.formula || 'Complete assessments to generate an explainable weighted average.'}
            </p>
          </div>
          <button onClick={regenerate} disabled={busy} className="btn-primary">
            <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} /> Refresh Scorecard
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Resume–Job Match', card?.resume_match_pct],
            ['AI Mock Test', card?.mock_test_pct],
            ['Voice Interview', card?.interview_pct],
            ['Coding Assessment', card?.coding_pct],
          ].map(([label, val]) => (
            <div key={label} className="card p-5">
              <div className="text-xs font-semibold uppercase text-slate-500">{label}</div>
              <div className="mt-2 text-2xl font-extrabold text-slate-900">
                {val != null ? `${val}%` : <span className="text-base text-amber-600">Not Completed</span>}
              </div>
            </div>
          ))}
        </div>

        {chartData.length > 0 && (
          <div className="card p-6">
            <h3 className="mb-4 text-sm font-bold text-slate-900">Completed Components</h3>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="name" />
                  <YAxis domain={[0, 100]} />
                  <Tooltip />
                  <Bar dataKey="score" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        <div className="grid gap-5 md:grid-cols-2">
          <div className="card p-5">
            <h3 className="text-sm font-bold text-emerald-700">Strengths</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
              {(card?.strengths || []).map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </div>
          <div className="card p-5">
            <h3 className="text-sm font-bold text-amber-700">Areas for Improvement</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
              {(card?.improvements || []).map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </div>
        </div>

        {card?.integrity_flags?.length > 0 && (
          <div className="card border-amber-200 bg-amber-50/50 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-800">
              <AlertTriangle className="h-4 w-4" /> Verification Notes (For Human Review Only)
            </div>
            <ul className="mt-2 space-y-1 text-xs text-amber-900">
              {card.integrity_flags.map((f, i) => <li key={i}><strong>{f.category}:</strong> {f.message}</li>)}
            </ul>
          </div>
        )}

        <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          <span>{card?.human_review_note}</span>
        </div>
      </div>
    </DashboardLayout>
  );
}

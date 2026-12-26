import { useEffect, useState } from 'react';
import { CheckSquare, Map, Sparkles, Square } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/Layout';

export function LearningRoadmapPage() {
  const { notify } = useAuth();
  const [role, setRole] = useState('Full-Stack Software Engineer');
  const [roadmap, setRoadmap] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/roadmaps/me').then(({ data }) => setRoadmap(data.roadmap));
  }, []);

  const generate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post('/roadmaps/generate', { target_role: role });
      setRoadmap(data.roadmap);
      notify('Personalized learning roadmap created!');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (idx, next) => {
    const { data } = await api.patch('/roadmaps/me/milestone', { milestone_index: idx, completed: next });
    setRoadmap(data.roadmap);
  };

  return (
    <DashboardLayout title="Learning Roadmap" subtitle="Personalized skill-gap plan tailored to your target role">
      <div className="space-y-6">
        <form onSubmit={generate} className="card flex flex-wrap items-end gap-3 p-5">
          <div className="min-w-[240px] flex-1">
            <label className="label-text">Target Role</label>
            <input className="input-field" value={role} onChange={(e) => setRole(e.target.value)} placeholder="AI/ML Engineer, Full-Stack Developer..." />
          </div>
          <button type="submit" disabled={busy} className="btn-primary">
            <Sparkles className="h-4 w-4" /> {busy ? 'Building...' : 'Generate Roadmap'}
          </button>
        </form>

        {!roadmap ? (
          <div className="card p-10 text-center text-sm text-slate-500">
            <Map className="mx-auto mb-2 h-9 w-9 text-slate-300" />
            Generate a personalized weekly roadmap based on your current profile skills.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-slate-900">{roadmap.target_role}</div>
                  <div className="text-xs text-slate-500">Skill gaps identified: {(roadmap.skill_gaps || []).join(', ')}</div>
                </div>
                <span className="badge bg-brand-50 px-3 py-1 text-sm text-brand-700">{roadmap.progress_pct}% Complete</span>
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${roadmap.progress_pct}%` }} />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {(roadmap.milestones || []).map((m, idx) => (
                <div key={idx} className={`card p-5 transition ${m.completed ? 'border-emerald-200 bg-emerald-50/40' : ''}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="badge bg-slate-100 text-slate-600">Week {m.week}</span>
                      <h3 className="mt-2 text-base font-bold text-slate-900">{m.topic}</h3>
                    </div>
                    <button onClick={() => toggle(idx, !m.completed)} className="text-brand-600">
                      {m.completed ? <CheckSquare className="h-5 w-5 text-emerald-600" /> : <Square className="h-5 w-5" />}
                    </button>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">{m.goal}</p>
                  <p className="mt-1 text-xs text-slate-500">{m.action}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

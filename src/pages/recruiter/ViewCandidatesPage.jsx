import { useEffect, useState } from 'react';
import { AlertTriangle, Calendar } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/Layout';

export function ViewCandidatesPage() {
  const { notify } = useAuth();
  const [items, setItems] = useState([]);
  const [schedTarget, setSchedTarget] = useState(null);
  const [dt, setDt] = useState('2026-12-30T11:00');
  const [link, setLink] = useState('');

  const load = () => api.get('/recruiters/candidates').then((r) => setItems(r.data.items || []));
  useEffect(() => { load(); }, []);

  const updateStatus = async (appId, status) => {
    await api.patch(`/recruiters/applications/${appId}/status`, { status });
    setItems((prev) => prev.map((x) => (x.application_id === appId ? { ...x, status } : x)));
    notify(`Status updated to ${status}`);
  };

  const schedule = async (e) => {
    e.preventDefault();
    try {
      await api.post('/recruiters/interviews/schedule', {
        application_id: schedTarget.application_id,
        scheduled_at: new Date(dt).toISOString(),
        meeting_link: link,
        round_type: 'Technical Interview',
      });
      notify('Interview scheduled!');
      setSchedTarget(null);
      load();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <DashboardLayout title="View Candidates" subtitle="Applicants across your posted roles with human-in-the-loop review notes">
      <div className="space-y-4">
        <div className="card overflow-hidden">
          {items.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No applications received yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Candidate</th>
                    <th className="px-4 py-3">Job</th>
                    <th className="px-4 py-3">Match</th>
                    <th className="px-4 py-3">Mock / Int / Code</th>
                    <th className="px-4 py-3">Stage</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((c) => (
                    <tr key={c.application_id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{c.full_name}</div>
                        <div className="text-xs text-slate-500">{c.email}</div>
                        {c.integrity_flags?.length > 0 && (
                          <div className="mt-1 flex items-center gap-1 text-[11px] text-amber-700">
                            <AlertTriangle className="h-3 w-3" /> Verification note for human review
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{c.job_title}</td>
                      <td className="px-4 py-3">{c.match_score != null ? `${c.match_score}%` : '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {c.mock_test_pct != null ? `${c.mock_test_pct}%` : 'N/A'} /{' '}
                        {c.interview_pct != null ? `${c.interview_pct}%` : 'N/A'} /{' '}
                        {c.coding_pct != null ? `${c.coding_pct}%` : 'N/A'}
                      </td>
                      <td className="px-4 py-3">
                        <select className="input-field py-1 text-xs" value={c.status} onChange={(e) => updateStatus(c.application_id, e.target.value)}>
                          {['applied', 'screening', 'shortlisted', 'interview', 'offer', 'hired', 'rejected'].map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <button onClick={() => setSchedTarget(c)} className="btn-secondary px-2.5 py-1 text-xs">
                          <Calendar className="h-3.5 w-3.5" /> Schedule
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {schedTarget && (
          <form onSubmit={schedule} className="card max-w-md space-y-3 p-5">
            <h3 className="text-sm font-bold text-slate-900">Schedule Interview — {schedTarget.full_name}</h3>
            <div><label className="label-text">Date &amp; Time</label><input type="datetime-local" required className="input-field" value={dt} onChange={(e) => setDt(e.target.value)} /></div>
            <div><label className="label-text">Meeting Link (optional)</label><input type="url" className="input-field" placeholder="https://meet.google.com/..." value={link} onChange={(e) => setLink(e.target.value)} /></div>
            <div className="flex gap-2">
              <button type="submit" className="btn-primary">Save</button>
              <button type="button" onClick={() => setSchedTarget(null)} className="btn-secondary">Cancel</button>
            </div>
          </form>
        )}
      </div>
    </DashboardLayout>
  );
}

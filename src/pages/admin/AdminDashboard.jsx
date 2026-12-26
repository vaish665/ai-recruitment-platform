import { useEffect, useState } from 'react';
import { RefreshCw, PlusCircle, ShieldCheck } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/Layout';

export function AdminDashboard() {
  const { notify } = useAuth();
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [providers, setProviders] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [activity, setActivity] = useState([]);
  const [manual, setManual] = useState({ title: '', company: '', location: 'India', apply_url: 'https://', description: '' });

  const loadAll = async () => {
    const [o, u, p, j, a] = await Promise.all([
      api.get('/admin/overview'),
      api.get('/admin/users'),
      api.get('/jobs/providers'),
      api.get('/admin/jobs'),
      api.get('/admin/activity'),
    ]);
    setOverview(o.data);
    setUsers(u.data.items || []);
    setProviders(p.data.providers || []);
    setJobs(j.data.items || []);
    setActivity(a.data.items || []);
  };

  useEffect(() => { loadAll(); }, []);

  const toggleUser = async (u) => {
    await api.patch(`/admin/users/${u.id}`, { is_active: !u.is_active });
    notify(`Updated ${u.email}`);
    loadAll();
  };

  const toggleProvider = async (p) => {
    await api.patch(`/admin/providers/${p.slug}`, { is_enabled: !p.is_enabled });
    notify(`Provider ${p.name} updated`);
    loadAll();
  };

  const addManualJob = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/jobs/manual', manual);
      setManual({ title: '', company: '', location: 'India', apply_url: 'https://', description: '' });
      notify('Verified manual job added!');
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const syncNow = async () => {
    const { data } = await api.post('/jobs/refresh', { query: 'software developer', location: 'India' });
    notify(`Synced: ${data.total_inserted} inserted, ${data.total_updated} updated.`);
    loadAll();
  };

  return (
    <DashboardLayout title="Admin Dashboard" subtitle="Users, verified job listings, provider integrations & system activity">
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Candidates', overview?.total_candidates ?? 0],
            ['Recruiters', overview?.total_recruiters ?? 0],
            ['Active Jobs', `${overview?.active_jobs ?? 0} (${overview?.external_jobs ?? 0} live)`],
            ['Applications', overview?.total_applications ?? 0],
          ].map(([k, v]) => (
            <div key={k} className="card p-5">
              <div className="text-xs font-semibold uppercase text-slate-500">{k}</div>
              <div className="mt-2 text-2xl font-extrabold text-slate-900">{v}</div>
            </div>
          ))}
        </div>

        {/* Job Providers */}
        <div className="card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Job-Provider Integrations</h2>
            <button onClick={syncNow} className="btn-primary px-3 py-1.5 text-xs"><RefreshCw className="h-3.5 w-3.5" /> Sync All</button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {providers.map((p) => (
              <div key={p.slug} className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5 text-sm">
                <div>
                  <div className="font-bold text-slate-900">{p.name}</div>
                  <div className="text-xs text-slate-500">
                    {p.is_configured ? `Configured · Status: ${p.last_sync_status} · ${p.active_jobs_count} jobs` : 'API key missing in backend/.env'}
                  </div>
                </div>
                {p.provider_type === 'external_api' && (
                  <button onClick={() => toggleProvider(p)} className={p.is_enabled ? 'btn-secondary px-2.5 py-1 text-xs' : 'btn-primary px-2.5 py-1 text-xs'}>
                    {p.is_enabled ? 'Disable' : 'Enable'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Add Manual Verified Job */}
        <form onSubmit={addManualJob} className="card space-y-3 p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-brand-600" /> Add Admin-Verified Manual Job
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input required className="input-field" placeholder="Job title" value={manual.title} onChange={(e) => setManual({ ...manual, title: e.target.value })} />
            <input required className="input-field" placeholder="Company" value={manual.company} onChange={(e) => setManual({ ...manual, company: e.target.value })} />
            <input required className="input-field" placeholder="Location" value={manual.location} onChange={(e) => setManual({ ...manual, location: e.target.value })} />
            <input required type="url" className="input-field" placeholder="Official Apply URL" value={manual.apply_url} onChange={(e) => setManual({ ...manual, apply_url: e.target.value })} />
          </div>
          <textarea required minLength={10} rows={2} className="input-field" placeholder="Verified job description..." value={manual.description} onChange={(e) => setManual({ ...manual, description: e.target.value })} />
          <button type="submit" className="btn-primary px-4 py-2 text-xs"><PlusCircle className="h-3.5 w-3.5" /> Add Verified Job</button>
        </form>

        {/* Users Table */}
        <div className="card overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3 text-sm font-bold text-slate-900">Users ({users.length})</div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr><th className="px-4 py-2.5">Name</th><th className="px-4 py-2.5">Email</th><th className="px-4 py-2.5">Role</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-2.5 font-semibold">{u.full_name}</td>
                    <td className="px-4 py-2.5 text-slate-600">{u.email}</td>
                    <td className="px-4 py-2.5 capitalize">{u.role}</td>
                    <td className="px-4 py-2.5"><span className={`badge ${u.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{u.is_active ? 'Active' : 'Disabled'}</span></td>
                    <td className="px-4 py-2.5"><button onClick={() => toggleUser(u)} className="btn-secondary px-2.5 py-1 text-xs">{u.is_active ? 'Disable' : 'Enable'}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Jobs + Activity */}
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="card p-5">
            <h3 className="mb-3 text-sm font-bold text-slate-900">Recent Listings ({jobs.length})</h3>
            <div className="max-h-64 space-y-2 overflow-y-auto text-xs">
              {jobs.slice(0, 20).map((j) => (
                <div key={j.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                  <div>
                    <span className="font-semibold text-slate-900">{j.title}</span> — {j.company}
                    <div className="text-[11px] text-slate-500">{j.is_external ? 'Live External' : 'Verified Manual'} · {j.status}</div>
                  </div>
                  {j.status === 'reported' && (
                    <button onClick={async () => { await api.patch(`/admin/jobs/${j.id}`, { status: 'expired' }); loadAll(); }} className="btn-danger px-2 py-1 text-[11px]">
                      Mark Expired
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="card p-5">
            <h3 className="mb-3 text-sm font-bold text-slate-900">System Activity</h3>
            <div className="max-h-64 space-y-2 overflow-y-auto text-xs text-slate-600">
              {activity.map((a) => (
                <div key={a.id} className="rounded-lg bg-slate-50 px-3 py-2">
                  <strong className="text-slate-800">{a.action}</strong> ({a.entity_type}) ·{' '}
                  {a.created_at ? new Date(a.created_at).toLocaleString() : ''}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

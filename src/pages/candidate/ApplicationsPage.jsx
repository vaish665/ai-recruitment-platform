import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, ExternalLink } from 'lucide-react';
import { api } from '../../api/client';
import { DashboardLayout } from '../../components/Layout';

export function ApplicationsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/candidates/me/applications')
      .then((r) => setItems(r.data.items || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout title="Application Tracking" subtitle="Track statuses across external and recruiter-posted roles">
      <div className="card overflow-hidden">
        {loading ? (
          <div className="h-40 animate-pulse bg-slate-100" />
        ) : items.length === 0 ? (
          <div className="p-10 text-center">
            <ClipboardList className="mx-auto h-9 w-9 text-slate-300" />
            <h3 className="mt-3 text-base font-bold text-slate-800">No applications tracked yet</h3>
            <Link to="/jobs" className="btn-primary mt-4">Find Live Jobs</Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Match</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Applied</th>
                  <th className="px-4 py-3">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      <Link to={`/jobs/${a.job_id}`} className="hover:text-brand-600">{a.job_title}</Link>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{a.company}</td>
                    <td className="px-4 py-3">{a.match_score != null ? `${a.match_score}%` : '—'}</td>
                    <td className="px-4 py-3"><span className="badge bg-brand-50 capitalize text-brand-700">{a.status}</span></td>
                    <td className="px-4 py-3 text-xs text-slate-500">{a.applied_at ? new Date(a.applied_at).toLocaleDateString() : '—'}</td>
                    <td className="px-4 py-3">
                      {a.apply_url && (
                        <a href={a.apply_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline">
                          Open <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

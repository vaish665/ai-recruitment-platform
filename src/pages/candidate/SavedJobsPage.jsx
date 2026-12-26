import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, ExternalLink, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/Layout';

export function SavedJobsPage() {
  const { notify } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api.get('/jobs/saved/me')
      .then((r) => setItems(r.data.items || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const remove = async (id) => {
    await api.delete(`/jobs/${id}/save`);
    setItems((prev) => prev.filter((x) => x.id !== id));
    notify('Removed from saved jobs.', 'info');
  };

  return (
    <DashboardLayout title="Saved Jobs" subtitle="Your bookmarked live opportunities">
      {loading ? (
        <div className="card h-40 animate-pulse bg-slate-100" />
      ) : items.length === 0 ? (
        <div className="card p-10 text-center">
          <Bookmark className="mx-auto h-9 w-9 text-slate-300" />
          <h3 className="mt-3 text-base font-bold text-slate-800">No saved jobs yet</h3>
          <p className="mt-1 text-sm text-slate-500">Bookmark listings from the Live Jobs page to compare and apply later.</p>
          <Link to="/jobs" className="btn-primary mt-4">Browse Live Jobs</Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((job) => (
            <div key={job.id} className="card flex flex-col justify-between p-5">
              <div>
                <Link to={`/jobs/${job.id}`} className="text-base font-bold text-slate-900 hover:text-brand-600">{job.title}</Link>
                <div className="text-sm text-slate-600">{job.company} · {job.location}</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <span className="badge bg-brand-50 text-brand-700">{job.source_name}</span>
                  <span className="badge bg-slate-100 capitalize text-slate-700">{job.work_mode}</span>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <button onClick={() => remove(job.id)} className="btn-danger px-3 py-1.5 text-xs"><Trash2 className="h-3.5 w-3.5" /> Remove</button>
                <a href={job.apply_url} target="_blank" rel="noopener noreferrer" className="btn-primary px-3 py-1.5 text-xs">
                  Apply Now <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}

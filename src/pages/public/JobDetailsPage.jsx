import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, CheckCircle2, Clock, ExternalLink, Flag, MapPin, ShieldCheck } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout, PublicNavbar } from '../../components/Layout';

export function JobDetailsPage() {
  const { id } = useParams();
  const { user, notify } = useAuth();
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .get(`/jobs/${id}`)
      .then((r) => setJob(r.data))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleTrackApply = async () => {
    if (!user || user.role !== 'candidate') {
      notify('Sign in as a candidate to track this application.', 'info');
      return;
    }
    setApplying(true);
    try {
      await api.post('/candidates/me/applications', { job_id: job.id });
      notify('Application tracked in your dashboard!');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setApplying(false);
    }
  };

  const handleSave = async () => {
    if (!user || user.role !== 'candidate') return notify('Sign in as candidate to save.', 'info');
    if (job.is_saved) await api.delete(`/jobs/${job.id}/save`);
    else await api.post(`/jobs/${job.id}/save`);
    setJob({ ...job, is_saved: !job.is_saved });
    notify(job.is_saved ? 'Removed from saved jobs.' : 'Job saved!');
  };

  const handleReport = async () => {
    await api.post(`/jobs/${job.id}/report`, { reason: 'Candidate reported expired or unavailable link' });
    notify('Job flagged for admin verification.', 'info');
  };

  const body = loading ? (
    <div className="card h-64 animate-pulse bg-slate-100" />
  ) : error || !job ? (
    <div className="card p-8 text-center">
      <p className="text-rose-600">{error || 'Job not found.'}</p>
      <Link to="/jobs" className="btn-secondary mt-4">Back to Jobs</Link>
    </div>
  ) : (
    <div className="space-y-5">
      <Link to="/jobs" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> Back to Live Jobs
      </Link>

      <div className="card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`badge ${job.is_external ? 'bg-sky-50 text-sky-700' : 'bg-indigo-50 text-indigo-700'}`}>
                <ShieldCheck className="h-3.5 w-3.5" />
                {job.is_external ? `External Source: ${job.source_name}` : 'Verified Manual Listing'}
              </span>
              <span className="badge bg-emerald-50 text-emerald-700 capitalize">{job.status}</span>
            </div>
            <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">{job.title}</h1>
            <p className="mt-1 text-base font-semibold text-slate-700">{job.company}</p>
            <div className="mt-3 flex flex-wrap gap-3 text-sm text-slate-500">
              <span className="flex items-center gap-1"><MapPin className="h-4 w-4" /> {job.location}</span>
              <span className="badge bg-slate-100 capitalize text-slate-700">{job.work_mode}</span>
              <span className="badge bg-brand-50 text-brand-700">{job.job_type}</span>
              <span className="badge bg-slate-100 text-slate-700">{job.experience_level}</span>
              {job.salary_display && <span className="badge bg-emerald-50 text-emerald-700">{job.salary_display}</span>}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <a href={job.apply_url} target="_blank" rel="noopener noreferrer" className="btn-primary">
              Apply Now <ExternalLink className="h-4 w-4" />
            </a>
            <button onClick={handleTrackApply} disabled={applying} className="btn-secondary">
              <CheckCircle2 className="h-4 w-4" /> Track Application
            </button>
            <button onClick={handleSave} className="btn-secondary">
              <Bookmark className="h-4 w-4" fill={job.is_saved ? 'currentColor' : 'none'} />
              {job.is_saved ? 'Saved' : 'Save'}
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-4 border-y border-slate-100 py-3 text-xs text-slate-500">
          {job.posted_at && <span>Posted: {new Date(job.posted_at).toLocaleString()}</span>}
          {job.last_fetched_at && (
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> Last verified / fetched: {new Date(job.last_fetched_at).toLocaleString()}
            </span>
          )}
          <button onClick={handleReport} className="ml-auto flex items-center gap-1 text-rose-600 hover:underline">
            <Flag className="h-3.5 w-3.5" /> Report expired link
          </button>
        </div>

        {job.required_skills?.length > 0 && (
          <div className="mt-6">
            <h3 className="text-sm font-bold text-slate-900">Required Skills</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {job.required_skills.map((s) => (
                <span key={s} className="badge bg-brand-50 px-3 py-1 text-brand-700">{s}</span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6">
          <h3 className="text-sm font-bold text-slate-900">Job Description</h3>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">{job.description}</p>
        </div>
      </div>
    </div>
  );

  if (user) {
    return (
      <DashboardLayout title="Job Details" subtitle="Verified source metadata and direct official link">
        {body}
      </DashboardLayout>
    );
  }
  return (
    <div className="min-h-screen bg-slate-50">
      <PublicNavbar />
      <div className="mx-auto max-w-5xl px-4 py-8">{body}</div>
    </div>
  );
}

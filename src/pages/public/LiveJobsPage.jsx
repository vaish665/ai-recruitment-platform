import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Briefcase,
  Clock,
  ExternalLink,
  Globe2,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout, PublicNavbar } from '../../components/Layout';

export function LiveJobsPage() {
  const { user, notify } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [providers, setProviders] = useState([]);
  const [lastSync, setLastSync] = useState(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [q, setQ] = useState('');
  const [location, setLocation] = useState('');
  const [workMode, setWorkMode] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('');
  const [jobType, setJobType] = useState('');
  const [sourceType, setSourceType] = useState('');

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [jobsRes, provRes] = await Promise.all([
        api.get('/jobs', {
          params: {
            q,
            location,
            work_mode: workMode,
            experience_level: experienceLevel,
            job_type: jobType,
            source_type: sourceType,
            page_size: 40,
          },
        }),
        api.get('/jobs/providers'),
      ]);
      setJobs(jobsRes.data.items || []);
      setTotal(jobsRes.data.total || 0);
      setLastSync(jobsRes.data.last_external_sync_at);
      setProviders(provRes.data.providers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [q, location, workMode, experienceLevel, jobType, sourceType]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const handleRefreshProviders = async () => {
    setRefreshing(true);
    try {
      const { data } = await api.post('/jobs/refresh', {
        query: q || 'software developer',
        location: location || 'India',
        limit_per_provider: 25,
      });
      notify(`Sync complete: ${data.total_inserted} new, ${data.total_updated} updated.`, 'success');
      await fetchJobs();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setRefreshing(false);
    }
  };

  const toggleSave = async (job) => {
    if (!user || user.role !== 'candidate') {
      notify('Sign in as a candidate to save jobs.', 'info');
      return;
    }
    try {
      if (job.is_saved) {
        await api.delete(`/jobs/${job.id}/save`);
      } else {
        await api.post(`/jobs/${job.id}/save`);
      }
      setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, is_saved: !j.is_saved } : j)));
      notify(job.is_saved ? 'Removed from saved jobs.' : 'Job saved!');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const content = (
    <div className="space-y-5">
      {/* Header + Provider Status Strip */}
      <div className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Globe2 className="h-5 w-5 text-brand-600" />
              <h2 className="text-lg font-extrabold text-slate-900">Real-Time Job Vacancies</h2>
              <span className="badge bg-slate-100 text-slate-700">{total} active</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Genuine listings from authorized external job APIs &amp; verified manual postings. No synthetic vacancies.
              {lastSync && ` · Last external sync: ${new Date(lastSync).toLocaleString()}`}
            </p>
          </div>
          <button onClick={handleRefreshProviders} disabled={refreshing} className="btn-primary">
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing Providers...' : 'Refresh Live Jobs'}
          </button>
        </div>

        {/* Provider Chips */}
        {providers.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
            {providers.map((p) => {
              const color =
                p.last_sync_status === 'ok'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : p.last_sync_status === 'not_configured'
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : p.last_sync_status === 'error'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200';
              return (
                <span key={p.slug} className={`badge border ${color}`} title={p.last_error || p.docs_url}>
                  {p.name}:{' '}
                  {p.last_sync_status === 'not_configured'
                    ? 'Not Connected (API key missing)'
                    : `${p.last_sync_status} (${p.active_jobs_count})`}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="grid gap-3 md:grid-cols-6">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input className="input-field pl-9" placeholder="Title, company, skill..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <input className="input-field" placeholder="Location (India, Bengaluru...)" value={location} onChange={(e) => setLocation(e.target.value)} />
          <select className="input-field" value={experienceLevel} onChange={(e) => setExperienceLevel(e.target.value)}>
            <option value="">All Experience</option>
            <option value="Fresher">Fresher</option>
            <option value="Internship">Internship</option>
            <option value="Mid">Mid</option>
            <option value="Senior">Senior</option>
            <option value="Experienced">Experienced</option>
          </select>
          <select className="input-field" value={workMode} onChange={(e) => setWorkMode(e.target.value)}>
            <option value="">All Modes</option>
            <option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
            <option value="onsite">On-site</option>
          </select>
          <select className="input-field" value={sourceType} onChange={(e) => setSourceType(e.target.value)}>
            <option value="">All Sources</option>
            <option value="external">Live External Only</option>
            <option value="manual">Verified Manual Only</option>
          </select>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {['', 'Full-time', 'Internship', 'Contract'].map((jt) => (
            <button
              key={jt || 'all'}
              onClick={() => setJobType(jt)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                jobType === jt ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {jt || 'All Job Types'}
            </button>
          ))}
        </div>
      </div>

      {/* States */}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <div className="font-semibold">Unable to load jobs</div>
            <div>{error}</div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card h-44 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="card p-12 text-center">
          <Briefcase className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-bold text-slate-800">No verified live vacancies in the database yet</h3>
          <p className="mx-auto mt-1 max-w-lg text-sm text-slate-500">
            Click <strong>Refresh Live Jobs</strong> to pull current listings from configured external providers
            (Remotive &amp; Arbeitnow work with no API key; add Adzuna India, JSearch, or Jooble keys in{' '}
            <code>backend/.env</code> for India-focused feeds), or add a verified manual posting via the Admin/Recruiter portal.
          </p>
          <button onClick={handleRefreshProviders} className="btn-primary mt-5">
            <RefreshCw className="h-4 w-4" /> Fetch Real-Time Jobs Now
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {jobs.map((job) => (
            <div key={job.id} className="card flex flex-col justify-between p-5 transition hover:border-brand-200 hover:shadow-md">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link to={`/jobs/${job.id}`} className="text-base font-bold text-slate-900 hover:text-brand-600">
                      {job.title}
                    </Link>
                    <div className="mt-0.5 text-sm font-medium text-slate-600">{job.company}</div>
                  </div>
                  <button
                    onClick={() => toggleSave(job)}
                    className={`rounded-lg border p-2 transition ${
                      job.is_saved
                        ? 'border-brand-200 bg-brand-50 text-brand-600'
                        : 'border-slate-200 text-slate-400 hover:text-brand-600'
                    }`}
                    title={job.is_saved ? 'Remove bookmark' : 'Save job'}
                  >
                    <Bookmark className="h-4 w-4" fill={job.is_saved ? 'currentColor' : 'none'} />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
                  <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {job.location}</span>
                  <span className="badge bg-slate-100 capitalize text-slate-700">{job.work_mode}</span>
                  <span className="badge bg-brand-50 text-brand-700">{job.experience_level}</span>
                  {job.salary_display && <span className="badge bg-emerald-50 text-emerald-700">{job.salary_display}</span>}
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(job.required_skills || []).slice(0, 5).map((s) => (
                    <span key={s} className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                  <span className={`badge ${job.is_external ? 'bg-sky-50 text-sky-700' : 'bg-indigo-50 text-indigo-700'}`}>
                    <ShieldCheck className="h-3 w-3" />
                    {job.is_external ? `Live: ${job.source_name}` : 'Verified Manual'}
                  </span>
                  {job.last_fetched_at && (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {new Date(job.last_fetched_at).toLocaleDateString()}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Link to={`/jobs/${job.id}`} className="btn-secondary px-3 py-1.5 text-xs">Details</Link>
                  <a href={job.apply_url} target="_blank" rel="noopener noreferrer" className="btn-primary px-3 py-1.5 text-xs">
                    Apply Now <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  if (user) {
    return (
      <DashboardLayout title="Live Jobs Portal" subtitle="Real-time verified vacancies from authorized sources">
        {content}
      </DashboardLayout>
    );
  }
  return (
    <div className="min-h-screen bg-slate-50">
      <PublicNavbar />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{content}</div>
    </div>
  );
}

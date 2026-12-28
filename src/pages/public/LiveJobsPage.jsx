import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bookmark,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe2,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout, PublicNavbar } from '../../components/Layout';

function formatDescriptionPreview(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isSafeHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
}

export function LiveJobsPage() {
  const { user, notify } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [providers, setProviders] = useState([]);
  const [lastSync, setLastSync] = useState(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [providersError, setProvidersError] = useState('');

  // Raw input values (instant typing) + debounced query values (API requests)
  const [qInput, setQInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [q, setQ] = useState('');
  const [location, setLocation] = useState('');
  const [workMode, setWorkMode] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('');
  const [jobType, setJobType] = useState('');
  const [sourceType, setSourceType] = useState('');

  const jobsReqIdRef = useRef(0);
  const abortRef = useRef(null);

  // Debounce search & location inputs so rapid typing never floods the API
  useEffect(() => {
    if (qInput === q) return;
    const timer = setTimeout(() => {
      setQ(qInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [qInput, q]);

  useEffect(() => {
    if (locationInput === location) return;
    const timer = setTimeout(() => {
      setLocation(locationInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [locationInput, location]);

  const fetchProviders = useCallback(async () => {
    setProvidersError('');
    try {
      const provRes = await api.get('/jobs/providers');
      const list = Array.isArray(provRes?.data?.providers) ? provRes.data.providers : [];
      setProviders(list);
    } catch (err) {
      setProvidersError(err.message || 'Unable to load provider status.');
    }
  }, []);

  const fetchJobs = useCallback(async (attempt = 0) => {
    const reqId = attempt === 0 ? ++jobsReqIdRef.current : jobsReqIdRef.current;
    if (attempt === 0 && abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError('');
    try {
      const jobsRes = await api.get('/jobs', {
        signal: controller.signal,
        params: {
          q: q.trim(),
          location: location.trim(),
          work_mode: workMode,
          experience_level: experienceLevel,
          job_type: jobType,
          source_type: sourceType,
          page,
          page_size: pageSize,
        },
      });
      if (reqId !== jobsReqIdRef.current) return;

      const payload = jobsRes?.data || {};
      const items = Array.isArray(payload.items) ? payload.items : [];
      const totalCount = typeof payload.total === 'number' ? payload.total : items.length;
      const computedPages =
        typeof payload.total_pages === 'number' && payload.total_pages >= 1
          ? payload.total_pages
          : Math.max(1, Math.ceil(totalCount / pageSize));

      setJobs(items);
      setTotal(totalCount);
      setTotalPages(computedPages);
      setLastSync(payload.last_external_sync_at || null);
      setLoading(false);
    } catch (err) {
      if (
        err?.name === 'CanceledError' ||
        err?.code === 'ERR_CANCELED' ||
        err?.message === 'canceled' ||
        controller.signal.aborted
      ) {
        return;
      }
      if (reqId !== jobsReqIdRef.current) return;

      // Retry once automatically on transient network/cold-start failure
      if (attempt < 1) {
        await new Promise((r) => setTimeout(r, 800));
        if (reqId === jobsReqIdRef.current && !controller.signal.aborted) {
          return fetchJobs(attempt + 1);
        }
        return;
      }

      setError(err.message || 'Unable to load job vacancies.');
      setLoading(false);
    }
  }, [q, location, workMode, experienceLevel, jobType, sourceType, page, pageSize]);

  useEffect(() => {
    fetchProviders();
  }, [fetchProviders]);

  useEffect(() => {
    fetchJobs();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchJobs]);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    setQ(qInput);
    setLocation(locationInput);
    setPage(1);
  };

  const clearFilters = () => {
    setQInput('');
    setLocationInput('');
    setQ('');
    setLocation('');
    setWorkMode('');
    setExperienceLevel('');
    setJobType('');
    setSourceType('');
    setPage(1);
  };

  const handleRefreshProviders = async () => {
    setRefreshing(true);
    try {
      const { data } = await api.post('/jobs/refresh', {
        query: q.trim() || 'software developer',
        location: location.trim() || 'India',
        limit_per_provider: 25,
      });
      notify(`Sync complete: ${data.total_inserted} new, ${data.total_updated} updated.`, 'success');
      await fetchProviders();
      if (page !== 1) {
        setPage(1);
      } else {
        await fetchJobs();
      }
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

  const hasActiveFilters = Boolean(
    q.trim() || location.trim() || workMode || experienceLevel || jobType || sourceType
  );
  const providersActiveTotal = providers.reduce(
    (sum, p) => sum + (Number(p.active_jobs_count) || 0),
    0
  );
  const startIndex = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(page * pageSize, total);

  const content = (
    <div className="space-y-5">
      {/* Header + Provider Status Strip */}
      <div className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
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
        {providersError && (
          <div className="mt-3 text-xs text-amber-700">
            Provider status unavailable: {providersError}
          </div>
        )}
      </div>

      {/* Filters */}
      <form onSubmit={handleFilterSubmit} className="card p-4">
        <div className="grid gap-3 md:grid-cols-6">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              className="input-field pl-9"
              placeholder="Title, company, skill..."
              value={qInput}
              onChange={(e) => setQInput(e.target.value)}
              aria-label="Search jobs by title, company, or skill"
            />
          </div>
          <input
            className="input-field"
            placeholder="Location (India, Berlin, Remote...)"
            value={locationInput}
            onChange={(e) => setLocationInput(e.target.value)}
            aria-label="Filter jobs by location"
          />
          <select
            className="input-field"
            value={experienceLevel}
            onChange={(e) => {
              setExperienceLevel(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by experience level"
          >
            <option value="">All Experience</option>
            <option value="Fresher">Fresher</option>
            <option value="Internship">Internship</option>
            <option value="Mid">Mid</option>
            <option value="Senior">Senior</option>
            <option value="Experienced">Experienced</option>
          </select>
          <select
            className="input-field"
            value={workMode}
            onChange={(e) => {
              setWorkMode(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by work mode"
          >
            <option value="">All Modes</option>
            <option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
            <option value="onsite">On-site</option>
          </select>
          <select
            className="input-field"
            value={sourceType}
            onChange={(e) => {
              setSourceType(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by job source"
          >
            <option value="">All Sources</option>
            <option value="external">Live External Only</option>
            <option value="manual">Verified Manual Only</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {['', 'Full-time', 'Part-time', 'Internship', 'Contract'].map((jt) => (
              <button
                type="button"
                key={jt || 'all'}
                onClick={() => {
                  setJobType(jt);
                  setPage(1);
                }}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  jobType === jt ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {jt || 'All Job Types'}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Jobs per page"
            >
              <option value={20}>20 / page</option>
              <option value={40}>40 / page</option>
              <option value={100}>All (up to 100)</option>
            </select>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                <X className="h-3.5 w-3.5" /> Clear Filters
              </button>
            )}
            <button type="submit" className="btn-secondary px-3 py-1 text-xs">
              <Search className="h-3.5 w-3.5" /> Search
            </button>
          </div>
        </div>
      </form>

      {/* Result Count Summary */}
      {!loading && !error && total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
          <span>
            Showing <strong className="text-slate-800">{startIndex}–{endIndex}</strong> of{' '}
            <strong className="text-slate-800">{total}</strong> active{' '}
            {total === 1 ? 'vacancy' : 'vacancies'}
            {hasActiveFilters ? ' matching your filters' : ''}
          </span>
          {totalPages > 1 && (
            <span>
              Page <strong className="text-slate-800">{page}</strong> of{' '}
              <strong className="text-slate-800">{totalPages}</strong>
            </span>
          )}
        </div>
      )}

      {/* States */}
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <div className="font-semibold">Unable to load jobs</div>
              <div>{error}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              fetchJobs();
              fetchProviders();
            }}
            className="btn-secondary border-rose-200 bg-white text-xs text-rose-700 hover:bg-rose-100"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card h-52 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : error ? null : jobs.length === 0 && (hasActiveFilters || providersActiveTotal > 0) ? (
        <div className="card p-12 text-center">
          <Search className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-bold text-slate-800">No job vacancies match your current filters</h3>
          <p className="mx-auto mt-1 max-w-lg text-sm text-slate-500">
            There are {providersActiveTotal || total} active live listings available. Try adjusting or clearing your search, location, or job-type filters.
          </p>
          <button type="button" onClick={clearFilters} className="btn-primary mt-5">
            <X className="h-4 w-4" /> Clear Filters
          </button>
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
          <button type="button" onClick={handleRefreshProviders} className="btn-primary mt-5">
            <RefreshCw className="h-4 w-4" /> Fetch Real-Time Jobs Now
          </button>
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {jobs.map((job) => {
              const descPreview = formatDescriptionPreview(job.description);
              const safeApplyUrl = isSafeHttpUrl(job.apply_url) ? job.apply_url : null;
              return (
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
                        type="button"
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
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 shrink-0" /> {job.location || 'Remote'}
                      </span>
                      {job.job_type && (
                        <span className="badge bg-violet-50 text-violet-700">{job.job_type}</span>
                      )}
                      {job.work_mode && job.work_mode !== 'unknown' && (
                        <span className="badge bg-slate-100 capitalize text-slate-700">{job.work_mode}</span>
                      )}
                      {job.experience_level && (
                        <span className="badge bg-brand-50 text-brand-700">{job.experience_level}</span>
                      )}
                      {job.salary_display && (
                        <span className="badge bg-emerald-50 text-emerald-700">{job.salary_display}</span>
                      )}
                    </div>

                    {descPreview && (
                      <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-slate-600">
                        {descPreview}
                      </p>
                    )}

                    {(job.required_skills || []).length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {job.required_skills.slice(0, 5).map((s, idx) => (
                          <span key={`${s}-${idx}`} className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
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
                      {safeApplyUrl && (
                        <a href={safeApplyUrl} target="_blank" rel="noopener noreferrer" className="btn-primary px-3 py-1.5 text-xs">
                          Apply Now <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>
              <span className="text-xs font-medium text-slate-600">
                Page {page} of {totalPages} ({total} total jobs)
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </>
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

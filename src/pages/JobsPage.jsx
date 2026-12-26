import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Search,
  MapPin,
  DollarSign,
  Users,
  PauseCircle,
  PlayCircle,
  Trash2,
  Sparkles,
  Briefcase,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { StageBadge } from '../components/StageBadge';
import { JobModal } from '../components/JobModal';

export function JobsPage() {
  const { jobs, candidates, toggleJobStatus, deleteJob } = useApp();
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);

  const departments = useMemo(
    () => ['All', ...new Set(jobs.map((j) => j.department))],
    [jobs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((job) => {
      if (deptFilter !== 'All' && job.department !== deptFilter) return false;
      if (statusFilter !== 'All' && job.status !== statusFilter) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q) ||
        job.requiredSkills.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [jobs, search, deptFilter, statusFilter]);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Open Positions</h1>
          <p>Create job requisitions, define required skills, and track applicant volume.</p>
        </div>
        <div className="page-header-actions">
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <Plus size={16} /> New Job Posting
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card card-padded">
        <div className="toolbar">
          <div className="toolbar-group">
            <div className="input-with-icon" style={{ minWidth: 240, flex: '1 1 260px' }}>
              <Search size={15} />
              <input
                type="text"
                className="input"
                placeholder="Search title, skill, or location..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="select"
              style={{ width: 170 }}
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
            >
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d === 'All' ? 'All Departments' : d}
                </option>
              ))}
            </select>
            <select
              className="select"
              style={{ width: 140 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="Open">Open</option>
              <option value="Paused">Paused</option>
            </select>
          </div>
          <span className="text-muted" style={{ fontSize: 12.5 }}>
            Showing <strong>{filtered.length}</strong> of {jobs.length} roles
          </span>
        </div>
      </div>

      {/* Jobs Grid */}
      {filtered.length > 0 ? (
        <div className="jobs-grid">
          {filtered.map((job) => {
            const applicantCount = candidates.filter((c) => c.jobId === job.id).length;
            return (
              <div key={job.id} className="card job-card">
                <div className="job-card-head">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <h3 style={{ fontSize: 16.5, fontWeight: 700 }}>{job.title}</h3>
                      <StageBadge status={job.status} />
                    </div>
                    <p className="text-muted" style={{ fontSize: 12.5, marginTop: 3 }}>
                      {job.department} · Posted {job.postedAt}
                    </p>
                  </div>
                </div>

                <p className="text-secondary" style={{ fontSize: 13, lineHeight: 1.55 }}>
                  {job.description}
                </p>

                <div className="job-meta">
                  <span>
                    <MapPin size={14} /> {job.location}
                  </span>
                  <span>
                    <DollarSign size={14} /> {job.salary}
                  </span>
                  <span>
                    <Briefcase size={14} /> {job.minYears}+ yrs exp
                  </span>
                </div>

                <div className="chips-row">
                  {job.requiredSkills.map((skill) => (
                    <span key={skill} className="chip">
                      {skill}
                    </span>
                  ))}
                </div>

                <div className="job-card-footer">
                  <Link
                    to={`/candidates?job=${job.id}`}
                    className="badge badge-brand"
                    style={{ padding: '5px 10px', fontSize: 12 }}
                  >
                    <Users size={13} /> {applicantCount} candidate{applicantCount === 1 ? '' : 's'}
                  </Link>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Link to={`/matcher?job=${job.id}`} className="btn btn-secondary btn-sm">
                      <Sparkles size={13} /> Match
                    </Link>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => toggleJobStatus(job.id)}
                      title={job.status === 'Open' ? 'Pause role' : 'Reopen role'}
                    >
                      {job.status === 'Open' ? <PauseCircle size={15} /> : <PlayCircle size={15} />}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-danger"
                      onClick={() => deleteJob(job.id)}
                      title="Delete role"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card empty-state">
          <div className="empty-state-icon">
            <Briefcase size={22} />
          </div>
          <h3>No matching job postings</h3>
          <p>Try adjusting your filters or publish a new open role for your team.</p>
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <Plus size={15} /> Create Job Posting
          </button>
        </div>
      )}

      <JobModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}

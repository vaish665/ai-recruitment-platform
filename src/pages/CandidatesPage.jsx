import { useState, useMemo, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Search, Sparkles, Users, Calendar } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PIPELINE_STAGES } from '../data/seedData';
import { ScoreRing } from '../components/ScoreRing';
import { StageBadge } from '../components/StageBadge';
import { CandidateDrawer } from '../components/CandidateDrawer';
import { InterviewModal } from '../components/InterviewModal';

export function CandidatesPage() {
  const { jobs, candidates, getCandidateScore, updateCandidateStage } = useApp();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('All');
  const [jobFilter, setJobFilter] = useState(searchParams.get('job') || 'All');
  const [minScore, setMinScore] = useState(0);
  const [sortBy, setSortBy] = useState('score');
  const [selectedId, setSelectedId] = useState(null);
  const [interviewTarget, setInterviewTarget] = useState(null);

  useEffect(() => {
    const j = searchParams.get('job');
    if (j) setJobFilter(j);
  }, [searchParams]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates
      .filter((c) => {
        if (stageFilter !== 'All' && c.stage !== stageFilter) return false;
        if (jobFilter !== 'All' && c.jobId !== jobFilter) return false;
        if (getCandidateScore(c) < minScore) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.currentRole.toLowerCase().includes(q) ||
          c.company.toLowerCase().includes(q) ||
          (c.skills || []).some((s) => s.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (sortBy === 'score') return getCandidateScore(b) - getCandidateScore(a);
        if (sortBy === 'exp') return (b.experienceYears || 0) - (a.experienceYears || 0);
        return (b.appliedAt || '').localeCompare(a.appliedAt || '');
      });
  }, [candidates, search, stageFilter, jobFilter, minScore, sortBy, getCandidateScore]);

  const selectedCandidate = candidates.find((c) => c.id === selectedId) || null;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Candidate Pipeline</h1>
          <p>Review AI-ranked applicants, filter by score or skill, and advance top talent.</p>
        </div>
        <div className="page-header-actions">
          <Link to="/matcher" className="btn btn-primary">
            <Sparkles size={15} /> Add via AI Matcher
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="card card-padded">
        <div className="toolbar">
          <div className="toolbar-group">
            <div className="input-with-icon" style={{ minWidth: 220, flex: '1 1 240px' }}>
              <Search size={15} />
              <input
                type="text"
                className="input"
                placeholder="Search name, role, company, or skill..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="select"
              style={{ width: 190 }}
              value={jobFilter}
              onChange={(e) => setJobFilter(e.target.value)}
            >
              <option value="All">All Roles</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </select>

            <select
              className="select"
              style={{ width: 150 }}
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
            >
              <option value="All">All Stages</option>
              {PIPELINE_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>

            <select
              className="select"
              style={{ width: 145 }}
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))}
            >
              <option value={0}>Any Score</option>
              <option value={70}>Score 70%+</option>
              <option value={80}>Score 80%+</option>
              <option value={90}>Score 90%+</option>
            </select>

            <select
              className="select"
              style={{ width: 155 }}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="score">Sort: Highest Match</option>
              <option value="exp">Sort: Experience</option>
              <option value="recent">Sort: Most Recent</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        {filtered.length > 0 ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Role</th>
                  <th>Key Skills</th>
                  <th>Exp</th>
                  <th>AI Match</th>
                  <th>Stage</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((cand) => {
                  const job = jobs.find((j) => j.id === cand.jobId);
                  const score = getCandidateScore(cand);
                  return (
                    <tr key={cand.id}>
                      <td style={{ cursor: 'pointer' }} onClick={() => setSelectedId(cand.id)}>
                        <div className="candidate-cell">
                          <div
                            className="avatar avatar-sm"
                            style={{ background: cand.avatarBg, color: cand.avatarColor }}
                          >
                            {cand.initials}
                          </div>
                          <div>
                            <div className="font-semibold">{cand.name}</div>
                            <div className="text-muted" style={{ fontSize: 12 }}>
                              {cand.currentRole}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="text-secondary" style={{ fontSize: 13 }}>
                        {job?.title || 'Unassigned'}
                      </td>
                      <td>
                        <div className="chips-row" style={{ maxWidth: 230 }}>
                          {(cand.skills || []).slice(0, 3).map((s) => (
                            <span key={s} className="chip" style={{ padding: '2px 7px', fontSize: 11.5 }}>
                              {s}
                            </span>
                          ))}
                          {(cand.skills || []).length > 3 && (
                            <span className="text-subtle" style={{ fontSize: 11.5, alignSelf: 'center' }}>
                              +{cand.skills.length - 3}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="tabular text-secondary" style={{ fontSize: 13 }}>
                        {cand.experienceYears}y
                      </td>
                      <td>
                        <div className="score-inline">
                          <ScoreRing score={score} size={42} strokeWidth={4} />
                        </div>
                      </td>
                      <td>
                        <select
                          aria-label={`Change stage for ${cand.name}`}
                          className="select"
                          style={{ width: 122, padding: '5px 8px', fontSize: 12.5 }}
                          value={cand.stage}
                          onChange={(e) => updateCandidateStage(cand.id, e.target.value)}
                        >
                          {PIPELINE_STAGES.map((stage) => (
                            <option key={stage} value={stage}>
                              {stage}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setSelectedId(cand.id)}
                          >
                            Profile
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            title="Schedule interview"
                            onClick={() => setInterviewTarget(cand)}
                          >
                            <Calendar size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-state-icon">
              <Users size={22} />
            </div>
            <h3>No candidates match those filters</h3>
            <p>Widen your score or stage filter, or screen a new resume with the AI Matcher.</p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSearch('');
                setStageFilter('All');
                setJobFilter('All');
                setMinScore(0);
              }}
            >
              Reset Filters
            </button>
          </div>
        )}
      </div>

      {/* Unused StageBadge import safe-check via legend */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 12 }} className="text-muted">
        <span>Pipeline legend:</span>
        {PIPELINE_STAGES.slice(0, 5).map((s) => (
          <StageBadge key={s} status={s} />
        ))}
      </div>

      <CandidateDrawer
        candidate={selectedCandidate}
        onClose={() => setSelectedId(null)}
        onScheduleInterview={(cand) => {
          setSelectedId(null);
          setInterviewTarget(cand);
        }}
      />
      <InterviewModal
        isOpen={Boolean(interviewTarget)}
        preselectedCandidate={interviewTarget}
        onClose={() => setInterviewTarget(null)}
      />
    </>
  );
}

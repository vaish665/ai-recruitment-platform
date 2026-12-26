import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  Users,
  Sparkles,
  Calendar,
  TrendingUp,
  ArrowRight,
  Plus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ScoreRing } from '../components/ScoreRing';
import { StageBadge } from '../components/StageBadge';
import { CandidateDrawer } from '../components/CandidateDrawer';
import { InterviewModal } from '../components/InterviewModal';

const FUNNEL_STAGES = [
  { key: 'Applied', color: '#94a3b8' },
  { key: 'Screening', color: '#2563eb' },
  { key: 'Interview', color: '#4f46e5' },
  { key: 'Offer', color: '#d97706' },
  { key: 'Hired', color: '#059669' },
];

export function DashboardPage() {
  const { jobs, candidates, interviews, getCandidateScore } = useApp();
  const [selectedCandidateId, setSelectedCandidateId] = useState(null);
  const [interviewTarget, setInterviewTarget] = useState(null);

  const openJobs = jobs.filter((j) => j.status === 'Open').length;
  const activeCandidates = candidates.filter((c) => c.stage !== 'Archived');
  const avgMatch = activeCandidates.length
    ? Math.round(
        activeCandidates.reduce((sum, c) => sum + getCandidateScore(c), 0) / activeCandidates.length
      )
    : 0;
  const upcomingInterviews = interviews
    .filter((i) => i.status === 'Scheduled')
    .sort((a, b) => a.date.localeCompare(b.date));

  const topCandidates = [...activeCandidates]
    .sort((a, b) => getCandidateScore(b) - getCandidateScore(a))
    .slice(0, 5);

  const selectedCandidate = candidates.find((c) => c.id === selectedCandidateId) || null;
  const totalForBar = Math.max(1, candidates.length);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Welcome back, recruiting team</h1>
          <p>Here is a live snapshot of your open roles, AI match quality, and upcoming rounds.</p>
        </div>
        <div className="page-header-actions">
          <Link to="/jobs" className="btn btn-secondary">
            <Plus size={15} /> Manage Jobs
          </Link>
          <Link to="/matcher" className="btn btn-primary">
            <Sparkles size={15} /> Run AI Matcher
          </Link>
        </div>
      </div>

      {/* KPIs */}
      <div className="kpi-grid">
        <div className="card kpi-card">
          <div className="kpi-top">
            <span>Open Roles</span>
            <span className="kpi-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
              <Briefcase size={17} />
            </span>
          </div>
          <div className="kpi-value tabular">{openJobs}</div>
          <div className="kpi-meta">
            <span className="text-success font-semibold">{jobs.length} total</span> requisitions tracked
          </div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-top">
            <span>Active Candidates</span>
            <span className="kpi-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
              <Users size={17} />
            </span>
          </div>
          <div className="kpi-value tabular">{activeCandidates.length}</div>
          <div className="kpi-meta">
            <TrendingUp size={13} color="#059669" />
            <span className="text-success font-semibold">+18%</span> vs last 30 days
          </div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-top">
            <span>Avg. AI Match Score</span>
            <span className="kpi-icon" style={{ background: '#ecfdf5', color: '#059669' }}>
              <Sparkles size={17} />
            </span>
          </div>
          <div className="kpi-value tabular">{avgMatch}%</div>
          <div className="kpi-meta">Weighted by your scoring rubric</div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-top">
            <span>Upcoming Interviews</span>
            <span className="kpi-icon" style={{ background: '#fffbeb', color: '#d97706' }}>
              <Calendar size={17} />
            </span>
          </div>
          <div className="kpi-value tabular">{upcomingInterviews.length}</div>
          <div className="kpi-meta">
            {interviews.filter((i) => i.status === 'Completed').length} completed scorecards
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="dashboard-grid">
        {/* Top Candidates Table */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Top AI-Matched Candidates</h3>
              <p className="card-subtitle">Click any row to inspect skill breakdown and notes</p>
            </div>
            <Link to="/candidates" className="btn btn-ghost btn-sm text-brand">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Target Role</th>
                  <th>Stage</th>
                  <th>Match</th>
                </tr>
              </thead>
              <tbody>
                {topCandidates.map((cand) => {
                  const job = jobs.find((j) => j.id === cand.jobId);
                  return (
                    <tr
                      key={cand.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setSelectedCandidateId(cand.id)}
                    >
                      <td>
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
                              {cand.company}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="text-secondary" style={{ fontSize: 13 }}>
                        {job?.title || 'General Pool'}
                      </td>
                      <td>
                        <StageBadge status={cand.stage} />
                      </td>
                      <td>
                        <ScoreRing score={getCandidateScore(cand)} size={42} strokeWidth={4} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pipeline Funnel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Hiring Pipeline Funnel</h3>
                <p className="card-subtitle">Candidate distribution by stage</p>
              </div>
            </div>
            <div className="funnel-list">
              {FUNNEL_STAGES.map((stage) => {
                const count = candidates.filter((c) => c.stage === stage.key).length;
                const pct = Math.round((count / totalForBar) * 100);
                return (
                  <div key={stage.key} className="funnel-row">
                    <span className="font-medium text-secondary">{stage.key}</span>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${Math.max(pct, count ? 10 : 0)}%`, background: stage.color }}
                      />
                    </div>
                    <span className="tabular font-semibold" style={{ textAlign: 'right' }}>
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Next Interviews</h3>
                <p className="card-subtitle">Scheduled rounds</p>
              </div>
              <Link to="/interviews" className="btn btn-ghost btn-sm text-brand">
                Calendar <ArrowRight size={14} />
              </Link>
            </div>
            <div className="interview-list">
              {upcomingInterviews.slice(0, 3).map((item) => {
                const cand = candidates.find((c) => c.id === item.candidateId);
                const dateObj = new Date(`${item.date}T12:00:00`);
                const month = dateObj.toLocaleString('en-US', { month: 'short' });
                const day = dateObj.getDate();
                return (
                  <div key={item.id} className="interview-row" style={{ padding: '12px 20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div className="interview-date-box">
                        <div className="month">{month}</div>
                        <div className="day">{day}</div>
                      </div>
                      <div>
                        <div className="font-semibold" style={{ fontSize: 13.5 }}>
                          {cand?.name || 'Candidate'}
                        </div>
                        <div className="text-muted" style={{ fontSize: 12 }}>
                          {item.type} · {item.time}
                        </div>
                      </div>
                    </div>
                    <span className="badge badge-neutral">{item.interviewer.split(' ')[0]}</span>
                  </div>
                );
              })}
              {upcomingInterviews.length === 0 && (
                <div style={{ padding: 20, textAlign: 'center' }} className="text-muted">
                  No upcoming interviews scheduled.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <CandidateDrawer
        candidate={selectedCandidate}
        onClose={() => setSelectedCandidateId(null)}
        onScheduleInterview={(cand) => {
          setSelectedCandidateId(null);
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

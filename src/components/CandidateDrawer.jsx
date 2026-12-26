import { useState } from 'react';
import { X, Mail, Phone, MapPin, Briefcase, GraduationCap, Calendar, Send, Check, Minus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PIPELINE_STAGES } from '../data/seedData';
import { ScoreRing } from './ScoreRing';
import { StageBadge } from './StageBadge';

export function CandidateDrawer({ candidate, onClose, onScheduleInterview }) {
  const { jobs, getCandidateScore, updateCandidateStage, addCandidateNote } = useApp();
  const [noteText, setNoteText] = useState('');

  if (!candidate) return null;

  const job = jobs.find((j) => j.id === candidate.jobId);
  const score = getCandidateScore(candidate);
  const breakdown = candidate.scoreBreakdown || {
    skills: score,
    experience: score,
    education: score,
    keywords: score,
  };

  const candSkillsLower = new Set((candidate.skills || []).map((s) => s.toLowerCase()));
  const matchedReq = (job?.requiredSkills || []).filter((s) =>
    candSkillsLower.has(s.toLowerCase())
  );
  const missingReq = (job?.requiredSkills || []).filter(
    (s) => !candSkillsLower.has(s.toLowerCase())
  );

  const handleNoteSubmit = (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    addCandidateNote(candidate.id, noteText);
    setNoteText('');
  };

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="drawer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
            <div
              className="avatar avatar-lg"
              style={{ background: candidate.avatarBg, color: candidate.avatarColor }}
            >
              {candidate.initials}
            </div>
            <div style={{ minWidth: 0 }}>
              <h2 style={{ fontSize: 19, fontWeight: 800 }}>{candidate.name}</h2>
              <p className="text-secondary" style={{ fontSize: 13 }}>
                {candidate.currentRole} · {candidate.company}
              </p>
              <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                <StageBadge status={candidate.stage} />
                {job && <span className="badge badge-neutral">{job.title}</span>}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Close candidate profile"
          >
            <X size={19} />
          </button>
        </div>

        <div className="drawer-body">
          {/* AI Match Summary */}
          <div className="matcher-result-hero">
            <ScoreRing score={score} size={70} strokeWidth={6} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>
                Weighted AI Match Score
              </div>
              <p className="text-secondary" style={{ fontSize: 12.5, lineHeight: 1.5 }}>
                {score >= 85
                  ? 'Top-tier match. Recommend fast-tracking to technical or hiring manager interview.'
                  : score >= 70
                  ? 'Solid contender. Confirm missing skills and scope during initial screening.'
                  : 'Below target threshold for this role. Review carefully or archive.'}
              </p>
            </div>
          </div>

          {/* Score Breakdown */}
          <div className="drawer-section">
            <div className="drawer-section-title">Match Breakdown</div>
            <div className="subscore-list">
              {[
                { label: 'Required Skills', value: breakdown.skills },
                { label: 'Experience Alignment', value: breakdown.experience },
                { label: 'Education Signal', value: breakdown.education },
                { label: 'Role Keywords', value: breakdown.keywords },
              ].map((row) => (
                <div key={row.label} className="subscore-item">
                  <div className="subscore-head">
                    <span className="text-secondary">{row.label}</span>
                    <span className="tabular">{row.value}%</span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${row.value}%`,
                        background:
                          row.value >= 85 ? '#059669' : row.value >= 70 ? '#4f46e5' : '#d97706',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Contact & Background */}
          <div className="drawer-section">
            <div className="drawer-section-title">Profile Details</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 12.5 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }} className="text-secondary">
                <Mail size={14} className="text-subtle" /> {candidate.email}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }} className="text-secondary">
                <Phone size={14} className="text-subtle" /> {candidate.phone}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }} className="text-secondary">
                <MapPin size={14} className="text-subtle" /> {candidate.location}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }} className="text-secondary">
                <Briefcase size={14} className="text-subtle" /> {candidate.experienceYears} yrs exp
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5 }} className="text-secondary">
              <GraduationCap size={14} className="text-subtle" /> {candidate.education}
            </div>
          </div>

          {/* Summary */}
          <div className="drawer-section">
            <div className="drawer-section-title">AI Executive Summary</div>
            <p className="text-secondary" style={{ fontSize: 13, lineHeight: 1.6 }}>
              {candidate.summary}
            </p>
          </div>

          {/* Skills Match */}
          {job && (
            <div className="drawer-section">
              <div className="drawer-section-title">Skills Gap Analysis</div>
              <div className="chips-row">
                {matchedReq.map((skill) => (
                  <span key={skill} className="chip chip-match">
                    <Check size={12} /> {skill}
                  </span>
                ))}
                {missingReq.map((skill) => (
                  <span key={skill} className="chip chip-miss">
                    <Minus size={12} /> {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Pipeline Stage Mover */}
          <div className="drawer-section">
            <div className="drawer-section-title">Pipeline Stage</div>
            <select
              className="select"
              value={candidate.stage}
              onChange={(e) => updateCandidateStage(candidate.id, e.target.value)}
            >
              {PIPELINE_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
          </div>

          {/* Recruiter Notes */}
          <div className="drawer-section">
            <div className="drawer-section-title">Recruiter Notes ({candidate.notes?.length || 0})</div>
            <form onSubmit={handleNoteSubmit} style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                className="input"
                placeholder="Add interview feedback or next step..."
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm" style={{ height: 38 }}>
                <Send size={14} />
              </button>
            </form>
            {(candidate.notes || []).length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {candidate.notes.map((n) => (
                  <div key={n.id} className="note-item">
                    <div>{n.text}</div>
                    <div className="note-meta">
                      {n.author} · {n.date}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-subtle" style={{ fontSize: 12.5 }}>
                No notes yet. Add feedback above to collaborate with hiring managers.
              </p>
            )}
          </div>
        </div>

        <div className="drawer-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onScheduleInterview(candidate)}
          >
            <Calendar size={15} />
            Schedule Interview
          </button>
        </div>
      </div>
    </div>
  );
}

import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function InterviewModal({ isOpen, preselectedCandidate, onClose }) {
  const { candidates, jobs, addInterview } = useApp();
  const [form, setForm] = useState({
    candidateId: '',
    jobId: '',
    date: '2026-12-30',
    time: '11:00 AM',
    type: 'Technical Screen',
    interviewer: 'Jordan Vance',
    notes: '',
  });

  useEffect(() => {
    if (isOpen) {
      const target = preselectedCandidate || candidates[0];
      setForm((prev) => ({
        ...prev,
        candidateId: target?.id || '',
        jobId: target?.jobId || jobs[0]?.id || '',
      }));
    }
  }, [isOpen, preselectedCandidate, candidates, jobs]);

  if (!isOpen) return null;

  const handleCandidateChange = (candidateId) => {
    const found = candidates.find((c) => c.id === candidateId);
    setForm((prev) => ({
      ...prev,
      candidateId,
      jobId: found?.jobId || prev.jobId,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.candidateId || !form.jobId) return;
    addInterview(form);
    onClose();
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h3 className="modal-title">Schedule Interview</h3>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-row">
              <div className="field">
                <label className="field-label" htmlFor="int-cand">Candidate</label>
                <select
                  id="int-cand"
                  className="select"
                  value={form.candidateId}
                  onChange={(e) => handleCandidateChange(e.target.value)}
                >
                  {candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="int-job">Role</label>
                <select
                  id="int-job"
                  className="select"
                  value={form.jobId}
                  onChange={(e) => setForm({ ...form, jobId: e.target.value })}
                >
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="field">
                <label className="field-label" htmlFor="int-date">Date</label>
                <input
                  id="int-date"
                  type="date"
                  required
                  className="input"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="int-time">Time</label>
                <select
                  id="int-time"
                  className="select"
                  value={form.time}
                  onChange={(e) => setForm({ ...form, time: e.target.value })}
                >
                  <option>09:30 AM</option>
                  <option>10:30 AM</option>
                  <option>11:00 AM</option>
                  <option>01:30 PM</option>
                  <option>02:00 PM</option>
                  <option>03:30 PM</option>
                  <option>04:30 PM</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="field">
                <label className="field-label" htmlFor="int-type">Interview Round</label>
                <select
                  id="int-type"
                  className="select"
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                >
                  <option>Recruiter Screen</option>
                  <option>Technical Screen</option>
                  <option>System Design</option>
                  <option>Portfolio Review</option>
                  <option>Hiring Manager Final</option>
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="int-owner">Interviewer</label>
                <input
                  id="int-owner"
                  required
                  className="input"
                  value={form.interviewer}
                  onChange={(e) => setForm({ ...form, interviewer: e.target.value })}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="int-notes">Focus Areas / Agenda</label>
              <textarea
                id="int-notes"
                className="textarea"
                placeholder="Key competencies or questions for the interviewer..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Interview
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

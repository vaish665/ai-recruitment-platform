import { useState } from 'react';
import { Plus, Calendar, Clock, User, Star, CheckCircle2, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { StageBadge } from '../components/StageBadge';
import { InterviewModal } from '../components/InterviewModal';

export function InterviewsPage() {
  const { interviews, candidates, jobs, completeInterview, deleteInterview } = useApp();
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [scoringItem, setScoringItem] = useState(null);
  const [rating, setRating] = useState(4);
  const [feedback, setFeedback] = useState('');

  const filtered = [...interviews]
    .filter((item) => statusFilter === 'All' || item.status === statusFilter)
    .sort((a, b) => a.date.localeCompare(b.date));

  const submitScorecard = (e) => {
    e.preventDefault();
    if (!scoringItem) return;
    completeInterview(scoringItem.id, rating, feedback);
    setScoringItem(null);
    setFeedback('');
    setRating(4);
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Interview Schedule</h1>
          <p>Coordinate upcoming rounds and submit structured candidate scorecards.</p>
        </div>
        <div className="page-header-actions">
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <Plus size={16} /> Schedule Interview
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div style={{ display: 'flex', gap: 8 }}>
        {['All', 'Scheduled', 'Completed'].map((tab) => (
          <button
            key={tab}
            type="button"
            className={`btn btn-sm ${statusFilter === tab ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setStatusFilter(tab)}
          >
            {tab} (
            {tab === 'All'
              ? interviews.length
              : interviews.filter((i) => i.status === tab).length}
            )
          </button>
        ))}
      </div>

      {/* List */}
      <div className="card">
        {filtered.length > 0 ? (
          <div className="interview-list">
            {filtered.map((item) => {
              const cand = candidates.find((c) => c.id === item.candidateId);
              const job = jobs.find((j) => j.id === item.jobId);
              const dateObj = new Date(`${item.date}T12:00:00`);
              const month = dateObj.toLocaleString('en-US', { month: 'short' });
              const day = dateObj.getDate();

              return (
                <div key={item.id} className="interview-row">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 260, flex: 1 }}>
                    <div className="interview-date-box">
                      <div className="month">{month}</div>
                      <div className="day">{day}</div>
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className="font-bold" style={{ fontSize: 15 }}>
                          {cand?.name || 'Candidate'}
                        </span>
                        <StageBadge status={item.status} />
                        <span className="badge badge-neutral">{item.type}</span>
                      </div>
                      <div className="text-secondary" style={{ fontSize: 13, marginTop: 2 }}>
                        {job?.title || 'Open Role'}
                      </div>
                      <div className="job-meta" style={{ marginTop: 6 }}>
                        <span><Clock size={13} /> {item.time}</span>
                        <span><User size={13} /> Interviewer: {item.interviewer}</span>
                      </div>
                      {item.notes && (
                        <p className="text-muted" style={{ fontSize: 12.5, marginTop: 6 }}>
                          {item.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {item.status === 'Completed' && item.rating ? (
                      <div className="badge badge-warning" style={{ padding: '6px 10px', fontSize: 12.5 }}>
                        <Star size={13} fill="#d97706" color="#d97706" /> {item.rating} / 5
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setScoringItem(item);
                          setFeedback(item.notes || '');
                        }}
                      >
                        <CheckCircle2 size={14} /> Complete Scorecard
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon text-danger"
                      onClick={() => deleteInterview(item.id)}
                      title="Cancel interview"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-state-icon">
              <Calendar size={22} />
            </div>
            <h3>No interviews in this view</h3>
            <p>Schedule a new interview round to keep your pipeline moving smoothly.</p>
            <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
              <Plus size={15} /> Schedule Interview
            </button>
          </div>
        )}
      </div>

      {/* Scorecard Modal */}
      {scoringItem && (
        <div className="overlay" onClick={() => setScoringItem(null)}>
          <div className="modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Submit Scorecard</h3>
            </div>
            <form onSubmit={submitScorecard}>
              <div className="modal-body">
                <div className="field">
                  <span className="field-label">Overall Rating ({rating} / 5)</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        className="btn btn-secondary btn-icon"
                        onClick={() => setRating(star)}
                        style={{
                          borderColor: star <= rating ? '#f59e0b' : undefined,
                          background: star <= rating ? '#fffbeb' : undefined,
                        }}
                      >
                        <Star
                          size={18}
                          color={star <= rating ? '#d97706' : '#94a3b8'}
                          fill={star <= rating ? '#d97706' : 'none'}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="score-notes">Summary Feedback</label>
                  <textarea
                    id="score-notes"
                    className="textarea"
                    placeholder="Key strengths, concerns, and hire recommendation..."
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setScoringItem(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Scorecard
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <InterviewModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}

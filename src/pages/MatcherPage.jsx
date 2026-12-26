import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Upload,
  Check,
  Minus,
  UserPlus,
  FileText,
  Lightbulb,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SAMPLE_RESUMES } from '../data/seedData';
import { analyzeResumeMatch } from '../utils/aiMatcher';
import { ScoreRing } from '../components/ScoreRing';

export function MatcherPage() {
  const { jobs, settings, addCandidate, addToast } = useApp();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [mode, setMode] = useState('job'); // 'job' | 'custom'
  const [selectedJobId, setSelectedJobId] = useState(
    searchParams.get('job') || jobs[0]?.id || ''
  );
  const [customJD, setCustomJD] = useState('');
  const [candidateName, setCandidateName] = useState(SAMPLE_RESUMES[0].name);
  const [candidateEmail, setCandidateEmail] = useState(SAMPLE_RESUMES[0].email);
  const [candidateRole, setCandidateRole] = useState(SAMPLE_RESUMES[0].currentRole);
  const [resumeText, setResumeText] = useState(SAMPLE_RESUMES[0].text);
  const [result, setResult] = useState(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const j = searchParams.get('job');
    if (j && jobs.some((job) => job.id === j)) {
      setSelectedJobId(j);
      setMode('job');
    }
  }, [searchParams, jobs]);

  const activeJob = mode === 'job' ? jobs.find((j) => j.id === selectedJobId) : null;

  const handleLoadSample = (sample) => {
    setCandidateName(sample.name);
    setCandidateEmail(sample.email);
    setCandidateRole(sample.currentRole);
    setResumeText(sample.text);
    setSaved(false);
    addToast(`Loaded sample resume: ${sample.name}`, 'info');
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      setResumeText(content);
      setSaved(false);
      addToast(`Imported "${file.name}"`, 'info');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAnalyze = (e) => {
    e.preventDefault();
    if (!resumeText.trim()) {
      addToast('Please paste or upload a resume first.', 'danger');
      return;
    }
    if (mode === 'custom' && !customJD.trim()) {
      addToast('Please paste a target job description.', 'danger');
      return;
    }

    const analysis = analyzeResumeMatch({
      job: activeJob,
      customJD: mode === 'custom' ? customJD : '',
      resumeText,
      weights: settings.weights,
    });
    setResult(analysis);
    setSaved(false);
  };

  const handleSaveToPipeline = () => {
    if (!result) return;
    addCandidate({
      name: candidateName.trim() || 'Screened Candidate',
      email: candidateEmail.trim() || 'candidate@example.com',
      currentRole: candidateRole.trim() || 'Applicant',
      jobId: activeJob?.id || jobs[0]?.id || '',
      stage: result.overallScore >= 85 ? 'Interview' : 'Screening',
      experienceYears: result.yearsDetected,
      skills: result.matchedSkills.length ? result.matchedSkills : ['General'],
      scoreBreakdown: result.scoreBreakdown,
      matchScore: result.overallScore,
      summary: `${result.recommendation}: ${result.verdict} Matched ${result.matchedSkills.length} of ${result.matchedSkills.length + result.missingSkills.length} target skills.`,
    });
    setSaved(true);
  };

  const weightSummary = `Skills ${settings.weights.skills}% · Exp ${settings.weights.experience}% · Edu ${settings.weights.education}% · Keywords ${settings.weights.keywords}%`;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>AI Resume Matcher</h1>
          <p>
            Evaluate resumes against job requirements using your live scoring weights ({weightSummary}).
          </p>
        </div>
        <div className="page-header-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => navigate('/settings')}
          >
            Adjust Weights
          </button>
        </div>
      </div>

      <div className="matcher-grid">
        {/* Left: Input Form */}
        <form className="card" onSubmit={handleAnalyze}>
          <div className="card-header">
            <div>
              <h3 className="card-title">1. Role &amp; Resume Input</h3>
              <p className="card-subtitle">Pick a sample or upload a .txt / .md resume</p>
            </div>
            <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
              <Upload size={14} /> Upload Text
              <input
                type="file"
                accept=".txt,.md"
                onChange={handleFileUpload}
                style={{ display: 'none' }}
              />
            </label>
          </div>

          <div className="card-padded" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Mode Switch */}
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className={`btn btn-sm ${mode === 'job' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setMode('job')}
              >
                Match Open Job
              </button>
              <button
                type="button"
                className={`btn btn-sm ${mode === 'custom' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setMode('custom')}
              >
                Custom Job Description
              </button>
            </div>

            {mode === 'job' ? (
              <div className="field">
                <label className="field-label" htmlFor="matcher-job">Target Position</label>
                <select
                  id="matcher-job"
                  className="select"
                  value={selectedJobId}
                  onChange={(e) => {
                    setSelectedJobId(e.target.value);
                    setSaved(false);
                  }}
                >
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title} ({j.department})
                    </option>
                  ))}
                </select>
                {activeJob && (
                  <div className="chips-row" style={{ marginTop: 4 }}>
                    {activeJob.requiredSkills.map((s) => (
                      <span key={s} className="chip" style={{ fontSize: 11.5 }}>
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="field">
                <label className="field-label" htmlFor="matcher-jd">Job Description</label>
                <textarea
                  id="matcher-jd"
                  className="textarea"
                  placeholder="Paste target job description and required skills..."
                  value={customJD}
                  onChange={(e) => setCustomJD(e.target.value)}
                />
              </div>
            )}

            {/* Quick Samples */}
            <div className="field">
              <span className="field-label">Quick Sample Resumes</span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {SAMPLE_RESUMES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleLoadSample(sample)}
                  >
                    <FileText size={13} /> {sample.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-row">
              <div className="field">
                <label className="field-label" htmlFor="cand-name">Candidate Name</label>
                <input
                  id="cand-name"
                  className="input"
                  value={candidateName}
                  onChange={(e) => setCandidateName(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="cand-email">Email</label>
                <input
                  id="cand-email"
                  type="email"
                  className="input"
                  value={candidateEmail}
                  onChange={(e) => setCandidateEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="cand-role">Current Title</label>
              <input
                id="cand-role"
                className="input"
                value={candidateRole}
                onChange={(e) => setCandidateRole(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="resume-text">Resume Content</label>
              <textarea
                id="resume-text"
                className="textarea"
                style={{ minHeight: 170 }}
                placeholder="Paste the candidate's resume text here..."
                value={resumeText}
                onChange={(e) => {
                  setResumeText(e.target.value);
                  setSaved(false);
                }}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }}>
              <Sparkles size={17} /> Analyze Resume Match
            </button>
          </div>
        </form>

        {/* Right: Results */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">2. AI Match Evaluation</h3>
              <p className="card-subtitle">Explainable scoring &amp; interview guide</p>
            </div>
            {result && (
              <button
                type="button"
                className={`btn btn-sm ${saved ? 'btn-success' : 'btn-primary'}`}
                disabled={saved}
                onClick={handleSaveToPipeline}
              >
                <UserPlus size={14} /> {saved ? 'Saved to Pipeline' : 'Add to Pipeline'}
              </button>
            )}
          </div>

          {result ? (
            <div className="card-padded" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div className="matcher-result-hero">
                <ScoreRing score={result.overallScore} size={82} strokeWidth={7} />
                <div>
                  <span
                    className={`badge badge-${result.recommendationTone}`}
                    style={{ marginBottom: 6 }}
                  >
                    {result.recommendation}
                  </span>
                  <h4 style={{ fontSize: 16, fontWeight: 800, marginBottom: 4 }}>
                    {candidateName || 'Candidate'}
                  </h4>
                  <p className="text-secondary" style={{ fontSize: 12.5, lineHeight: 1.5 }}>
                    {result.verdict}
                  </p>
                </div>
              </div>

              {/* Subscores */}
              <div className="subscore-list">
                {[
                  { label: `Required Skills (${settings.weights.skills}% weight)`, value: result.scoreBreakdown.skills },
                  { label: `Experience (${result.yearsDetected}y vs ${result.minYears}y target)`, value: result.scoreBreakdown.experience },
                  { label: `Education Signal (${settings.weights.education}% weight)`, value: result.scoreBreakdown.education },
                  { label: `Role Keywords (${settings.weights.keywords}% weight)`, value: result.scoreBreakdown.keywords },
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

              {/* Skill Chips */}
              <div className="drawer-section">
                <div className="drawer-section-title">
                  Matched Skills ({result.matchedSkills.length})
                </div>
                <div className="chips-row">
                  {result.matchedSkills.length > 0 ? (
                    result.matchedSkills.map((skill) => (
                      <span key={skill} className="chip chip-match">
                        <Check size={12} /> {skill}
                      </span>
                    ))
                  ) : (
                    <span className="text-muted" style={{ fontSize: 12.5 }}>
                      No direct required skill matches detected.
                    </span>
                  )}
                </div>
              </div>

              <div className="drawer-section">
                <div className="drawer-section-title">
                  Missing Skills ({result.missingSkills.length})
                </div>
                <div className="chips-row">
                  {result.missingSkills.length > 0 ? (
                    result.missingSkills.map((skill) => (
                      <span key={skill} className="chip chip-miss">
                        <Minus size={12} /> {skill}
                      </span>
                    ))
                  ) : (
                    <span className="badge badge-success">All required skills covered!</span>
                  )}
                </div>
              </div>

              {/* Tailored Questions */}
              <div className="drawer-section">
                <div className="drawer-section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Lightbulb size={14} color="#4f46e5" /> Suggested Interview Questions
                </div>
                <ol className="question-list">
                  {result.interviewQuestions.map((q, idx) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ol>
              </div>
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-state-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
                <Sparkles size={22} />
              </div>
              <h3>Ready to screen a candidate</h3>
              <p>
                Choose a target role on the left and click <strong>Analyze Resume Match</strong> to
                generate an instant skill gap report, weighted score, and interview questions.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

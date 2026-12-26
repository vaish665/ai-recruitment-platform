import { RotateCcw, Save } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function SettingsPage() {
  const { settings, updateSettings, resetDemoData, addToast } = useApp();

  const totalWeight =
    Number(settings.weights.skills) +
    Number(settings.weights.experience) +
    Number(settings.weights.education) +
    Number(settings.weights.keywords);

  const handleWeightChange = (key, value) => {
    updateSettings({ weights: { [key]: Number(value) } });
  };

  const handleToggle = (key) => {
    updateSettings({ notifications: { [key]: !settings.notifications[key] } });
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Workspace Settings</h1>
          <p>Configure recruiter profile details, AI scoring weights, and alert preferences.</p>
        </div>
        <div className="page-header-actions">
          <button type="button" className="btn btn-secondary" onClick={resetDemoData}>
            <RotateCcw size={15} /> Reset Demo Data
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => addToast('Settings saved locally')}
          >
            <Save size={15} /> Save Preferences
          </button>
        </div>
      </div>

      <div className="settings-grid">
        {/* AI Weights */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">AI Match Scoring Weights</h3>
              <p className="card-subtitle">
                Values normalize automatically (current sum: {totalWeight}%)
              </p>
            </div>
            <span className="badge badge-brand">Live</span>
          </div>
          <div className="card-padded" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {[
              { key: 'skills', label: 'Required Skills Coverage' },
              { key: 'experience', label: 'Years of Experience Alignment' },
              { key: 'education', label: 'Education & Credentials' },
              { key: 'keywords', label: 'Role Description Keywords' },
            ].map((item) => (
              <div key={item.key} className="slider-row">
                <div className="slider-head">
                  <span>{item.label}</span>
                  <span className="tabular text-brand">{settings.weights[item.key]} pts</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={70}
                  step={5}
                  value={settings.weights[item.key]}
                  onChange={(e) => handleWeightChange(item.key, e.target.value)}
                />
              </div>
            ))}
            <p className="text-muted" style={{ fontSize: 12.5, lineHeight: 1.5 }}>
              Adjusting these sliders immediately updates candidate match percentages across the
              Dashboard, Pipeline table, Candidate profile drawer, and AI Resume Matcher.
            </p>
          </div>
        </div>

        {/* Profile & Notifications */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Workspace Profile</h3>
            </div>
            <div className="card-padded" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="field">
                <label className="field-label" htmlFor="set-company">Company Name</label>
                <input
                  id="set-company"
                  className="input"
                  value={settings.companyName}
                  onChange={(e) => updateSettings({ companyName: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="set-name">Lead Recruiter</label>
                <input
                  id="set-name"
                  className="input"
                  value={settings.recruiterName}
                  onChange={(e) => updateSettings({ recruiterName: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="set-email">Notification Email</label>
                <input
                  id="set-email"
                  type="email"
                  className="input"
                  value={settings.recruiterEmail}
                  onChange={(e) => updateSettings({ recruiterEmail: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Alerts &amp; Governance</h3>
            </div>
            <div className="card-padded" style={{ paddingTop: 6, paddingBottom: 6 }}>
              {[
                { key: 'highMatchAlert', title: 'High-Match Alerts', desc: 'Notify when a candidate scores 90% or above.' },
                { key: 'dailyDigest', title: 'Daily Pipeline Digest', desc: 'Morning summary of new applicants and pending reviews.' },
                { key: 'interviewReminders', title: 'Interview Reminders', desc: 'Send interviewer prep notes 30 min prior to start.' },
                { key: 'biasAuditFlag', title: 'Bias-Aware Audit Logs', desc: 'Record scoring breakdowns for fair-hiring reviews.' },
              ].map((item) => (
                <label key={item.key} className="toggle-row" style={{ cursor: 'pointer' }}>
                  <div>
                    <div className="font-semibold" style={{ fontSize: 13.5 }}>
                      {item.title}
                    </div>
                    <div className="text-muted" style={{ fontSize: 12 }}>
                      {item.desc}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.notifications[item.key])}
                    onChange={() => handleToggle(item.key)}
                    style={{ width: 17, height: 17, accentColor: '#4f46e5' }}
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

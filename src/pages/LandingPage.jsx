import { Link } from 'react-router-dom';
import {
  Activity,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Zap,
  Users,
  BarChart3,
  Calendar,
  FileSearch,
  Target,
  Check,
} from 'lucide-react';
import { ScoreRing } from '../components/ScoreRing';

const PREVIEW_CANDIDATES = [
  { name: 'David Kim', role: 'Senior ML Engineer (NLP)', skills: 'PyTorch · NLP · FastAPI', score: 96, stage: 'Offer', bg: '#d1fae5', color: '#065f46', initials: 'DK' },
  { name: 'Maya Patel', role: 'Senior Full-Stack Engineer', skills: 'React · TypeScript · AWS', score: 94, stage: 'Interview', bg: '#e0e7ff', color: '#3730a3', initials: 'MP' },
  { name: 'Lucas Fernandez', role: 'Design Systems Architect', skills: 'Figma · WCAG · React', score: 94, stage: 'Interview', bg: '#dcfce7', color: '#166534', initials: 'LF' },
  { name: 'Sofia Rodriguez', role: 'Senior Product Designer', skills: 'Figma · Systems · Research', score: 88, stage: 'Screening', bg: '#fef3c7', color: '#92400e', initials: 'SR' },
];

export function LandingPage() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#f7f8fb' }}>
      {/* Marketing Header */}
      <header className="mkt-header">
        <div className="mkt-header-inner">
          <Link to="/" className="mkt-brand">
            <span className="brand-mark">
              <Activity size={18} strokeWidth={2.5} />
            </span>
            <div>
              <span className="brand-name">TalentPulse</span>
              <span className="brand-tag" style={{ background: '#eef2ff', color: '#4338ca' }}>AI</span>
            </div>
          </Link>

          <nav className="mkt-nav" aria-label="Marketing navigation">
            <a href="#features">Features</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#pricing">Pricing</a>
            <Link to="/matcher">Live Matcher</Link>
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Link to="/dashboard" className="btn btn-secondary btn-sm">
              Open Workspace
            </Link>
            <Link to="/matcher" className="btn btn-primary btn-sm">
              Try AI Screener
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="hero">
        <div className="hero-inner">
          <div>
            <div className="hero-eyebrow">
              <Sparkles size={14} />
              <span>AI-Powered Candidate Ranking &amp; Pipeline</span>
            </div>
            <h1>
              Hire top talent <span>3× faster</span> with transparent AI matching.
            </h1>
            <p className="hero-desc">
              TalentPulse AI screens resumes in seconds, surfaces explainable skill-gap scores,
              generates tailored interview questions, and keeps every hiring manager aligned in one
              calm workspace.
            </p>
            <div className="hero-ctas">
              <Link to="/dashboard" className="btn btn-primary btn-lg">
                Launch Recruiter Dashboard
                <ArrowRight size={17} />
              </Link>
              <Link to="/matcher" className="btn btn-secondary btn-lg">
                <FileSearch size={17} />
                Run Resume Match Demo
              </Link>
            </div>
            <div className="hero-trust">
              <span className="hero-trust-item">
                <CheckCircle2 size={15} color="#059669" /> Explainable scoring weights
              </span>
              <span className="hero-trust-item">
                <ShieldCheck size={15} color="#059669" /> Bias-aware evaluation
              </span>
              <span className="hero-trust-item">
                <Zap size={15} color="#059669" /> Zero setup demo mode
              </span>
            </div>
          </div>

          <div className="hero-preview" aria-label="Live candidate ranking preview">
            <div className="preview-topbar">
              <div className="preview-dots">
                <span style={{ background: '#fb7185' }} />
                <span style={{ background: '#fbbf24' }} />
                <span style={{ background: '#34d399' }} />
              </div>
              <span>AI Ranked Shortlist</span>
              <span className="badge badge-success">Live Sync</span>
            </div>
            <div className="preview-body">
              {PREVIEW_CANDIDATES.map((cand) => (
                <div key={cand.name} className="preview-row">
                  <div className="preview-row-left">
                    <div
                      className="avatar"
                      style={{ background: cand.bg, color: cand.color }}
                    >
                      {cand.initials}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 13.5 }}>{cand.name}</div>
                      <div className="text-muted" style={{ fontSize: 12 }}>
                        {cand.role}
                      </div>
                      <div className="text-subtle" style={{ fontSize: 11.5, marginTop: 2 }}>
                        {cand.skills}
                      </div>
                    </div>
                  </div>
                  <div className="preview-score-box">
                    <span className="badge badge-neutral" style={{ display: 'inline-flex' }}>
                      {cand.stage}
                    </span>
                    <ScoreRing score={cand.score} size={46} strokeWidth={4} />
                  </div>
                </div>
              ))}
              <Link
                to="/candidates"
                className="btn btn-ghost btn-sm"
                style={{ justifyContent: 'center', color: '#4f46e5', marginTop: 2 }}
              >
                Explore full candidate pipeline <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Metrics Strip */}
      <section className="section-alt" style={{ padding: '28px 24px' }}>
        <div className="metrics-strip">
          {[
            { value: '68%', label: 'Less manual resume screening' },
            { value: '3.2×', label: 'Faster shortlist-to-interview' },
            { value: '94%', label: 'Hiring manager rubric alignment' },
            { value: '24 days', label: 'Median time to hire' },
          ].map((item) => (
            <div key={item.label} className="metric-tile">
              <div className="metric-value tabular">{item.value}</div>
              <div className="metric-label">{item.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="section">
        <div className="section-inner">
          <div className="section-head">
            <div className="section-eyebrow">Platform Capabilities</div>
            <h2>Everything modern talent teams need to hire with clarity</h2>
            <p>
              Replace fragmented spreadsheets and black-box filters with explainable matching,
              structured pipelines, and collaborative interview scorecards.
            </p>
          </div>

          <div className="feature-grid">
            {[
              {
                icon: FileSearch,
                title: 'AI Resume Matcher',
                desc: 'Compare any resume against a job description to surface matched skills, missing gaps, weighted scores, and hiring recommendations instantly.',
              },
              {
                icon: Target,
                title: 'Custom Scoring Weights',
                desc: 'Tune how Skills, Experience, Education, and Role Keywords contribute to every candidate score — changes reflect across the entire pipeline.',
              },
              {
                icon: Users,
                title: 'Unified Candidate Pipeline',
                desc: 'Filter candidates by stage, score, or role. Open rich profile drawers with executive summaries, skill chips, and collaborative notes.',
              },
              {
                icon: Calendar,
                title: 'Interview Scheduling',
                desc: 'Coordinate rounds with interviewers, track upcoming sessions, and collect structured 1–5 scorecard ratings with feedback notes.',
              },
              {
                icon: BarChart3,
                title: 'Recruiting Funnel Analytics',
                desc: 'Monitor active roles, conversion across pipeline stages, average AI match quality, and upcoming interview volume in real time.',
              },
              {
                icon: ShieldCheck,
                title: 'Explainable & Auditable',
                desc: 'Every score breaks down into transparent sub-metrics so recruiters and hiring managers can always see why a candidate ranked high.',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="feature-card">
                  <div className="feature-icon">
                    <Icon size={21} />
                  </div>
                  <h3>{feat.title}</h3>
                  <p>{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="section section-alt">
        <div className="section-inner">
          <div className="section-head">
            <div className="section-eyebrow">Workflow</div>
            <h2>From open requisition to signed offer in three steps</h2>
            <p>
              Designed to drop straight into your existing recruiting cadence without complex
              configuration.
            </p>
          </div>

          <div className="steps-grid">
            <div className="step-card">
              <div className="step-num">1</div>
              <h3>Publish Your Role Rubric</h3>
              <p>
                Add required skills, minimum years of experience, compensation range, and role
                context. Set custom scoring weights per your team’s priorities.
              </p>
            </div>
            <div className="step-card">
              <div className="step-num">2</div>
              <h3>Screen &amp; Rank with AI</h3>
              <p>
                Paste or upload resumes into the AI Matcher. TalentPulse highlights exact skill
                coverage, missing gaps, and tailored interview questions automatically.
              </p>
            </div>
            <div className="step-card">
              <div className="step-num">3</div>
              <h3>Interview &amp; Decide Together</h3>
              <p>
                Move shortlisted talent through stages, schedule interview rounds, share scorecard
                ratings, and track funnel health from one dashboard.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="section">
        <div className="section-inner">
          <div className="section-head">
            <div className="section-eyebrow">Pricing</div>
            <h2>Transparent plans that scale with your hiring volume</h2>
            <p>Start free with full pipeline tools, then expand as your talent team grows.</p>
          </div>

          <div className="pricing-grid">
            <div className="pricing-card">
              <div>
                <h3 style={{ fontSize: 18, fontWeight: 700 }}>Starter</h3>
                <p className="text-muted" style={{ fontSize: 13, marginTop: 4 }}>
                  For early-stage teams hiring their first 20 people.
                </p>
              </div>
              <div className="pricing-price">
                $0 <span>/ month</span>
              </div>
              <ul className="pricing-list">
                <li><Check size={16} color="#059669" /> Up to 3 active job postings</li>
                <li><Check size={16} color="#059669" /> 50 AI resume screens / month</li>
                <li><Check size={16} color="#059669" /> Candidate pipeline &amp; notes</li>
                <li><Check size={16} color="#059669" /> Basic interview scheduling</li>
              </ul>
              <Link to="/dashboard" className="btn btn-secondary">
                Get Started Free
              </Link>
            </div>

            <div className="pricing-card featured">
              <span
                className="badge badge-brand"
                style={{ position: 'absolute', top: 20, right: 20 }}
              >
                Most Popular
              </span>
              <div>
                <h3 style={{ fontSize: 18, fontWeight: 700 }}>Growth</h3>
                <p className="text-muted" style={{ fontSize: 13, marginTop: 4 }}>
                  For scaling startups running high-velocity technical hiring.
                </p>
              </div>
              <div className="pricing-price">
                $149 <span>/ month</span>
              </div>
              <ul className="pricing-list">
                <li><Check size={16} color="#059669" /> Unlimited active job postings</li>
                <li><Check size={16} color="#059669" /> Unlimited AI resume matching</li>
                <li><Check size={16} color="#059669" /> Custom scoring weights &amp; rubrics</li>
                <li><Check size={16} color="#059669" /> Structured scorecards &amp; analytics</li>
              </ul>
              <Link to="/dashboard" className="btn btn-primary">
                Launch Growth Demo
              </Link>
            </div>

            <div className="pricing-card">
              <div>
                <h3 style={{ fontSize: 18, fontWeight: 700 }}>Enterprise</h3>
                <p className="text-muted" style={{ fontSize: 13, marginTop: 4 }}>
                  For global recruiting organizations with strict compliance.
                </p>
              </div>
              <div className="pricing-price">Custom</div>
              <ul className="pricing-list">
                <li><Check size={16} color="#059669" /> SSO / SAML &amp; role-based access</li>
                <li><Check size={16} color="#059669" /> ATS &amp; HRIS bi-directional sync</li>
                <li><Check size={16} color="#059669" /> Dedicated bias-audit reporting</li>
                <li><Check size={16} color="#059669" /> Priority SLA &amp; solutions engineer</li>
              </ul>
              <Link to="/settings" className="btn btn-secondary">
                Configure Workspace
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section style={{ padding: '0 24px 80px' }}>
        <div className="cta-banner">
          <h2>Ready to experience TalentPulse AI?</h2>
          <p>
            Jump directly into the interactive recruiting workspace or test the AI Resume Matcher
            with sample resumes right in your browser.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Link to="/dashboard" className="btn btn-lg" style={{ background: '#fff', color: '#1e1b4b' }}>
              Open Dashboard
              <ArrowRight size={17} />
            </Link>
            <Link
              to="/matcher"
              className="btn btn-lg"
              style={{ background: 'rgba(255,255,255,0.14)', color: '#fff', borderColor: 'rgba(255,255,255,0.28)' }}
            >
              Try AI Matcher
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mkt-footer">
        <div className="mkt-footer-inner">
          <div>
            <div className="mkt-brand" style={{ marginBottom: 14 }}>
              <span className="brand-mark">
                <Activity size={18} strokeWidth={2.5} />
              </span>
              <span className="brand-name" style={{ color: '#fff' }}>TalentPulse AI</span>
            </div>
            <p style={{ fontSize: 13.5, color: '#94a3b8', maxWidth: 320, lineHeight: 1.6 }}>
              Intelligent recruitment software built for transparent candidate evaluation, faster
              shortlists, and human-centered hiring decisions.
            </p>
          </div>
          <div>
            <h4>Product</h4>
            <ul>
              <li><Link to="/dashboard">Dashboard</Link></li>
              <li><Link to="/matcher">AI Resume Matcher</Link></li>
              <li><Link to="/jobs">Open Positions</Link></li>
              <li><Link to="/candidates">Candidate Pipeline</Link></li>
            </ul>
          </div>
          <div>
            <h4>Operations</h4>
            <ul>
              <li><Link to="/interviews">Interviews</Link></li>
              <li><Link to="/settings">Scoring Weights</Link></li>
              <li><a href="#pricing">Pricing</a></li>
              <li><a href="#how-it-works">Workflow</a></li>
            </ul>
          </div>
          <div>
            <h4>Trust</h4>
            <ul>
              <li><a href="#features">Bias-Aware Scoring</a></li>
              <li><a href="#features">Explainable AI</a></li>
              <li><a href="#features">Structured Rubrics</a></li>
              <li><a href="#features">Netlify Ready SPA</a></li>
            </ul>
          </div>
        </div>
        <div className="mkt-footer-bottom">
          <span>© 2026 TalentPulse AI. All rights reserved.</span>
          <span>Built with React + Vite · Ready for Netlify Deployment</span>
        </div>
      </footer>
    </div>
  );
}

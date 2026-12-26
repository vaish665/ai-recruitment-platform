import { useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import {
  Activity,
  LayoutDashboard,
  Briefcase,
  Users,
  Sparkles,
  Calendar,
  Settings,
  Menu,
  X,
  ExternalLink,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

const PAGE_TITLES = {
  '/dashboard': 'Overview Dashboard',
  '/jobs': 'Open Positions',
  '/candidates': 'Candidate Pipeline',
  '/matcher': 'AI Resume Matcher',
  '/interviews': 'Interview Schedule',
  '/settings': 'Workspace Settings',
};

export function AppShell({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { jobs, candidates, interviews, settings } = useApp();
  const location = useLocation();

  const openJobsCount = jobs.filter((j) => j.status === 'Open').length;
  const scheduledCount = interviews.filter((i) => i.status === 'Scheduled').length;
  const title = PAGE_TITLES[location.pathname] || 'TalentPulse AI';

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/jobs', label: 'Jobs', icon: Briefcase, badge: openJobsCount },
    { to: '/candidates', label: 'Candidates', icon: Users, badge: candidates.length },
    { to: '/matcher', label: 'AI Matcher', icon: Sparkles },
    { to: '/interviews', label: 'Interviews', icon: Calendar, badge: scheduledCount },
  ];

  const userInitials = (settings.recruiterName || 'EB')
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <Link to="/" className="mkt-brand" style={{ flex: 1 }}>
            <span className="brand-mark">
              <Activity size={18} strokeWidth={2.5} />
            </span>
            <div>
              <span className="brand-name">TalentPulse</span>
              <span className="brand-tag">AI</span>
            </div>
          </Link>
          <button
            type="button"
            className="btn-icon btn-ghost mobile-menu-btn"
            style={{ color: '#cbd5e1', background: 'transparent', border: 'none' }}
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <div className="sidebar-section-label">Workspace</div>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {typeof item.badge === 'number' && (
                  <span className="nav-pill tabular">{item.badge}</span>
                )}
              </NavLink>
            );
          })}

          <div className="sidebar-section-label" style={{ marginTop: 14 }}>
            System
          </div>
          <NavLink
            to="/settings"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <Settings size={18} />
            <span>Settings</span>
          </NavLink>
          <Link to="/" className="nav-link" onClick={() => setSidebarOpen(false)}>
            <ExternalLink size={17} />
            <span>Public Website</span>
          </Link>
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div
              className="avatar avatar-sm"
              style={{ background: '#4f46e5', color: '#fff' }}
            >
              {userInitials}
            </div>
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">{settings.recruiterName}</div>
              <div className="sidebar-user-role">Head of Talent</div>
            </div>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-secondary btn-icon mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={18} />
            </button>
            <h2 className="topbar-title">{title}</h2>
          </div>

          <div className="topbar-actions">
            <Link to="/matcher" className="btn btn-primary btn-sm">
              <Sparkles size={15} />
              <span>Screen Resume</span>
            </Link>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bot,
  Briefcase,
  Bookmark,
  Building2,
  Calendar,
  ClipboardList,
  Code2,
  FileSearch,
  FileText,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Mic,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  User,
  Users,
  X,
  BarChart3,
  GitCompare,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function ToastHost() {
  const { toasts, dismissToast } = useAuth();
  if (!toasts.length) return null;
  return (
    <div className="fixed bottom-5 right-5 z-50 flex max-w-sm flex-col gap-2">
      {toasts.map((t) => {
        const Icon = t.tone === 'error' ? AlertCircle : t.tone === 'info' ? Info : CheckCircle2;
        const border =
          t.tone === 'error'
            ? 'border-rose-500'
            : t.tone === 'info'
            ? 'border-brand-500'
            : 'border-emerald-500';
        return (
          <div
            key={t.id}
            className={`flex items-start gap-2.5 rounded-lg border-l-4 ${border} bg-slate-900 px-4 py-3 text-sm text-white shadow-xl`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand-300" />
            <span className="flex-1">{t.message}</span>
            <button onClick={() => dismissToast(t.id)} className="text-slate-400 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

const CANDIDATE_NAV = [
  { to: '/candidate/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/jobs', label: 'Live Jobs', icon: Briefcase },
  { to: '/candidate/saved-jobs', label: 'Saved Jobs', icon: Bookmark },
  { to: '/candidate/applications', label: 'Applications', icon: ClipboardList },
  { to: '/candidate/resume-analyzer', label: 'Resume Analyzer', icon: FileSearch },
  { to: '/candidate/resume-builder', label: 'Resume Builder', icon: FileText },
  { to: '/candidate/mock-test', label: 'AI Mock Test', icon: Sparkles },
  { to: '/candidate/voice-interview', label: 'Voice Interview', icon: Mic },
  { to: '/candidate/coding', label: 'Coding Test', icon: Code2 },
  { to: '/candidate/scorecard', label: 'AI Scorecard', icon: TrendingUp },
  { to: '/candidate/roadmap', label: 'Learning Roadmap', icon: Map },
  { to: '/candidate/assistant', label: 'Career Assistant', icon: Bot },
  { to: '/candidate/profile', label: 'Profile', icon: User },
];

const RECRUITER_NAV = [
  { to: '/recruiter/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/recruiter/jobs/create', label: 'Create Job', icon: PlusCircle },
  { to: '/recruiter/jobs', label: 'Manage Jobs', icon: Briefcase },
  { to: '/recruiter/candidates', label: 'View Candidates', icon: Users },
  { to: '/recruiter/compare', label: 'Compare & Rank', icon: GitCompare },
  { to: '/recruiter/interviews', label: 'Interviews', icon: Calendar },
  { to: '/recruiter/analytics', label: 'Hiring Analytics', icon: BarChart3 },
  { to: '/jobs', label: 'Browse Live Jobs', icon: Building2 },
];

const ADMIN_NAV = [
  { to: '/admin/dashboard', label: 'Admin Dashboard', icon: ShieldCheck },
  { to: '/jobs', label: 'Live Jobs Portal', icon: Briefcase },
];

export function PublicNavbar() {
  const { user, logout } = useAuth();
  const dashPath =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user?.role === 'recruiter'
      ? '/recruiter/dashboard'
      : '/candidate/dashboard';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
            <Activity className="h-5 w-5" />
          </span>
          <span className="font-display text-lg font-extrabold tracking-tight text-slate-900">
            SmartRecruit <span className="text-brand-600">AI</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
          <Link to="/jobs" className="hover:text-brand-600">Live Jobs</Link>
          <Link to="/about" className="hover:text-brand-600">About</Link>
          {user && <Link to={dashPath} className="hover:text-brand-600">Dashboard</Link>}
        </nav>

        <div className="flex items-center gap-2.5">
          {user ? (
            <>
              <Link to={dashPath} className="btn-primary">
                Open Portal
              </Link>
              <button onClick={logout} className="btn-secondary">
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-secondary">Sign In</Link>
              <Link to="/register" className="btn-primary">Get Started</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function DashboardLayout({ title, subtitle, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const navItems =
    user?.role === 'admin'
      ? ADMIN_NAV
      : user?.role === 'recruiter'
      ? RECRUITER_NAV
      : CANDIDATE_NAV;

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <Activity className="h-4 w-4" />
            </span>
            <span className="font-display text-base font-extrabold text-slate-900">
              SmartRecruit <span className="text-brand-600">AI</span>
            </span>
          </Link>
          <button onClick={() => setOpen(false)} className="text-slate-500 lg:hidden">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          <div className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {user?.role || 'Guest'} Portal
          </div>
          <nav className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/recruiter/jobs'}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      isActive
                        ? 'bg-brand-50 text-brand-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-slate-100 p-4">
          {user ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-slate-900">{user.full_name}</div>
                <div className="truncate text-xs capitalize text-slate-500">{user.role}</div>
              </div>
              <button
                onClick={handleLogout}
                title="Sign out"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-rose-600"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link to="/login" className="btn-primary w-full">
              Sign In
            </Link>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg">{title}</h1>
              {subtitle && <p className="hidden truncate text-xs text-slate-500 sm:block">{subtitle}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/jobs" className="btn-secondary hidden sm:inline-flex">
              <Briefcase className="h-4 w-4" /> Live Jobs
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}

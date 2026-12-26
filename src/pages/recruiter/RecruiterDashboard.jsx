import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Calendar, PlusCircle, Users, CheckCircle2 } from 'lucide-react';
import { api } from '../../api/client';
import { DashboardLayout } from '../../components/Layout';

export function RecruiterDashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/recruiters/dashboard').then((r) => setData(r.data));
  }, []);

  const stats = data?.stats || {};

  return (
    <DashboardLayout title="Recruiter Dashboard" subtitle={data?.company_name || 'Hiring Overview'}>
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Active Jobs', val: stats.active_jobs ?? 0, icon: Briefcase, color: 'bg-brand-50 text-brand-600' },
            { label: 'Total Applications', val: stats.total_applications ?? 0, icon: Users, color: 'bg-sky-50 text-sky-600' },
            { label: 'Shortlisted', val: stats.shortlisted ?? 0, icon: CheckCircle2, color: 'bg-emerald-50 text-emerald-600' },
            { label: 'Scheduled Interviews', val: stats.scheduled_interviews ?? 0, icon: Calendar, color: 'bg-amber-50 text-amber-600' },
          ].map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="card p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase text-slate-500">{k.label}</span>
                  <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${k.color}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <div className="mt-3 text-2xl font-extrabold text-slate-900">{k.val}</div>
              </div>
            );
          })}
        </div>

        <div className="card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Your Recent Job Postings</h2>
            <Link to="/recruiter/jobs/create" className="btn-primary px-3 py-1.5 text-xs">
              <PlusCircle className="h-3.5 w-3.5" /> Create Job
            </Link>
          </div>
          {(data?.recent_jobs || []).length === 0 ? (
            <p className="text-sm text-slate-500">No jobs posted yet. Create your first verified role to start collecting applications.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-sm">
              {data.recent_jobs.map((j) => (
                <div key={j.id} className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-semibold text-slate-900">{j.title}</div>
                    <div className="text-xs text-slate-500">{j.location}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="badge bg-brand-50 text-brand-700">{j.applications_count} applicants</span>
                    <span className="badge bg-emerald-50 capitalize text-emerald-700">{j.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

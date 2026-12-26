import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { api } from '../../api/client';
import { DashboardLayout } from '../../components/Layout';

const COLORS = ['#2563eb', '#0ea5e9', '#10b981', '#f59e0b', '#6366f1', '#ef4444'];

export function HiringAnalyticsPage() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/recruiters/analytics').then((r) => setData(r.data));
  }, []);

  return (
    <DashboardLayout title="Hiring Analytics" subtitle="Pipeline conversion and application trends">
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="card p-5">
            <div className="text-xs font-semibold uppercase text-slate-500">Total Roles</div>
            <div className="mt-2 text-3xl font-extrabold text-slate-900">{data?.total_jobs ?? 0}</div>
          </div>
          <div className="card p-5">
            <div className="text-xs font-semibold uppercase text-slate-500">Total Applications</div>
            <div className="mt-2 text-3xl font-extrabold text-slate-900">{data?.total_applications ?? 0}</div>
          </div>
          <div className="card p-5">
            <div className="text-xs font-semibold uppercase text-slate-500">Avg. Match Score</div>
            <div className="mt-2 text-3xl font-extrabold text-slate-900">
              {data?.average_match_pct != null ? `${data.average_match_pct}%` : '—'}
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card p-6">
            <h3 className="mb-4 text-sm font-bold text-slate-900">Applications per Job</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.by_job || []}>
                  <XAxis dataKey="job" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="applications" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="card p-6">
            <h3 className="mb-4 text-sm font-bold text-slate-900">Stage Distribution</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data?.by_status || []} dataKey="count" nameKey="stage" outerRadius={90} label>
                    {(data?.by_status || []).map((_, idx) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

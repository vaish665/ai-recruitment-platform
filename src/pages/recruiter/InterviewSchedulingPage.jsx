import { useEffect, useState } from 'react';
import { Calendar, ExternalLink } from 'lucide-react';
import { api } from '../../api/client';
import { DashboardLayout } from '../../components/Layout';

export function InterviewSchedulingPage() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    api.get('/recruiters/interviews/scheduled').then((r) => setItems(r.data.items || []));
  }, []);

  return (
    <DashboardLayout title="Interview Scheduling" subtitle="Upcoming candidate interviews across your jobs">
      <div className="card p-5">
        {items.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            <Calendar className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            No interviews scheduled yet. Schedule interviews from the View Candidates page.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm">
                <div>
                  <div className="font-bold text-slate-900">{s.candidate_name} · <span className="font-normal text-slate-600">{s.job_title}</span></div>
                  <div className="text-xs text-slate-500">{s.round_type} · {s.scheduled_at ? new Date(s.scheduled_at).toLocaleString() : ''}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="badge bg-brand-50 capitalize text-brand-700">{s.status}</span>
                  {s.meeting_link && (
                    <a href={s.meeting_link} target="_blank" rel="noopener noreferrer" className="btn-secondary px-2.5 py-1 text-xs">
                      Join <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

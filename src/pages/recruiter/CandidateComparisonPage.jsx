import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { DashboardLayout } from '../../components/Layout';

export function CandidateComparisonPage() {
  const [items, setItems] = useState([]);
  const [note, setNote] = useState('');

  useEffect(() => {
    api.get('/recruiters/compare').then(({ data }) => {
      setItems(data.items || []);
      setNote(data.note || '');
    });
  }, []);

  return (
    <DashboardLayout title="Candidate Comparison & Ranking" subtitle="Side-by-side comparison across completed assessment signals">
      <div className="space-y-4">
        {note && <div className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-xs text-brand-800">{note}</div>}
        <div className="card overflow-hidden">
          {items.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No candidates available to compare yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Candidate</th>
                    <th className="px-4 py-3">Exp</th>
                    <th className="px-4 py-3">Resume Match</th>
                    <th className="px-4 py-3">Mock Test</th>
                    <th className="px-4 py-3">Interview</th>
                    <th className="px-4 py-3">Coding</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((c, idx) => (
                    <tr key={c.candidate_id}>
                      <td className="px-4 py-3 font-bold text-brand-700">#{idx + 1}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{c.full_name}</td>
                      <td className="px-4 py-3 text-slate-600">{c.experience_years}y</td>
                      <td className="px-4 py-3">{c.match_score != null ? `${c.match_score}%` : 'Incomplete'}</td>
                      <td className="px-4 py-3">{c.mock_test_pct != null ? `${c.mock_test_pct}%` : 'Incomplete'}</td>
                      <td className="px-4 py-3">{c.interview_pct != null ? `${c.interview_pct}%` : 'Incomplete'}</td>
                      <td className="px-4 py-3">{c.coding_pct != null ? `${c.coding_pct}%` : 'Incomplete'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Trash2, Sparkles } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/Layout';

export function ManageJobsPage() {
  const { notify } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [qTitle, setQTitle] = useState('');

  const load = () => api.get('/recruiters/jobs').then((r) => setJobs(r.data.items || []));
  useEffect(() => { load(); }, []);

  const remove = async (id) => {
    await api.delete(`/recruiters/jobs/${id}`);
    setJobs((prev) => prev.filter((j) => j.id !== id));
    notify('Job removed.', 'info');
  };

  const genQuestions = async (job) => {
    setQTitle(job.title);
    const { data } = await api.post('/recruiters/interview-questions', {
      job_title: job.title,
      skills: job.required_skills || [],
      experience_level: job.experience_level,
    });
    setQuestions(data.questions || []);
    notify('Interview questions generated!');
  };

  return (
    <DashboardLayout title="Manage Jobs" subtitle="Edit, remove, or generate tailored interview questions for your roles">
      <div className="space-y-5">
        <div className="flex justify-end">
          <Link to="/recruiter/jobs/create" className="btn-primary"><PlusCircle className="h-4 w-4" /> Create Job</Link>
        </div>

        <div className="card overflow-hidden">
          {jobs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No jobs created yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Location</th>
                    <th className="px-4 py-3">Applicants</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {jobs.map((j) => (
                    <tr key={j.id}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{j.title}</td>
                      <td className="px-4 py-3 text-slate-600">{j.location}</td>
                      <td className="px-4 py-3">{j.applications_count}</td>
                      <td className="px-4 py-3"><span className="badge bg-emerald-50 capitalize text-emerald-700">{j.status}</span></td>
                      <td className="flex gap-2 px-4 py-3">
                        <button onClick={() => genQuestions(j)} className="btn-secondary px-2.5 py-1 text-xs">
                          <Sparkles className="h-3.5 w-3.5" /> Questions
                        </button>
                        <button onClick={() => remove(j.id)} className="btn-danger px-2.5 py-1 text-xs">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {questions.length > 0 && (
          <div className="card p-6">
            <h3 className="text-sm font-bold text-slate-900">AI Interview Question Guide — {qTitle}</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-700">
              {questions.map((q, i) => <li key={i}>{q}</li>)}
            </ol>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

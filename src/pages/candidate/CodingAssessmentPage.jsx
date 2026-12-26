import { useEffect, useState } from 'react';
import { Code2, Play, ShieldAlert } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/Layout';

export function CodingAssessmentPage() {
  const { notify } = useAuth();
  const [problems, setProblems] = useState([]);
  const [sandbox, setSandbox] = useState(null);
  const [selected, setSelected] = useState(null);
  const [language, setLanguage] = useState('python');
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    api.get('/coding/problems').then(({ data }) => {
      setProblems(data.items || []);
      setSandbox(data.sandbox_status);
      if (data.items?.length) {
        setSelected(data.items[0]);
        setCode(data.items[0].starter_code?.python || '');
      }
    });
  }, []);

  const pickProblem = (p) => {
    setSelected(p);
    setCode(p.starter_code?.[language] || p.starter_code?.python || '');
    setResult(null);
  };

  const changeLang = (lang) => {
    setLanguage(lang);
    setCode(selected?.starter_code?.[lang] || '');
  };

  const handleSubmit = async () => {
    if (!selected) return;
    setSubmitting(true);
    try {
      const { data } = await api.post('/coding/submit', {
        problem_id: selected.id,
        language,
        code,
      });
      setResult(data);
      notify(data.execution_mode === 'sandbox_unconfigured' ? 'Code saved (sandbox not configured).' : `Passed ${data.passed_count}/${data.total_tests} tests!`, 'info');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout title="Coding Assessment" subtitle="Secure test-case evaluation via isolated sandbox APIs">
      <div className="space-y-4">
        {sandbox && !sandbox.configured && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>Security Isolation Active:</strong> {sandbox.note}
            </div>
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-3">
          <div className="card space-y-2 p-4">
            <h3 className="mb-2 text-sm font-bold text-slate-900">Problems</h3>
            {problems.map((p) => (
              <button
                key={p.id}
                onClick={() => pickProblem(p)}
                className={`w-full rounded-lg border p-3 text-left transition ${
                  selected?.id === p.id ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">{p.title}</span>
                  <span className="badge bg-slate-100 text-slate-600">{p.difficulty}</span>
                </div>
                <div className="mt-1 text-xs text-slate-500">{p.category} · {p.total_tests} tests</div>
              </button>
            ))}
          </div>

          <div className="card space-y-4 p-5 lg:col-span-2">
            {selected && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{selected.title}</h2>
                    <p className="mt-1 text-sm text-slate-600">{selected.description}</p>
                  </div>
                  <select className="input-field w-36" value={language} onChange={(e) => changeLang(e.target.value)}>
                    <option value="python">Python 3</option>
                    <option value="javascript">JavaScript</option>
                  </select>
                </div>

                {selected.sample_test && (
                  <div className="grid gap-2 rounded-lg bg-slate-50 p-3 font-mono text-xs text-slate-700 sm:grid-cols-2">
                    <div><strong>Sample Input:</strong><pre className="mt-1">{selected.sample_test.input}</pre></div>
                    <div><strong>Expected Output:</strong><pre className="mt-1">{selected.sample_test.expected}</pre></div>
                  </div>
                )}

                <textarea
                  rows={12}
                  spellCheck={false}
                  className="input-field bg-slate-950 font-mono text-xs text-slate-100"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />

                <button onClick={handleSubmit} disabled={submitting} className="btn-primary">
                  <Play className="h-4 w-4" /> {submitting ? 'Submitting...' : 'Submit Solution'}
                </button>

                {result && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <Code2 className="h-4 w-4 text-brand-600" />
                      Mode: {result.execution_mode} ·{' '}
                      {result.score_pct != null ? `Score: ${result.score_pct}% (${result.passed_count}/${result.total_tests})` : 'Pending Sandbox'}
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{result.stdout_summary}</p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

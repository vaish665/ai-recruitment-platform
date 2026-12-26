import { useEffect, useState, useCallback } from 'react';
import { Clock, Play, CheckCircle2 } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/Layout';

export function MockTestPage() {
  const { notify } = useAuth();
  const [topic, setTopic] = useState('Full-Stack & CS Fundamentals');
  const [difficulty, setDifficulty] = useState('mixed');
  const [duration, setDuration] = useState(10);
  const [session, setSession] = useState(null);
  const [answers, setAnswers] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  const loadHistory = () => api.get('/assessments/me').then((r) => setHistory(r.data.items || [])).catch(() => {});
  useEffect(() => { loadHistory(); }, []);

  const submitTest = useCallback(async () => {
    if (!session) return;
    try {
      const { data } = await api.post(`/assessments/${session.id}/submit`);
      setResult(data);
      setSession(null);
      notify(`Submitted! Score: ${data.score_pct}%`);
      loadHistory();
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [session, notify]);

  useEffect(() => {
    if (!session || secondsLeft <= 0) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(t);
          submitTest();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [session, secondsLeft, submitTest]);

  const startTest = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/assessments/start', {
        topic,
        difficulty,
        duration_minutes: Number(duration),
        num_questions: 6,
      });
      setSession(data);
      setAnswers({});
      setResult(null);
      setSecondsLeft(data.duration_minutes * 60);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const selectOption = async (qId, opt) => {
    setAnswers((prev) => ({ ...prev, [qId]: opt }));
    await api.post(`/assessments/${session.id}/answer`, { question_id: qId, selected_answer: opt }).catch(() => {});
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <DashboardLayout title="AI Mock Test" subtitle="Timed technical & aptitude test with automatic submission">
      <div className="space-y-6">
        {!session && !result && (
          <form onSubmit={startTest} className="card max-w-2xl space-y-4 p-6">
            <h2 className="text-base font-bold text-slate-900">Configure New Assessment</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="label-text">Topic</label>
                <input className="input-field" value={topic} onChange={(e) => setTopic(e.target.value)} />
              </div>
              <div>
                <label className="label-text">Difficulty</label>
                <select className="input-field" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                  <option value="mixed">Mixed</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="label-text">Timer (Minutes)</label>
                <input type="number" min={5} max={60} className="input-field" value={duration} onChange={(e) => setDuration(e.target.value)} />
              </div>
            </div>
            <button type="submit" className="btn-primary"><Play className="h-4 w-4" /> Start Timed Test</button>
          </form>
        )}

        {session && (
          <div className="space-y-4">
            <div className="card sticky top-20 z-10 flex items-center justify-between p-4">
              <div>
                <div className="text-sm font-bold text-slate-900">{session.title}</div>
                <div className="text-xs text-slate-500">{Object.keys(answers).length} / {session.questions.length} answered</div>
              </div>
              <div className="flex items-center gap-3">
                <span className="badge bg-amber-50 px-3 py-1 text-sm text-amber-800">
                  <Clock className="h-4 w-4" /> {mins}:{secs}
                </span>
                <button onClick={submitTest} className="btn-primary">Submit Now</button>
              </div>
            </div>

            {session.questions.map((q, idx) => (
              <div key={q.id} className="card p-5">
                <div className="mb-2 flex items-center gap-2 text-xs text-slate-500">
                  <span className="badge bg-brand-50 text-brand-700">Q{idx + 1}</span>
                  <span className="badge bg-slate-100 capitalize text-slate-700">{q.difficulty}</span>
                  <span>{q.topic}</span>
                </div>
                <p className="font-semibold text-slate-900">{q.prompt}</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {q.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => selectOption(q.id, opt)}
                      className={`rounded-lg border px-3.5 py-2.5 text-left text-sm transition ${
                        answers[q.id] === opt
                          ? 'border-brand-500 bg-brand-50 font-semibold text-brand-800'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {result && (
          <div className="card space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs font-bold uppercase text-brand-600">Test Completed</div>
                <h2 className="text-3xl font-extrabold text-slate-900">{result.score_pct}% ({result.correct_count}/{result.total_questions})</h2>
              </div>
              <button onClick={() => setResult(null)} className="btn-secondary">Take Another Test</button>
            </div>
            <div className="space-y-3">
              {result.review.map((r, i) => (
                <div key={r.question_id} className={`rounded-lg border p-4 text-sm ${r.is_correct ? 'border-emerald-200 bg-emerald-50/40' : 'border-rose-200 bg-rose-50/40'}`}>
                  <div className="font-semibold text-slate-900">{i + 1}. {r.prompt}</div>
                  <div className="mt-1 text-xs">
                    Your answer: <strong>{r.selected_answer || 'Unanswered'}</strong> · Correct: <strong>{r.correct_answer}</strong>
                  </div>
                  {r.explanation && <div className="mt-1 text-xs text-slate-600">{r.explanation}</div>}
                </div>
              ))}
            </div>
          </div>
        )}

        {history.length > 0 && !session && (
          <div className="card p-5">
            <h3 className="mb-3 text-sm font-bold text-slate-900">Recent Attempts</h3>
            <div className="divide-y divide-slate-100 text-sm">
              {history.slice(0, 6).map((h) => (
                <div key={h.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <span className="font-semibold text-slate-800">{h.title}</span>
                    <span className="ml-2 text-xs text-slate-500 capitalize">{h.status}</span>
                  </div>
                  <span className="badge bg-brand-50 text-brand-700">
                    <CheckCircle2 className="h-3 w-3" /> {h.score_pct != null ? `${h.score_pct}%` : 'Incomplete'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

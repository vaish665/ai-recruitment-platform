import { useState, useRef } from 'react';
import { Mic, MicOff, Send, CheckCircle2, Play } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/Layout';

export function VoiceInterviewPage() {
  const { notify } = useAuth();
  const [role, setRole] = useState('Full-Stack Developer');
  const [session, setSession] = useState(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [listening, setListening] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [summary, setSummary] = useState(null);
  const recRef = useRef(null);

  const startSession = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/interviews/start', { target_role: role, num_questions: 4 });
      setSession(data);
      setActiveIdx(0);
      setTranscript('');
      setSummary(null);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const toggleDictation = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      notify('Browser speech recognition unavailable here — please type your response.', 'info');
      return;
    }
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (event) => {
      const text = Array.from(event.results).map((r) => r[0].transcript).join(' ');
      setTranscript((prev) => `${prev} ${text}`.trim());
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
    recRef.current = rec;
    setListening(true);
  };

  const submitAnswer = async () => {
    if (!transcript.trim()) return notify('Speak or type an answer first.', 'info');
    setSubmitting(true);
    try {
      const { data } = await api.post(`/interviews/${session.id}/respond`, {
        question_index: activeIdx,
        transcript,
      });
      setSession((prev) => ({ ...prev, turns: data.turns }));
      setTranscript('');
      notify(`Answer evaluated: ${data.turn.score}%`);
      if (activeIdx < data.turns.length - 1) setActiveIdx((i) => i + 1);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const finishInterview = async () => {
    const { data } = await api.post(`/interviews/${session.id}/complete`);
    setSummary(data);
    setSession(null);
    notify('Voice interview completed!');
  };

  const activeTurn = session?.turns?.[activeIdx];

  return (
    <DashboardLayout title="AI Voice Interviewer" subtitle="Role-based questions with voice dictation and instant AI coaching">
      <div className="space-y-5">
        {!session && !summary && (
          <form onSubmit={startSession} className="card max-w-xl space-y-4 p-6">
            <h2 className="text-base font-bold text-slate-900">Start Mock Voice Interview</h2>
            <div>
              <label className="label-text">Target Job Role</label>
              <input required className="input-field" value={role} onChange={(e) => setRole(e.target.value)} />
            </div>
            <button type="submit" className="btn-primary"><Play className="h-4 w-4" /> Start Interview Session</button>
          </form>
        )}

        {session && activeTurn && (
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="card space-y-4 p-6 lg:col-span-2">
              <div className="flex items-center justify-between">
                <span className="badge bg-brand-50 text-brand-700">Question {activeIdx + 1} of {session.turns.length}</span>
                <button onClick={finishInterview} className="btn-secondary px-3 py-1.5 text-xs">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Finish Session
                </button>
              </div>
              <h2 className="text-lg font-bold text-slate-900">{activeTurn.question}</h2>
              <textarea
                rows={5}
                className="input-field"
                placeholder="Click 'Record Voice' to dictate or type your answer..."
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
              />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={toggleDictation} className={listening ? 'btn-danger' : 'btn-secondary'}>
                  {listening ? <><MicOff className="h-4 w-4" /> Stop Recording</> : <><Mic className="h-4 w-4" /> Record Voice</>}
                </button>
                <button type="button" onClick={submitAnswer} disabled={submitting} className="btn-primary">
                  <Send className="h-4 w-4" /> {submitting ? 'Evaluating...' : 'Submit & Evaluate'}
                </button>
              </div>
              {activeTurn.score != null && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
                  <strong>Score: {activeTurn.score}%</strong> — {activeTurn.feedback}
                </div>
              )}
            </div>

            <div className="card p-5">
              <h3 className="mb-3 text-sm font-bold text-slate-900">Session Questions</h3>
              <div className="space-y-2">
                {session.turns.map((t, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveIdx(i)}
                    className={`w-full rounded-lg border p-3 text-left text-xs transition ${
                      i === activeIdx ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex justify-between font-semibold text-slate-800">
                      <span>Q{i + 1}</span>
                      <span>{t.score != null ? `${t.score}%` : 'Pending'}</span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-slate-600">{t.question}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {summary && (
          <div className="card space-y-4 p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold uppercase text-brand-600">Interview Complete</div>
                <h2 className="text-3xl font-extrabold text-slate-900">
                  {summary.overall_score != null ? `${summary.overall_score}%` : 'No Scored Turns'}
                </h2>
              </div>
              <button onClick={() => setSummary(null)} className="btn-secondary">New Session</button>
            </div>
            <p className="text-sm text-slate-600">{summary.feedback_summary}</p>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

import { useState } from 'react';
import { Bot, Send } from 'lucide-react';
import { api } from '../../api/client';
import { DashboardLayout } from '../../components/Layout';

export function CareerAssistantPage() {
  const [messages, setMessages] = useState([
    { role: 'assistant', text: 'Hi! Ask me anything about career planning, resume tips, interview prep (STAR method), skill roadmaps, or job search strategy.' },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setInput('');
    setBusy(true);
    try {
      const { data } = await api.post('/assistant/chat', { message: text });
      setMessages((prev) => [...prev, { role: 'assistant', text: data.reply, mode: data.mode }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', text: `Error: ${err.message}` }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardLayout title="AI Career Assistant" subtitle="Career guidance, resume feedback, interview coaching & skill advice">
      <div className="card mx-auto flex h-[620px] max-w-4xl flex-col overflow-hidden">
        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-brand-600 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-800'
                }`}
              >
                {m.role === 'assistant' && <Bot className="mb-1 inline h-4 w-4 text-brand-600 mr-1.5" />}
                {m.text}
                {m.mode && <div className="mt-1 text-[10px] opacity-60">Source: {m.mode}</div>}
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={send} className="flex gap-2 border-t border-slate-200 bg-white p-4">
          <input
            className="input-field"
            placeholder="Ask about resume ATS tips, DSA roadmap, HR interview answers..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button type="submit" disabled={busy} className="btn-primary">
            <Send className="h-4 w-4" /> Send
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}

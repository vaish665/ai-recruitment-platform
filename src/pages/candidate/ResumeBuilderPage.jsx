import { useState } from 'react';
import { Download, Sparkles } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/Layout';

export function ResumeBuilderPage() {
  const { user, notify } = useAuth();
  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    email: user?.email || '',
    phone: '',
    location: 'India',
    target_role: 'Full-Stack Developer',
    summary: '',
    skills: 'Python, FastAPI, React, Tailwind CSS, PostgreSQL',
    education: 'B.Tech Computer Science Engineering (2022–2026)',
    experience: 'Built full-stack REST APIs with FastAPI and PostgreSQL\nImplemented responsive dashboards in React and Tailwind',
    projects: 'SmartRecruit AI — AI-powered recruitment & live job platform',
  });
  const [markdown, setMarkdown] = useState('');
  const [busy, setBusy] = useState(false);

  const generate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post('/resumes/build', {
        full_name: form.full_name,
        email: form.email,
        phone: form.phone,
        location: form.location,
        target_role: form.target_role,
        summary: form.summary,
        skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
        education: form.education,
        experience_bullets: form.experience.split('\n').filter(Boolean),
        projects: form.projects.split('\n').filter(Boolean),
      });
      setMarkdown(data.markdown);
      notify(`Resume generated (${data.mode}).`);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const downloadFile = () => {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(form.full_name || 'resume').replace(/\s+/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout title="AI Resume Builder" subtitle="Review, edit, and download an ATS-friendly improved resume">
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={generate} className="card space-y-3.5 p-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label-text">Full Name</label><input required className="input-field" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
            <div><label className="label-text">Email</label><input required className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div><label className="label-text">Target Role</label><input required className="input-field" value={form.target_role} onChange={(e) => setForm({ ...form, target_role: e.target.value })} /></div>
            <div><label className="label-text">Location</label><input className="input-field" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
          </div>
          <div><label className="label-text">Skills (comma-separated)</label><input className="input-field" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} /></div>
          <div><label className="label-text">Education</label><input className="input-field" value={form.education} onChange={(e) => setForm({ ...form, education: e.target.value })} /></div>
          <div><label className="label-text">Experience Bullets (one per line)</label><textarea rows={3} className="input-field" value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })} /></div>
          <div><label className="label-text">Projects (one per line)</label><textarea rows={3} className="input-field" value={form.projects} onChange={(e) => setForm({ ...form, projects: e.target.value })} /></div>
          <button type="submit" disabled={busy} className="btn-primary w-full"><Sparkles className="h-4 w-4" /> {busy ? 'Generating...' : 'Generate Improved Resume'}</button>
        </form>

        <div className="card flex flex-col p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Editable Output</h2>
            {markdown && (
              <button onClick={downloadFile} className="btn-secondary px-3 py-1.5 text-xs">
                <Download className="h-3.5 w-3.5" /> Download .md
              </button>
            )}
          </div>
          <textarea
            rows={18}
            className="input-field flex-1 font-mono text-xs leading-relaxed"
            placeholder="Generated ATS-friendly resume will appear here — edit freely before downloading."
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
          />
        </div>
      </div>
    </DashboardLayout>
  );
}

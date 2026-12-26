import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PlusCircle } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/Layout';

export function CreateJobPage() {
  const { notify } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '',
    company: '',
    location: 'Bengaluru, India',
    work_mode: 'hybrid',
    job_type: 'Full-time',
    experience_level: 'Fresher',
    salary_display: '',
    skillsText: 'Python, React, SQL',
    description: '',
    apply_url: 'https://example.com/careers',
  });
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/recruiters/jobs', {
        title: form.title,
        company: form.company,
        location: form.location,
        work_mode: form.work_mode,
        job_type: form.job_type,
        experience_level: form.experience_level,
        salary_display: form.salary_display || null,
        required_skills: form.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        description: form.description,
        apply_url: form.apply_url,
      });
      notify('Verified manual job listing published!');
      navigate('/recruiter/jobs');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardLayout title="Create Job Posting" subtitle="Publish a recruiter-verified manual listing">
      <form onSubmit={handleSubmit} className="card mx-auto max-w-3xl space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label-text">Job Title *</label><input required className="input-field" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Junior Full-Stack Developer" /></div>
          <div><label className="label-text">Company Name</label><input className="input-field" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="Leave blank for profile company" /></div>
          <div><label className="label-text">Location *</label><input required className="input-field" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
          <div><label className="label-text">Work Mode</label><select className="input-field" value={form.work_mode} onChange={(e) => setForm({ ...form, work_mode: e.target.value })}><option value="remote">Remote</option><option value="hybrid">Hybrid</option><option value="onsite">On-site</option></select></div>
          <div><label className="label-text">Job Type</label><select className="input-field" value={form.job_type} onChange={(e) => setForm({ ...form, job_type: e.target.value })}><option>Full-time</option><option>Internship</option><option>Contract</option><option>Part-time</option></select></div>
          <div><label className="label-text">Experience Level</label><select className="input-field" value={form.experience_level} onChange={(e) => setForm({ ...form, experience_level: e.target.value })}><option>Fresher</option><option>Internship</option><option>Mid</option><option>Senior</option><option>Experienced</option></select></div>
          <div><label className="label-text">Salary Display (optional)</label><input className="input-field" value={form.salary_display} onChange={(e) => setForm({ ...form, salary_display: e.target.value })} placeholder="INR 6L – 10L LPA" /></div>
          <div><label className="label-text">Official Application URL *</label><input required type="url" className="input-field" value={form.apply_url} onChange={(e) => setForm({ ...form, apply_url: e.target.value })} /></div>
        </div>
        <div><label className="label-text">Required Skills (comma-separated)</label><input className="input-field" value={form.skillsText} onChange={(e) => setForm({ ...form, skillsText: e.target.value })} /></div>
        <div><label className="label-text">Job Description *</label><textarea required minLength={10} rows={5} className="input-field" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        <button type="submit" disabled={busy} className="btn-primary">
          <PlusCircle className="h-4 w-4" /> {busy ? 'Publishing...' : 'Publish Job Listing'}
        </button>
      </form>
    </DashboardLayout>
  );
}

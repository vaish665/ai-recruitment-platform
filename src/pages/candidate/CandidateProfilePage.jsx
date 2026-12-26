import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/Layout';

export function CandidateProfilePage() {
  const { notify, refreshUser } = useAuth();
  const [form, setForm] = useState({
    full_name: '',
    education: '',
    experience_years: 0,
    experience_summary: '',
    location: 'India',
    preferred_role: '',
    phone: '',
    bio: '',
    skillsText: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/candidates/me').then(({ data }) => {
      setForm({
        full_name: data.full_name || '',
        education: data.education || '',
        experience_years: data.experience_years || 0,
        experience_summary: data.experience_summary || '',
        location: data.location || 'India',
        preferred_role: data.preferred_role || '',
        phone: data.phone || '',
        bio: data.bio || '',
        skillsText: (data.skills || []).join(', '),
      });
    });
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/candidates/me', {
        full_name: form.full_name,
        education: form.education,
        experience_years: Number(form.experience_years) || 0,
        experience_summary: form.experience_summary,
        location: form.location,
        preferred_role: form.preferred_role,
        phone: form.phone,
        bio: form.bio,
        skills: form.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
      });
      await refreshUser();
      notify('Profile updated!');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Candidate Profile" subtitle="Keep your skills and preferred role current for smart job recommendations">
      <form onSubmit={handleSave} className="card mx-auto max-w-3xl space-y-5 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-text">Full Name</label>
            <input className="input-field" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </div>
          <div>
            <label className="label-text">Phone</label>
            <input className="input-field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98765 43210" />
          </div>
          <div>
            <label className="label-text">Preferred Job Role</label>
            <input className="input-field" value={form.preferred_role} onChange={(e) => setForm({ ...form, preferred_role: e.target.value })} placeholder="Full-Stack Developer" />
          </div>
          <div>
            <label className="label-text">Location</label>
            <input className="input-field" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Hyderabad, India" />
          </div>
          <div>
            <label className="label-text">Education</label>
            <input className="input-field" value={form.education} onChange={(e) => setForm({ ...form, education: e.target.value })} placeholder="B.Tech CSE, 2026" />
          </div>
          <div>
            <label className="label-text">Experience (Years)</label>
            <input type="number" min={0} max={40} className="input-field" value={form.experience_years} onChange={(e) => setForm({ ...form, experience_years: e.target.value })} />
          </div>
        </div>
        <div>
          <label className="label-text">Technical Skills (comma-separated)</label>
          <input className="input-field" value={form.skillsText} onChange={(e) => setForm({ ...form, skillsText: e.target.value })} placeholder="Python, React, FastAPI, PostgreSQL, Docker" />
        </div>
        <div>
          <label className="label-text">Experience Summary</label>
          <textarea rows={3} className="input-field" value={form.experience_summary} onChange={(e) => setForm({ ...form, experience_summary: e.target.value })} />
        </div>
        <div>
          <label className="label-text">Short Bio</label>
          <textarea rows={2} className="input-field" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
        </div>
        <button type="submit" disabled={saving} className="btn-primary">
          <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </DashboardLayout>
  );
}

import { useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function JobModal({ isOpen, onClose }) {
  const { addJob } = useApp();
  const [form, setForm] = useState({
    title: '',
    department: 'Engineering',
    location: 'Remote',
    workType: 'Remote',
    salary: '$120k – $150k',
    minYears: 3,
    skillsInput: 'React, TypeScript, Node.js',
    description: '',
  });

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;

    const requiredSkills = form.skillsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    addJob({
      title: form.title.trim(),
      department: form.department,
      location: form.location.trim() || 'Remote',
      workType: form.workType,
      salary: form.salary.trim() || 'Competitive',
      minYears: Number(form.minYears) || 0,
      requiredSkills: requiredSkills.length ? requiredSkills : ['Communication'],
      description:
        form.description.trim() ||
        'Collaborate across product and engineering to deliver high-impact customer experiences.',
      status: 'Open',
    });

    setForm({
      title: '',
      department: 'Engineering',
      location: 'Remote',
      workType: 'Remote',
      salary: '$120k – $150k',
      minYears: 3,
      skillsInput: 'React, TypeScript, Node.js',
      description: '',
    });
    onClose();
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h3 className="modal-title">Create Job Posting</h3>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="field">
              <label className="field-label" htmlFor="job-title">Job Title *</label>
              <input
                id="job-title"
                required
                className="input"
                placeholder="e.g., Senior Backend Engineer"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>

            <div className="form-row">
              <div className="field">
                <label className="field-label" htmlFor="job-dept">Department</label>
                <select
                  id="job-dept"
                  className="select"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                >
                  <option>Engineering</option>
                  <option>AI & Data</option>
                  <option>Design</option>
                  <option>Product</option>
                  <option>People & Talent</option>
                  <option>Sales & Marketing</option>
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="job-worktype">Work Mode</label>
                <select
                  id="job-worktype"
                  className="select"
                  value={form.workType}
                  onChange={(e) => setForm({ ...form, workType: e.target.value })}
                >
                  <option>Remote</option>
                  <option>Hybrid</option>
                  <option>On-site</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="field">
                <label className="field-label" htmlFor="job-loc">Location</label>
                <input
                  id="job-loc"
                  className="input"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="job-salary">Compensation Range</label>
                <input
                  id="job-salary"
                  className="input"
                  value={form.salary}
                  onChange={(e) => setForm({ ...form, salary: e.target.value })}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="field">
                <label className="field-label" htmlFor="job-skills">Required Skills (comma-separated)</label>
                <input
                  id="job-skills"
                  className="input"
                  value={form.skillsInput}
                  onChange={(e) => setForm({ ...form, skillsInput: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="job-years">Minimum Experience (years)</label>
                <input
                  id="job-years"
                  type="number"
                  min={0}
                  max={20}
                  className="input"
                  value={form.minYears}
                  onChange={(e) => setForm({ ...form, minYears: e.target.value })}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="job-desc">Role Summary</label>
              <textarea
                id="job-desc"
                className="textarea"
                placeholder="Outline core responsibilities, team context, and ideal background..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Publish Role
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

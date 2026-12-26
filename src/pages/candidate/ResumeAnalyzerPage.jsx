import { useState } from 'react';
import { Check, FileSearch, Minus, Sparkles, Upload } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { DashboardLayout } from '../../components/Layout';

export function ResumeAnalyzerPage() {
  const { notify } = useAuth();
  const [resumeText, setResumeText] = useState('');
  const [jdText, setJdText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [uploadInfo, setUploadInfo] = useState(null);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const { data } = await api.post('/resumes/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUploadInfo(data);
      setResumeText(data.raw_text_preview || '');
      notify(`PDF parsed! Extracted ${data.extracted_skills?.length || 0} skills.`);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (!jdText.trim()) return notify('Please paste a job description.', 'error');
    setAnalyzing(true);
    try {
      const { data } = await api.post('/resumes/analyze-text', {
        job_description: jdText,
        resume_text_override: resumeText || undefined,
      });
      setResult(data);
      notify('Resume analysis complete!');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <DashboardLayout title="AI Resume Analyzer" subtitle="PyMuPDF text extraction, NLP skill parsing & TF-IDF job matching">
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleAnalyze} className="card space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">1. Upload PDF or Paste Resume</h2>
            <label className="btn-secondary cursor-pointer px-3 py-1.5 text-xs">
              <Upload className="h-3.5 w-3.5" /> {uploading ? 'Extracting PDF...' : 'Upload PDF (max 5MB)'}
              <input type="file" accept=".pdf,application/pdf" className="hidden" onChange={handleUpload} />
            </label>
          </div>
          {uploadInfo && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              Uploaded <strong>{uploadInfo.original_filename}</strong> — extracted {uploadInfo.extracted_skills?.length || 0} skills into your profile.
            </div>
          )}
          <textarea rows={7} className="input-field" placeholder="Paste resume text here (or upload a PDF above)..." value={resumeText} onChange={(e) => setResumeText(e.target.value)} />
          <div>
            <label className="label-text">Target Job Description *</label>
            <textarea rows={6} required className="input-field" placeholder="Paste job description and required skills..." value={jdText} onChange={(e) => setJdText(e.target.value)} />
          </div>
          <button type="submit" disabled={analyzing} className="btn-primary w-full py-2.5">
            <Sparkles className="h-4 w-4" /> {analyzing ? 'Analyzing...' : 'Analyze Match & Skill Gaps'}
          </button>
        </form>

        <div className="card p-6">
          <h2 className="text-base font-bold text-slate-900">2. NLP Match Report</h2>
          {!result ? (
            <div className="py-16 text-center text-sm text-slate-500">
              <FileSearch className="mx-auto mb-3 h-10 w-10 text-slate-300" />
              Run an analysis to view match percentage, extracted skills, missing keywords, and improvement suggestions.
            </div>
          ) : (
            <div className="mt-4 space-y-5">
              <div className="flex items-center justify-between rounded-xl bg-brand-50 p-4">
                <div>
                  <div className="text-xs font-bold uppercase text-brand-700">Resume–JD Match</div>
                  <div className="text-3xl font-extrabold text-brand-900">{result.match_percentage}%</div>
                  <div className="mt-1 text-xs text-brand-700">
                    Skills: {result.skill_coverage_pct}% · Text Similarity: {result.semantic_similarity_pct}%
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase text-slate-500">Matched Skills ({result.matched_skills.length})</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {result.matched_skills.map((s) => (
                    <span key={s} className="badge bg-emerald-50 text-emerald-700"><Check className="h-3 w-3" /> {s}</span>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase text-slate-500">Missing Job Skills ({result.missing_skills.length})</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {result.missing_skills.length ? result.missing_skills.map((s) => (
                    <span key={s} className="badge bg-rose-50 text-rose-700"><Minus className="h-3 w-3" /> {s}</span>
                  )) : <span className="text-xs text-emerald-700">All detected skills covered!</span>}
                </div>
              </div>

              {result.education?.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase text-slate-500">Detected Education</h3>
                  <ul className="mt-1 list-disc pl-5 text-xs text-slate-700">
                    {result.education.map((ed, i) => <li key={i}>{ed}</li>)}
                  </ul>
                </div>
              )}

              <div>
                <h3 className="text-xs font-bold uppercase text-slate-500">Improvement Suggestions</h3>
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-slate-700">
                  {result.suggestions.map((sg, i) => <li key={i}>{sg}</li>)}
                </ul>
              </div>
              <p className="text-[11px] text-slate-400">{result.engine_note}</p>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

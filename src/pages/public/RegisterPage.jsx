import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { UserPlus, AlertCircle } from 'lucide-react';
import { PublicNavbar } from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';

export function RegisterPage() {
  const [params] = useSearchParams();
  const { register } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState(params.get('role') === 'recruiter' ? 'recruiter' : 'candidate');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [preferredRole, setPreferredRole] = useState('');
  const [location, setLocation] = useState('India');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await register({
        full_name: fullName,
        email,
        password,
        role,
        company_name: companyName,
        preferred_role: preferredRole,
        location,
      });
      navigate(user.role === 'recruiter' ? '/recruiter/dashboard' : '/candidate/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <PublicNavbar />
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="card p-7">
          <h1 className="text-2xl font-extrabold text-slate-900">Create your account</h1>
          <p className="mt-1 text-sm text-slate-500">Choose your role to unlock the matching dashboard.</p>

          <div className="mt-5 grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1">
            {['candidate', 'recruiter'].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={`rounded-md py-2 text-sm font-semibold capitalize transition ${
                  role === r ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="label-text">Full Name</label>
              <input required className="input-field" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Aarav Sharma" />
            </div>
            <div>
              <label className="label-text">Email</label>
              <input required type="email" className="input-field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="aarav@example.com" />
            </div>
            <div>
              <label className="label-text">Password (min 6 chars)</label>
              <input required minLength={6} type="password" className="input-field" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            {role === 'recruiter' ? (
              <div>
                <label className="label-text">Company Name</label>
                <input required className="input-field" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Acme Software India" />
              </div>
            ) : (
              <div>
                <label className="label-text">Preferred Job Role</label>
                <input className="input-field" value={preferredRole} onChange={(e) => setPreferredRole(e.target.value)} placeholder="Software Developer / ML Engineer" />
              </div>
            )}
            <div>
              <label className="label-text">Location</label>
              <input className="input-field" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Bengaluru, India" />
            </div>
            <button type="submit" disabled={busy} className="btn-primary w-full py-2.5">
              <UserPlus className="h-4 w-4" /> {busy ? 'Creating account...' : `Register as ${role}`}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-600">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-brand-600 hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        background: '#f7f8fb',
      }}
    >
      <div className="card empty-state" style={{ maxWidth: 440, width: '100%' }}>
        <div className="empty-state-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
          <Compass size={24} />
        </div>
        <h3 style={{ fontSize: 22 }}>Page not found</h3>
        <p>The page you are looking for does not exist or has been moved.</p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
          <Link to="/" className="btn btn-secondary">
            <ArrowLeft size={15} /> Home
          </Link>
          <Link to="/dashboard" className="btn btn-primary">
            Open Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

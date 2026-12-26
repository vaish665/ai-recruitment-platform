import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();
  if (!toasts.length) return null;

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'danger'
            ? AlertTriangle
            : toast.tone === 'info'
            ? Info
            : CheckCircle2;
        const iconColor =
          toast.tone === 'danger'
            ? '#fb7185'
            : toast.tone === 'info'
            ? '#a5b4fc'
            : '#34d399';
        return (
          <div key={toast.id} className={`toast toast-${toast.tone || 'success'}`}>
            <Icon size={17} color={iconColor} style={{ flexShrink: 0, marginTop: 1 }} />
            <span style={{ flex: 1 }}>{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              style={{
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                padding: 0,
                display: 'inline-flex',
              }}
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

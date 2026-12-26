export function ScoreRing({ score = 0, size = 48, strokeWidth = 4.5 }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  let color = '#e11d48';
  if (clamped >= 85) color = '#059669';
  else if (clamped >= 70) color = '#d97706';

  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
      title={`AI Match Score: ${clamped}%`}
    >
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e5e7eb"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.45s ease' }}
        />
      </svg>
      <span
        className="tabular"
        style={{
          position: 'absolute',
          fontSize: size >= 64 ? 19 : size >= 46 ? 12.5 : 10.5,
          fontWeight: 800,
          color: '#0f172a',
        }}
      >
        {clamped}%
      </span>
    </div>
  );
}

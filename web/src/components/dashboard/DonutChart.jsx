import { useId } from 'react';

export default function DonutChart({ percent = 0, label, color }) {
  const id = useId();
  const R = 42;
  const STROKE = 7;
  const C = 2 * Math.PI * R;
  const filled = (percent / 100) * C;
  const empty = C - filled;

  const resolvedColor = color ?? (percent >= 80 ? '#30D158' : percent >= 60 ? '#FF9F0A' : '#FF453A');

  return (
    <div className="flex flex-col items-center justify-center gap-2" style={{ paddingTop: 8, paddingBottom: 4 }}>
      <div className="relative" style={{ width: 100, height: 100 }}>
        <svg viewBox="0 0 100 100" width={100} height={100}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={resolvedColor} stopOpacity="1" />
              <stop offset="100%" stopColor={resolvedColor} stopOpacity="0.7" />
            </linearGradient>
          </defs>
          {/* Track */}
          <circle
            cx="50" cy="50" r={R}
            fill="none"
            stroke="#FFFFFF0A"
            strokeWidth={STROKE}
          />
          {/* Progress */}
          <circle
            cx="50" cy="50" r={R}
            fill="none"
            stroke={`url(#${id})`}
            strokeWidth={STROKE}
            strokeDasharray={`${filled} ${empty}`}
            strokeLinecap="round"
            transform="rotate(-90 50 50)"
            style={{ transition: 'stroke-dasharray 0.6s ease' }}
          />
        </svg>
        {/* Center text */}
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{ color: resolvedColor }}
        >
          <span className="text-xl font-bold" style={{ fontFeatureSettings: '"tnum"' }}>
            {percent}%
          </span>
        </div>
      </div>
      {label && (
        <span className="text-xs text-center" style={{ color: '#86868B' }}>{label}</span>
      )}
    </div>
  );
}

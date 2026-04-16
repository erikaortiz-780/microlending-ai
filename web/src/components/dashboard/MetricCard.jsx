const CARD_STYLE = {
  background: '#13131A',
  border: '1px solid #FFFFFF10',
  borderRadius: 16,
  padding: '20px',
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  transition: 'border-color 0.2s',
  position: 'relative',
  overflow: 'hidden',
};

function DeltaPill({ value, label, reverse = false }) {
  if (value == null || value === 0) return null;
  const isPositive = value > 0;
  const isGood = reverse ? !isPositive : isPositive;
  const color = isGood ? '#30D158' : '#FF453A';
  const arrow = isPositive ? '↑' : '↓';
  const display = typeof value === 'number' && Math.abs(value) < 1000
    ? Math.abs(value).toLocaleString()
    : `$${Math.abs(Math.round(value)).toLocaleString()}`;
  return (
    <span style={{ color, fontSize: 11, whiteSpace: 'nowrap', fontWeight: 500 }}>
      {arrow}{display} {label}
    </span>
  );
}

function GoalBar({ current, goal }) {
  const pct = Math.min(100, Math.round((current / goal) * 100));
  const color = pct >= 80 ? '#30D158' : pct >= 50 ? '#FF9F0A' : '#FF453A';
  return (
    <div className="flex flex-col gap-1">
      <div className="w-full h-1 rounded-full" style={{ background: '#FFFFFF10' }}>
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color, transition: 'width 0.6s ease' }} />
      </div>
      <div className="flex justify-between items-center">
        <span className="text-xs" style={{ color: '#86868B' }}>
          {typeof current === 'number' ? current.toLocaleString() : current} of {goal.toLocaleString()}
        </span>
        <span className="text-xs font-medium" style={{ color }}>{pct}% there</span>
      </div>
    </div>
  );
}

function SkeletonLine({ w = '100%', h = 10, rounded = 6, style }) {
  return (
    <div
      className="animate-pulse"
      style={{ width: w, height: h, borderRadius: rounded, background: '#FFFFFF08', ...style }}
    />
  );
}

export function CardSkeleton() {
  return (
    <div style={CARD_STYLE}>
      <SkeletonLine w="50%" h={8} />
      <SkeletonLine w="35%" h={6} />
      <SkeletonLine w="40%" h={32} />
      <SkeletonLine h={1} />
      <SkeletonLine h={56} />
      <div style={{ display: 'flex', gap: 8 }}>
        <SkeletonLine w="30%" h={14} rounded={8} />
        <SkeletonLine w="30%" h={14} rounded={8} />
        <SkeletonLine w="30%" h={14} rounded={8} />
      </div>
    </div>
  );
}

export default function MetricCard({
  title,
  subtitle,
  current,
  goal,
  statusColor,
  deltaPills,      // { wow, mom, ytd } — raw delta numbers
  reverseDeltas,   // true for metrics where lower is better (NSF, PAR)
  interpretation,  // one-line string computed in Dashboard
  children,
  error,
  onRetry,
  placeholder,
}) {
  if (error) {
    return (
      <div style={{ ...CARD_STYLE, borderColor: '#FF453A44' }} className="flex flex-col items-center justify-center gap-3 min-h-[180px]">
        <span className="text-xs" style={{ color: '#FF453A' }}>Unable to load</span>
        <button
          onClick={(e) => { e.stopPropagation(); onRetry?.(); }}
          className="text-xs px-3 py-1.5 rounded-lg font-medium"
          style={{ background: '#FF453A18', color: '#FF453A' }}
        >
          Retry
        </button>
      </div>
    );
  }

  if (placeholder) {
    return (
      <div style={{ ...CARD_STYLE, border: '1px dashed #FFFFFF18', cursor: 'default' }}>
        <div className="text-xs font-semibold uppercase tracking-widest" style={{ color: '#86868B' }}>{title}</div>
        {subtitle && <div className="text-xs italic" style={{ color: '#86868B', opacity: 0.7 }}>{subtitle}</div>}
        <div className="flex-1 flex flex-col items-center justify-center gap-2 py-8">
          <span className="text-xs" style={{ color: '#86868B', textAlign: 'center' }}>{placeholder}</span>
        </div>
      </div>
    );
  }

  const hasDeltaPills = deltaPills && (deltaPills.wow != null || deltaPills.mom != null || deltaPills.ytd != null);

  return (
    <div
      style={CARD_STYLE}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#FFFFFF22'; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#FFFFFF10'; }}
    >
      {/* Header */}
      <div className="flex flex-col gap-0.5">
        <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: '#86868B' }}>{title}</span>
        {subtitle && <span className="text-xs italic" style={{ color: '#86868B', opacity: 0.7 }}>{subtitle}</span>}
      </div>

      {/* Value */}
      {current != null && (
        <span className="text-3xl font-bold tabular-nums" style={{ color: statusColor ?? '#F5F5F7', lineHeight: 1 }}>
          {typeof current === 'string' ? current : current.toLocaleString()}
        </span>
      )}

      {/* Goal bar */}
      {goal != null && current != null && typeof current === 'number' && (
        <GoalBar current={current} goal={goal} />
      )}

      {/* Chart */}
      {children && <div style={{ marginTop: 4 }}>{children}</div>}

      {/* Delta pills */}
      {hasDeltaPills && (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 2 }}>
          <DeltaPill value={deltaPills.wow} label="this week" reverse={reverseDeltas} />
          <DeltaPill value={deltaPills.mom} label="this month" reverse={reverseDeltas} />
          <DeltaPill value={deltaPills.ytd} label="this year" reverse={reverseDeltas} />
        </div>
      )}

      {/* Interpretation line */}
      {interpretation && (
        <p className="text-xs" style={{ color: '#86868B', marginTop: 2 }}>{interpretation}</p>
      )}
    </div>
  );
}

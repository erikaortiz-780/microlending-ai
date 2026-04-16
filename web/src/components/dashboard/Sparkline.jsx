import { useState, useRef, useId } from 'react';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function smoothPath(pts) {
  if (!pts.length) return '';
  if (pts.length === 1) return `M${pts[0].x},${pts[0].y}`;
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1];
    const c = pts[i];
    const cpx = p.x + (c.x - p.x) * 0.5;
    d += ` C${cpx},${p.y} ${cpx},${c.y} ${c.x},${c.y}`;
  }
  return d;
}

export default function Sparkline({
  data = [],
  valueKey = 'count',
  color = '#1B4F8A',
  goal,
  height = 56,
  dateRange = 'all',
  formatValue,
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const svgRef = useRef(null);
  const gradId = useId();
  const W = 300;
  const H = height;
  const PAD = { t: 6, b: 6, l: 2, r: 2 };

  // Filter by date range
  const now = new Date();
  const filtered = data.filter((d) => {
    if (!d.year || !d.month) return false;
    if (dateRange === 'thisYear') return d.year === now.getFullYear();
    if (dateRange === 'last12') {
      const itemDate = new Date(d.year, d.month - 1);
      const cutoff = new Date(now.getFullYear(), now.getMonth() - 11);
      return itemDate >= cutoff;
    }
    return true;
  });

  const vals = filtered.map((d) => Number(d[valueKey] ?? d.cumulative ?? 0));
  const minVal = vals.length ? Math.min(...vals) : 0;
  const maxVal = vals.length ? Math.max(...vals) : 1;
  const range = maxVal - minVal || 1;

  const toX = (i) => PAD.l + (i / Math.max(filtered.length - 1, 1)) * (W - PAD.l - PAD.r);
  const toY = (v) => PAD.t + ((1 - (v - minVal) / range) * (H - PAD.t - PAD.b));

  const pts = filtered.map((d, i) => ({
    x: toX(i),
    y: toY(Number(d[valueKey] ?? d.cumulative ?? 0)),
    raw: d,
  }));

  const linePath = smoothPath(pts);
  const areaPath = pts.length > 1
    ? linePath + ` L${pts[pts.length - 1].x},${H} L${pts[0].x},${H} Z`
    : '';

  const goalY = goal != null ? toY(goal) : null;
  const hovered = hoveredIdx != null ? pts[hoveredIdx] : null;
  const hoveredData = hoveredIdx != null ? filtered[hoveredIdx] : null;

  const handleMouseMove = (e) => {
    if (!svgRef.current || !pts.length) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const idx = Math.round((x / W) * (pts.length - 1));
    setHoveredIdx(Math.max(0, Math.min(pts.length - 1, idx)));
  };

  const fmtVal = formatValue ?? ((v) => Math.round(v).toLocaleString());
  const fmtDate = (d) => d ? `${MONTHS[(d.month ?? 1) - 1]} ${d.year ?? ''}` : '';

  if (!filtered.length) {
    return (
      <div style={{ height }} className="flex items-center justify-center">
        <span className="text-xs text-just-subtle opacity-50">No trend data</span>
      </div>
    );
  }

  return (
    <div className="relative" style={{ height: H + 24 }}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        height={H}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoveredIdx(null)}
        style={{ display: 'block', cursor: 'crosshair' }}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.25" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>

        {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
        {linePath && (
          <path d={linePath} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
        )}

        {/* Goal line */}
        {goalY != null && goalY >= PAD.t && goalY <= H - PAD.b && (
          <line
            x1={PAD.l} y1={goalY} x2={W - PAD.r} y2={goalY}
            stroke={color} strokeWidth="1" strokeDasharray="4,4" opacity="0.5"
          />
        )}

        {/* Hover dot */}
        {hovered && (
          <circle cx={hovered.x} cy={hovered.y} r="3" fill={color} stroke="#0A0A0F" strokeWidth="1.5" />
        )}

        {/* Vertical hover line */}
        {hovered && (
          <line x1={hovered.x} y1={PAD.t} x2={hovered.x} y2={H - PAD.b}
            stroke="#FFFFFF" strokeWidth="0.5" opacity="0.2" />
        )}
      </svg>

      {/* Tooltip */}
      {hovered && hoveredData && (
        <div
          className="absolute text-xs pointer-events-none z-10 px-2 py-1 rounded-lg"
          style={{
            background: '#1C1C24',
            border: '1px solid #FFFFFF18',
            color: '#F5F5F7',
            bottom: 0,
            left: Math.min(Math.max(0, (hovered.x / W) * 100 - 15), 65) + '%',
            whiteSpace: 'nowrap',
          }}
        >
          <div className="font-medium">{fmtDate(hoveredData)}</div>
          <div style={{ color }}>{fmtVal(Number(hoveredData[valueKey] ?? hoveredData.cumulative ?? 0))}</div>
          {goal != null && (
            <div className="opacity-60">
              {Math.round((Number(hoveredData[valueKey] ?? hoveredData.cumulative ?? 0) / goal) * 100)}% of goal
            </div>
          )}
        </div>
      )}
    </div>
  );
}

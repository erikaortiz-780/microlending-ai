import { useState } from 'react';

const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export default function BarChart({ data = [], valueKey = 'count', monthlyGoal, color = '#1B4F8A', height = 72 }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const W = 300;
  const H = height;
  const PAD = { t: 6, b: 18, l: 2, r: 2 };

  const vals = data.map((d) => Number(d[valueKey] ?? 0));
  const maxVal = Math.max(...vals, monthlyGoal ?? 0, 1);
  const innerH = H - PAD.t - PAD.b;

  const barW = data.length > 0 ? (W - PAD.l - PAD.r) / data.length : 0;
  const gap = barW * 0.2;

  const toBarH = (v) => Math.max(2, (v / maxVal) * innerH);
  const goalY = monthlyGoal != null ? PAD.t + innerH - (monthlyGoal / maxVal) * innerH : null;

  if (!data.length) {
    return (
      <div style={{ height: H }} className="flex items-center justify-center">
        <span className="text-xs opacity-40" style={{ color: '#86868B' }}>No data this year</span>
      </div>
    );
  }

  return (
    <div className="relative" style={{ height: H }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        height={H}
        style={{ display: 'block', overflow: 'visible' }}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        {/* Monthly goal line */}
        {goalY != null && (
          <line
            x1={PAD.l} y1={goalY} x2={W - PAD.r} y2={goalY}
            stroke={color} strokeWidth="1" strokeDasharray="3,3" opacity="0.5"
          />
        )}

        {data.map((d, i) => {
          const val = Number(d[valueKey] ?? 0);
          const bH = toBarH(val);
          const x = PAD.l + i * barW + gap / 2;
          const y = PAD.t + innerH - bH;
          const w = barW - gap;
          const isHovered = hoveredIdx === i;
          const nowYear = new Date().getFullYear();
          const nowMonth = new Date().getMonth() + 1;
          const isCurrent = d.year === nowYear && d.month === nowMonth;

          return (
            <g key={i} onMouseEnter={() => setHoveredIdx(i)}>
              <rect
                x={x} y={y} width={w} height={bH}
                rx="2"
                fill={isHovered || isCurrent ? color : color + '70'}
                style={{ transition: 'fill 0.15s' }}
              />
              <text
                x={x + w / 2} y={H - 3}
                textAnchor="middle"
                fontSize="7"
                fill="#86868B"
              >
                {MONTHS[(d.month ?? 1) - 1]}
              </text>
            </g>
          );
        })}

        {/* Hover tooltip rect */}
        {hoveredIdx != null && data[hoveredIdx] && (() => {
          const d = data[hoveredIdx];
          const val = Number(d[valueKey] ?? 0);
          const x = PAD.l + hoveredIdx * barW + gap / 2;
          return (
            <text
              x={Math.min(x + barW / 2, W - 40)}
              y={PAD.t + innerH - toBarH(val) - 4}
              textAnchor="middle"
              fontSize="8"
              fill="#F5F5F7"
              fontWeight="500"
            >
              ${Math.round(val).toLocaleString()}
            </text>
          );
        })()}
      </svg>
    </div>
  );
}

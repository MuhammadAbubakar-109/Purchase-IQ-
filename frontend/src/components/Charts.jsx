import React from "react";

// Small hand-made SVG charts (no chart library needed).
const W = 560, H = 320, M = { top: 16, right: 18, bottom: 44, left: 56 };
const innerW = W - M.left - M.right, innerH = H - M.top - M.bottom;

const niceTicks = (min, max, count = 5) => Array.from({ length: count + 1 }, (_, i) => min + ((max - min) * i) / count);
const fmt = (v) => (Math.abs(v) >= 10000 ? `${Math.round(v / 1000)}k` : Math.abs(v) >= 100 ? Math.round(v) : Number(v.toFixed(2)));

function Axes({ xTicks, yTicks, sx, sy, xTitle, yTitle }) {
  return (
    <g className="axes">
      {yTicks.map((t) => (
        <g key={`y${t}`}>
          <line x1={M.left} x2={W - M.right} y1={sy(t)} y2={sy(t)} className="grid" />
          <text x={M.left - 8} y={sy(t) + 4} textAnchor="end" className="tick">{fmt(t)}</text>
        </g>
      ))}
      {xTicks.map((t) => <text key={`x${t}`} x={sx(t)} y={H - M.bottom + 18} textAnchor="middle" className="tick">{fmt(t)}</text>)}
      <line x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} className="axis" />
      <line x1={M.left} x2={M.left} y1={M.top} y2={H - M.bottom} className="axis" />
      {xTitle && <text x={M.left + innerW / 2} y={H - 6} textAnchor="middle" className="axis-title">{xTitle}</text>}
      {yTitle && <text transform={`translate(14 ${M.top + innerH / 2}) rotate(-90)`} textAnchor="middle" className="axis-title">{yTitle}</text>}
    </g>
  );
}

// series: [{ name, color, x: [], y: [], dashed }]
export function LineChart({ series, xTitle, yTitle, xMin, xMax, yMin, yMax, diagonal = false, area = false, markers = false }) {
  const xs = series.flatMap((s) => s.x), ys = series.flatMap((s) => s.y);
  const x0 = xMin ?? Math.min(...xs), x1 = xMax ?? Math.max(...xs);
  const y0 = yMin ?? Math.min(0, ...ys), y1 = yMax ?? (Math.max(...ys) * 1.05 || 1);
  const sx = (v) => M.left + ((v - x0) / (x1 - x0 || 1)) * innerW;
  const sy = (v) => M.top + innerH - ((v - y0) / (y1 - y0 || 1)) * innerH;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={yTitle || "line chart"}>
        <Axes xTicks={niceTicks(x0, x1)} yTicks={niceTicks(y0, y1)} sx={sx} sy={sy} xTitle={xTitle} yTitle={yTitle} />
        {diagonal && <line x1={sx(x0)} y1={sy(y0)} x2={sx(x1)} y2={sy(y1)} className="diagonal" />}
        {series.map((s) => {
          const path = s.x.map((x, i) => `${i ? "L" : "M"}${sx(x).toFixed(1)},${sy(s.y[i]).toFixed(1)}`).join(" ");
          return (
            <g key={s.name}>
              {area && <path d={`${path} L${sx(s.x[s.x.length - 1])},${sy(y0)} L${sx(s.x[0])},${sy(y0)} Z`} fill={s.color} opacity="0.12" />}
              <path d={path} fill="none" stroke={s.color} strokeWidth="2.5" strokeDasharray={s.dashed ? "6 4" : undefined} strokeLinejoin="round" />
              {markers && s.x.map((x, i) => (
                <circle key={i} cx={sx(x)} cy={sy(s.y[i])} r="4" fill={s.color}><title>{`${s.name}: ${fmt(s.y[i])} at ${fmt(x)}`}</title></circle>
              ))}
            </g>
          );
        })}
      </svg>
      {series.length > 1 && (
        <div className="legend">{series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>)}</div>
      )}
    </div>
  );
}

// points: [[x, y, group]], colors by group; `highlight` = [x, y] draws a ring around one extra point.
export function Scatter({ points, colors, highlight, names }) {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const all = highlight ? [...xs, highlight[0]] : xs, allY = highlight ? [...ys, highlight[1]] : ys;
  const x0 = Math.floor(Math.min(...all)) - 0.5, x1 = Math.ceil(Math.max(...all)) + 0.5;
  const y0 = Math.floor(Math.min(...allY)) - 0.5, y1 = Math.ceil(Math.max(...allY)) + 0.5;
  const sx = (v) => M.left + ((v - x0) / (x1 - x0)) * innerW, sy = (v) => M.top + innerH - ((v - y0) / (y1 - y0)) * innerH;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Customer map">
        <Axes xTicks={niceTicks(x0, x1)} yTicks={niceTicks(y0, y1)} sx={sx} sy={sy} xTitle="Component 1" yTitle="Component 2" />
        {points.map((p, i) => <circle key={i} cx={sx(p[0])} cy={sy(p[1])} r="3.5" fill={colors[p[2] % colors.length]} opacity="0.55" />)}
        {highlight && (
          <g>
            <circle cx={sx(highlight[0])} cy={sy(highlight[1])} r="11" fill="none" stroke="var(--text)" strokeWidth="2.5" />
            <circle cx={sx(highlight[0])} cy={sy(highlight[1])} r="4" fill="var(--text)" />
            <text x={sx(highlight[0]) + 15} y={sy(highlight[1]) - 12} className="tick strong">This customer</text>
          </g>
        )}
      </svg>
      {names && <div className="legend">{names.map((n, i) => <span key={n}><i style={{ background: colors[i % colors.length] }} />{n}</span>)}</div>}
    </div>
  );
}

// 2x2 confusion matrix. matrix[row = actual][col = predicted]
export function ConfusionMatrix({ labels, matrix }) {
  const max = Math.max(...matrix.flat());
  const rowTotals = matrix.map((r) => r.reduce((a, b) => a + b, 0));
  const kinds = [["True negative", "True"], ["False positive", "False"], ["False negative", "False"], ["True positive", "True"]];
  return (
    <div className="cm">
      <div className="cm-corner" />
      <div className="cm-head">Predicted<br /><b>{labels[0]}</b></div>
      <div className="cm-head">Predicted<br /><b>{labels[1]}</b></div>
      {matrix.map((row, r) => (
        <React.Fragment key={r}>
          <div className="cm-side">Actual<br /><b>{labels[r]}</b></div>
          {row.map((value, c) => {
            const good = r === c;
            const alpha = 0.12 + 0.75 * (value / max);
            return (
              <div key={c} className={`cm-cell ${good ? "good" : "bad"}`} style={{ background: `color-mix(in srgb, ${good ? "var(--good)" : "var(--bad)"} ${Math.round(alpha * 100)}%, var(--surface))` }}>
                <div className="cm-count">{value.toLocaleString()}</div>
                <div className="cm-note">{kinds[r * 2 + c][0]} · {rowTotals[r] ? ((value / rowTotals[r]) * 100).toFixed(1) : 0}% of row</div>
              </div>
            );
          })}
        </React.Fragment>
      ))}
    </div>
  );
}

// Half-circle gauge for a probability with a marker for the model's cut-off.
export function Gauge({ value, threshold, positive }) {
  const R = 80, cx = 100, cy = 100;
  const point = (p, r = R) => [cx - r * Math.cos(Math.PI * p), cy - r * Math.sin(Math.PI * p)];
  const arc = (p) => { const [x, y] = point(p); return `M${cx - R},${cy} A${R},${R} 0 0 1 ${x.toFixed(2)},${y.toFixed(2)}`; };
  const [tx1, ty1] = point(threshold / 100, R - 12), [tx2, ty2] = point(threshold / 100, R + 12);
  return (
    <svg viewBox="0 0 200 125" className="gauge" role="img" aria-label={`Purchase probability ${value}%`}>
      <path d={`M${cx - R},${cy} A${R},${R} 0 0 1 ${cx + R},${cy}`} className="gauge-track" />
      <path d={arc(Math.max(0.001, value / 100))} className="gauge-fill" style={{ stroke: positive ? "var(--good)" : "var(--bad)" }} />
      <line x1={tx1} y1={ty1} x2={tx2} y2={ty2} className="gauge-cut" />
      <text x={cx} y={cy - 12} textAnchor="middle" className="gauge-value">{value.toFixed(1)}%</text>
      <text x={cx} y={cy + 8} textAnchor="middle" className="gauge-label">purchase probability</text>
    </svg>
  );
}

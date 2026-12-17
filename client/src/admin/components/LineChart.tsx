import { useMemo, useState } from "react";
import { fmtMln, fmtMoney } from "../../lib/format";

interface Point { label: string; value: number }

/** Maydonli chiziqli grafik (SVG). Sichqoncha bilan nuqtani tanlash; standart — oxirgidan oldingi eng katta nuqta. */
export function LineChart({ points, height = 230, fmt = fmtMoney, axisFmt = fmtMln, color = "#1f8a4c", left = 58 }: { points: Point[]; height?: number; fmt?: (n: number) => string; axisFmt?: (n: number) => string; color?: string; left?: number }) {
  const W = 640, H = height, L = left, R = 26, T = 12, B = 30;
  const max = useMemo(() => {
    const m = Math.max(...points.map((p) => p.value), 1);
    const step = niceStep(m / 7);
    return Math.ceil(m / step) * step;
  }, [points]);
  const ticks = useMemo(() => {
    const step = niceStep(max / 7);
    const arr: number[] = [];
    for (let v = 0; v <= max + 1; v += step) arr.push(v);
    return arr;
  }, [max]);

  const x = (i: number) => L + (points.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (points.length - 1));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const [hover, setHover] = useState<number | null>(null);
  const active = hover ?? points.length - 1;

  if (!points.length) return <div style={{ height }} />;
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.value)}`).join(" ");
  const area = `${line} L${x(points.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const ap = points[active];
  const tipW = 140, tipX = Math.min(Math.max(x(active) - tipW / 2, L), W - tipW - R);
  const tipY = Math.min(y(ap.value) + 36, H - B - 60);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseLeave={() => setHover(null)}>
      <defs>
        <linearGradient id={`lc-${color.slice(1)}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.32" />
          <stop offset="100%" stopColor={color} stopOpacity="0.03" />
        </linearGradient>
      </defs>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e8ece9" />
          <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="12.5" fill="#334155">{v === 0 ? "0" : axisFmt(v)}</text>
        </g>
      ))}
      <path d={area} fill={`url(#lc-${color.slice(1)})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
      <line x1={x(active)} x2={x(active)} y1={y(ap.value)} y2={y(0)} stroke={color} strokeOpacity=".25" />
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(p.value)} r={i === active ? 6 : points.length > 20 ? 3 : 5} fill={color} stroke="#fff" strokeWidth="2" />
          {(points.length <= 14 || i % Math.ceil(points.length / 10) === 0 || i === points.length - 1) && <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="12.5" fill="#334155">{p.label}</text>}
          <rect x={x(i) - 20} y={T} width="40" height={H - T - B} fill="transparent" onMouseEnter={() => setHover(i)} />
        </g>
      ))}
      <g transform={`translate(${tipX},${tipY})`} pointerEvents="none">
        <rect width={tipW} height="52" rx="10" fill="#fff" stroke="#e2e8f0" filter="drop-shadow(0 4px 10px rgba(0,0,0,.08))" />
        <text x="12" y="21" fontSize="13" fill="#334155">{ap.label}</text>
        <text x="12" y="40" fontSize="13.5" fontWeight="700" fill="#0f172a">{fmt(ap.value)}</text>
      </g>
    </svg>
  );
}

function niceStep(raw: number) {
  const p = 10 ** Math.floor(Math.log10(Math.max(raw, 1)));
  const n = raw / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

import React from "react";

/** Grafik garis statis (SVG) dengan dua seri — tanpa dependensi eksternal. */
export default function TrendChart({
  labels,
  primary,
  secondary,
}: {
  labels: string[];
  primary: number[];
  secondary: number[];
}) {
  const W = 640;
  const H = 220;
  const pad = { l: 36, r: 12, t: 12, b: 26 };
  const max = 40;
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;

  const x = (i: number) => pad.l + (innerW * i) / (labels.length - 1);
  const y = (v: number) => pad.t + innerH - (innerH * v) / max;

  const smooth = (data: number[]) => {
    let d = `M ${x(0)} ${y(data[0])}`;
    for (let i = 1; i < data.length; i++) {
      const cx = (x(i - 1) + x(i)) / 2;
      d += ` C ${cx} ${y(data[i - 1])}, ${cx} ${y(data[i])}, ${x(i)} ${y(data[i])}`;
    }
    return d;
  };

  const area = `${smooth(primary)} L ${x(primary.length - 1)} ${pad.t + innerH} L ${x(0)} ${pad.t + innerH} Z`;
  const ticks = [0, 10, 20, 30, 40];

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Grafik tren pendataan dan mobilisasi enam bulan terakhir"
      className="w-full h-auto"
    >
      <defs>
        <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#94A3B8" stopOpacity="0.28" />
          <stop offset="1" stopColor="#94A3B8" stopOpacity="0" />
        </linearGradient>
      </defs>

      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#EDEFF2" />
          <text x={pad.l - 8} y={y(t) + 3} textAnchor="end" fontSize="9" fill="#9AA3AE">
            {t === 0 ? "0" : `${t}K`}
          </text>
        </g>
      ))}

      <path d={area} fill="url(#trendFill)" />
      <path d={smooth(primary)} fill="none" stroke="#7B8798" strokeWidth="2" />
      <path
        d={smooth(secondary)}
        fill="none"
        stroke="#7B8798"
        strokeWidth="1.6"
        strokeDasharray="3 4"
      />

      {labels.map((l, i) => (
        <text key={l} x={x(i)} y={H - 8} textAnchor="middle" fontSize="9" fill="#9AA3AE">
          {l}
        </text>
      ))}
    </svg>
  );
}

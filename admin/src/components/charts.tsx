'use client';
import type { ReactNode } from 'react';

/**
 * Categorical order, validated with the dataviz palette checker against the white card surface
 * (green → orange → blue → pink): lightness band, chroma floor, CVD and normal-vision separation pass.
 * Orange and pink sit below 3:1 contrast, so every chart using them carries a legend and a table view.
 */
export const SERIES = ['#0F6B43', '#F47230', '#257DE0', '#EE7FAC'];
export const REF_GRAY = '#A9B4AD';
export const AXIS = { stroke: '#C9D0CB', tick: { fill: '#7A857E', fontSize: 11.5 }, tickLine: false, axisLine: false } as const;
export const GRID = { stroke: '#EEEEE8', vertical: false, strokeDasharray: '3 5' } as const;

interface TipProps {
  active?: boolean;
  label?: ReactNode;
  payload?: { name?: string; value?: number | string; color?: string; dataKey?: string | number; payload?: Record<string, unknown> }[];
  fmt?: (v: number, key: string) => string;
  labelFmt?: (l: ReactNode) => ReactNode;
}

/** Shared hover tooltip: text in ink, a coloured key beside each value. */
export function ChartTip({ active, label, payload, fmt, labelFmt }: TipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tip">
      {label !== undefined && <div className="b" style={{ marginBottom: 6 }}>{labelFmt ? labelFmt(label) : label}</div>}
      {payload.filter((p) => p.value !== null && p.value !== undefined).map((p, i) => (
        <div key={i} className="row" style={{ gap: 8, marginTop: 3 }}>
          <span className="legend-dot" style={{ background: p.color }} />
          <span className="muted">{p.name}</span>
          <b className="num" style={{ marginLeft: 'auto' }}>{typeof p.value === 'number' && fmt ? fmt(p.value, String(p.dataKey)) : p.value}</b>
        </div>
      ))}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <div className="row gap12 small muted wrap">
      {items.map((i) => (
        <span key={i.label} className="row" style={{ gap: 6 }}>
          {i.dashed ? <span style={{ width: 14, borderTop: `2px dashed ${i.color}` }} /> : <span className="legend-dot" style={{ background: i.color }} />}
          {i.label}
        </span>
      ))}
    </div>
  );
}

/** Vertical fade fills for bars and areas: <Gradients /> inside a chart, then fill="url(#g-green)". */
export function Gradients() {
  return (
    <defs>
      <linearGradient id="g-green" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#1F9D55" />
        <stop offset="100%" stopColor="#0A4D31" />
      </linearGradient>
      <linearGradient id="g-green-area" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#0F6B43" stopOpacity={0.3} />
        <stop offset="100%" stopColor="#0F6B43" stopOpacity={0} />
      </linearGradient>
      <linearGradient id="g-orange" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#F7955F" />
        <stop offset="100%" stopColor="#E25F1D" />
      </linearGradient>
      <linearGradient id="g-blue" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#4B97EC" />
        <stop offset="100%" stopColor="#1C67C2" />
      </linearGradient>
    </defs>
  );
}

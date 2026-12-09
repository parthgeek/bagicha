'use client';
import type { ReactNode } from 'react';

/** Validated categorical order (green → orange → blue); see README for the check. */
export const SERIES = ['#0F6B43', '#F47230', '#257DE0'];
export const REF_GRAY = '#A9B4AD';
export const AXIS = { stroke: '#C9D0CB', tick: { fill: '#74827A', fontSize: 11.5 }, tickLine: false, axisLine: false } as const;
export const GRID = { stroke: '#EEF0EA', vertical: false } as const;

interface TipProps {
  active?: boolean;
  label?: ReactNode;
  payload?: { name?: string; value?: number | string; color?: string; dataKey?: string | number; payload?: Record<string, unknown> }[];
  fmt?: (v: number, key: string) => string;
}

/** Shared hover tooltip: text in ink, a coloured key beside each value. */
export function ChartTip({ active, label, payload, fmt }: TipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: '#fff', border: '1px solid var(--line)', borderRadius: 10, padding: '8px 11px', boxShadow: '0 10px 30px -12px rgba(10,58,40,.25)', fontSize: 12.5 }}>
      {label !== undefined && <div className="b mb8" style={{ marginBottom: 4 }}>{label}</div>}
      {payload.map((p, i) => (
        <div key={i} className="row" style={{ gap: 8 }}>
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
    <div className="row gap12 small muted">
      {items.map((i) => (
        <span key={i.label} className="row" style={{ gap: 6 }}>
          {i.dashed ? <span style={{ width: 14, borderTop: `2px dashed ${i.color}` }} /> : <span className="legend-dot" style={{ background: i.color }} />}
          {i.label}
        </span>
      ))}
    </div>
  );
}

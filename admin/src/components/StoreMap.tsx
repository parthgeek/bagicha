'use client';
import { useMemo, useRef, useState } from 'react';
import { AREAS, GRID, KM, MAP_H, MAP_W, STORE_PT, kmToPt, pointAt } from '@/lib/geo';
import { urgency } from '@/lib/selectors';
import type { Order, Pt, Rider } from '@/lib/types';
import { initials } from '@/lib/format';

interface Props {
  now: number;
  polygon: Pt[];
  riders?: Rider[];
  orders?: Order[];
  focusOrder?: Order;
  selectedRiderId?: string;
  onRiderClick?: (id: string) => void;
  onOrderClick?: (id: string) => void;
  editable?: boolean;
  onPolygonChange?: (p: Pt[]) => void;
  radiusKm?: number;
  height?: number;
  showAreas?: boolean;
}

const URG = { ok: '#0F6B43', risk: '#F2A93B', late: '#E4572E', done: '#0F6B43' };

export function riderPosition(r: Rider, now: number, idx = 0): { p: Pt; angle: number; moving: boolean } {
  if (r.route && (r.status === 'ON_DELIVERY' || r.status === 'RETURNING')) {
    const t = (now - r.route.start) / Math.max(1, r.route.end - r.route.start);
    const { p, angle } = pointAt(r.route.pts, t);
    return { p, angle, moving: t < 1 };
  }
  // parked riders sit in a small arc next to the store
  const a = -Math.PI / 2 + (idx % 10) * 0.42;
  const rad = 30 + Math.floor(idx / 10) * 14;
  return { p: [STORE_PT[0] + Math.cos(a) * rad, STORE_PT[1] + Math.sin(a) * rad], angle: 0, moving: false };
}

export default function StoreMap({ now, polygon, riders = [], orders = [], focusOrder, selectedRiderId, onRiderClick, onOrderClick, editable, onPolygonChange, radiusKm, height, showAreas = true }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<number | null>(null);

  const viewBox = useMemo(() => {
    if (!focusOrder) return `0 0 ${MAP_W} ${MAP_H}`;
    const pts = [STORE_PT, focusOrder.address.pos];
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const pad = 70;
    let x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
    // keep a 16:9-ish frame
    const w = x1 - x0, h = y1 - y0;
    if (w / h < 1.8) { const nw = h * 1.8; x0 -= (nw - w) / 2; x1 += (nw - w) / 2; } else { const nh = w / 1.8; y0 -= (nh - h) / 2; y1 += (nh - h) / 2; }
    return `${x0} ${y0} ${x1 - x0} ${y1 - y0}`;
  }, [focusOrder]);

  const toSvg = (e: React.PointerEvent) => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const r = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return [Math.round(Math.max(0, Math.min(MAP_W, r.x))), Math.round(Math.max(0, Math.min(MAP_H, r.y)))] as Pt;
  };

  const blocks = useMemo(() => {
    const out: [number, number][] = [];
    for (let x = STORE_PT[0] - GRID * 15; x < MAP_W; x += GRID) for (let y = STORE_PT[1] - GRID * 10; y < MAP_H; y += GRID) if (x > -GRID && y > -GRID) out.push([x, y]);
    return out;
  }, []);

  const parked = riders.filter((r) => r.status === 'AT_STORE' || r.status === 'ASSIGNED');
  const polyStr = polygon.map((p) => p.join(',')).join(' ');
  const activeOrders = orders.filter((o) => ['CONFIRMED', 'PICKING', 'PACKED', 'OUT_FOR_DELIVERY'].includes(o.state));

  return (
    <div className="map-wrap" style={height ? { height } : undefined}>
      <svg
        ref={svgRef}
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid slice"
        style={height ? { height: '100%' } : undefined}
        onPointerMove={(e) => {
          if (drag === null || !onPolygonChange) return;
          const p = toSvg(e);
          onPolygonChange(polygon.map((q, i) => (i === drag ? p : q)));
        }}
        onPointerUp={() => setDrag(null)}
        onPointerLeave={() => setDrag(null)}
      >
        <rect x={-200} y={-200} width={MAP_W + 400} height={MAP_H + 400} fill="#E9EFE4" />
        {/* city blocks */}
        {blocks.map(([x, y], i) => (
          <rect key={i} x={x + 4} y={y + 4} width={GRID - 8} height={GRID - 8} rx={4} fill={(i * 37) % 11 === 0 ? '#D6E9CC' : (i * 13) % 7 === 0 ? '#F3F1E8' : '#F7F6F0'} />
        ))}
        {/* hill and lake */}
        <path d={`M ${kmToPt(-2.2, -0.3).join(' ')} C ${kmToPt(-1.8, -0.9).join(' ')}, ${kmToPt(-0.9, -0.4).join(' ')}, ${kmToPt(-0.9, 0.3).join(' ')} S ${kmToPt(-1.5, 1.0).join(' ')}, ${kmToPt(-2.2, 0.6).join(' ')} Z`} fill="#CFE5C2" opacity={0.9} />
        <ellipse cx={kmToPt(1.1, 3.1)[0]} cy={kmToPt(1.1, 3.1)[1]} rx={70} ry={30} fill="#BFDDEB" />
        {/* river */}
        <path d={`M ${kmToPt(0.6, -5).join(' ')} C ${kmToPt(1.2, -3.2).join(' ')}, ${kmToPt(2.6, -2.6).join(' ')}, ${kmToPt(3.4, -1.6).join(' ')} S ${kmToPt(5, -0.4).join(' ')}, ${kmToPt(7, 0).join(' ')}`} stroke="#BFDDEB" strokeWidth={16} fill="none" strokeLinecap="round" />
        {/* roads */}
        <g stroke="#FFFFFF" strokeLinecap="round">
          {Array.from({ length: 30 }, (_, i) => STORE_PT[0] + (i - 15) * GRID).map((x, i) => (
            <line key={`v${i}`} x1={x} y1={-200} x2={x} y2={MAP_H + 200} strokeWidth={(x - STORE_PT[0]) % KM === 0 ? 6 : 2.5} />
          ))}
          {Array.from({ length: 22 }, (_, i) => STORE_PT[1] + (i - 11) * GRID).map((y, i) => (
            <line key={`h${i}`} x1={-200} y1={y} x2={MAP_W + 200} y2={y} strokeWidth={(y - STORE_PT[1]) % KM === 0 ? 6 : 2.5} />
          ))}
        </g>
        <line x1={STORE_PT[0] - 600} y1={STORE_PT[1]} x2={STORE_PT[0] + 600} y2={STORE_PT[1]} stroke="#FFF7DE" strokeWidth={10} />
        <line x1={STORE_PT[0]} y1={-200} x2={STORE_PT[0]} y2={MAP_H + 200} stroke="#FFF7DE" strokeWidth={9} />
        {/* highway */}
        <path d={`M ${kmToPt(-4.6, -4).join(' ')} L ${kmToPt(-3.2, 4.5).join(' ')}`} stroke="#F6D68A" strokeWidth={14} strokeLinecap="round" />
        <g fontFamily="var(--font-jakarta)" fontWeight={700} fontSize={9.5} fill="#A2ACA5" letterSpacing={1.2}>
          <text x={STORE_PT[0] + 90} y={STORE_PT[1] - 8}>BANER ROAD</text>
          <text x={STORE_PT[0] + 8} y={STORE_PT[1] + 150} transform={`rotate(90 ${STORE_PT[0] + 8} ${STORE_PT[1] + 150})`}>BANER–PASHAN LINK RD</text>
          <text x={kmToPt(-4.1, 1)[0]} y={kmToPt(-4.1, 1)[1]} transform={`rotate(81 ${kmToPt(-4.1, 1).join(' ')})`}>MUMBAI–BENGALURU HWY</text>
          <text x={kmToPt(2.5, -2.4)[0]} y={kmToPt(2.5, -2.4)[1]} fill="#86B2C6">MULA RIVER</text>
        </g>
        {showAreas && (
          <g fontFamily="var(--font-jakarta)" fontWeight={800} fontSize={11} fill="#7C8A81" letterSpacing={1.4} textAnchor="middle" opacity={0.85}>
            {AREAS.map((a) => {
              const [x, y] = kmToPt(a.at[0], a.at[1]);
              return <text key={a.name} x={x} y={y + 22}>{a.name.toUpperCase()}</text>;
            })}
          </g>
        )}

        {/* delivery zone */}
        {radiusKm && <circle cx={STORE_PT[0]} cy={STORE_PT[1]} r={radiusKm * KM} fill="none" stroke="#0F6B43" strokeOpacity={0.35} strokeDasharray="3 6" strokeWidth={1.5} />}
        <polygon points={polyStr} fill="rgba(15,107,67,0.08)" stroke="#0F6B43" strokeWidth={2.2} strokeDasharray={editable ? '0' : '8 6'} strokeLinejoin="round" />

        {/* routes of riders on the road */}
        {riders.filter((r) => r.route && r.status === 'ON_DELIVERY').map((r) => (
          <polyline key={`rt-${r.id}`} points={r.route!.pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={r.id === selectedRiderId ? '#0F6B43' : '#0A3A28'} strokeOpacity={r.id === selectedRiderId ? 0.8 : 0.22} strokeWidth={r.id === selectedRiderId ? 4 : 3} strokeDasharray="2 6" strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {focusOrder && (
          <polyline points={focusOrder.route.map((p) => p.join(',')).join(' ')} fill="none" stroke="#0F6B43" strokeWidth={4} strokeDasharray="2 7" strokeLinecap="round" strokeLinejoin="round" />
        )}

        {/* customer drop pins */}
        {(focusOrder ? [focusOrder] : activeOrders).map((o) => {
          const [x, y] = o.address.pos;
          const u = urgency(o, now);
          const ofd = o.state === 'OUT_FOR_DELIVERY';
          return (
            <g key={`pin-${o.id}`} transform={`translate(${x} ${y})`} style={{ cursor: onOrderClick ? 'pointer' : undefined }} onClick={() => onOrderClick?.(o.id)} opacity={ofd || focusOrder ? 1 : 0.6}>
              <title>{`${o.id} · ${o.address.area}`}</title>
              <path d="M0 0 C -9 -9, -11 -13, -11 -18 a11 11 0 0 1 22 0 c0 5 -2 9 -11 18z" fill={focusOrder ? '#E4572E' : URG[u]} stroke="#fff" strokeWidth={1.5} />
              <circle cy={-18} r={4} fill="#fff" />
            </g>
          );
        })}

        {/* store */}
        <g transform={`translate(${STORE_PT[0]} ${STORE_PT[1]})`}>
          <circle r={26} fill="#0F6B43" opacity={0.12} />
          <rect x={-15} y={-15} width={30} height={30} rx={9} fill="#0A3A28" />
          <path d="M-6 -2 h12 v8 h-12z M-8 -2 l3 -6 h10 l3 6" fill="none" stroke="#D6F36B" strokeWidth={2} strokeLinejoin="round" />
        </g>

        {/* riders */}
        {riders.filter((r) => r.status !== 'OFFLINE' && !(focusOrder && r.id !== focusOrder.riderId)).map((r) => {
          const idx = parked.indexOf(r);
          const { p, angle } = riderPosition(r, now, idx);
          const sel = r.id === selectedRiderId;
          const fill = r.status === 'ON_DELIVERY' ? '#0A3A28' : r.status === 'RETURNING' ? '#5E8A72' : r.status === 'ASSIGNED' ? '#F2A93B' : '#ffffff';
          const parkedDot = r.status === 'AT_STORE';
          if (focusOrder && !(r.status === 'ON_DELIVERY' || r.status === 'RETURNING')) return null;
          return (
            <g key={r.id} className="rider-dot" style={{ transform: `translate(${p[0]}px, ${p[1]}px)` }} onClick={() => onRiderClick?.(r.id)}>
              <title>{`${r.name} · ${r.status.replace('_', ' ').toLowerCase()}`}</title>
              {sel && <circle r={20} fill="#D6F36B" opacity={0.55} />}
              {parkedDot ? (
                <circle r={7} fill="#fff" stroke="#0F6B43" strokeWidth={2} />
              ) : (
                <>
                  <circle r={r.status === 'ON_DELIVERY' ? 13 : 11} fill={fill} stroke="#fff" strokeWidth={2.5} />
                  {r.status === 'ON_DELIVERY' ? (
                    <g transform={`rotate(${angle})`}><path d="M-4 -4 L6 0 L-4 4 Z" fill="#D6F36B" /></g>
                  ) : (
                    <text textAnchor="middle" dy={3.5} fontSize={8} fontWeight={800} fill="#fff" fontFamily="var(--font-jakarta)">{initials(r.name)}</text>
                  )}
                </>
              )}
            </g>
          );
        })}

        {/* polygon editing handles */}
        {editable && (
          <g>
            {polygon.map((p, i) => {
              const q = polygon[(i + 1) % polygon.length];
              const mid: Pt = [Math.round((p[0] + q[0]) / 2), Math.round((p[1] + q[1]) / 2)];
              return (
                <g key={`m${i}`} transform={`translate(${mid[0]} ${mid[1]})`} style={{ cursor: 'copy' }} onClick={() => onPolygonChange?.([...polygon.slice(0, i + 1), mid, ...polygon.slice(i + 1)])}>
                  <title>Add a point here</title>
                  <circle r={7} fill="#fff" stroke="#0F6B43" strokeWidth={1.5} strokeDasharray="2 2" />
                  <path d="M-3 0 H3 M0 -3 V3" stroke="#0F6B43" strokeWidth={1.5} />
                </g>
              );
            })}
            {polygon.map((p, i) => (
              <circle
                key={`v${i}`}
                cx={p[0]}
                cy={p[1]}
                r={drag === i ? 10 : 8}
                fill="#D6F36B"
                stroke="#0A3A28"
                strokeWidth={2.5}
                style={{ cursor: 'grab' }}
                onPointerDown={(e) => {
                  (e.target as Element).setPointerCapture?.(e.pointerId);
                  setDrag(i);
                }}
                onDoubleClick={() => polygon.length > 3 && onPolygonChange?.(polygon.filter((_, k) => k !== i))}
              >
                <title>Drag to move · double-click to remove</title>
              </circle>
            ))}
          </g>
        )}
      </svg>
      {!focusOrder && !editable && (
        <div className="map-legend">
          <span><i style={{ background: '#0A3A28' }} />On delivery</span>
          <span><i style={{ background: '#5E8A72' }} />Returning</span>
          <span><i style={{ background: '#fff', border: '2px solid #0F6B43' }} />At store</span>
          <span><i style={{ background: '#F2A93B' }} />Awaiting accept</span>
          <span><i style={{ background: '#E4572E' }} />Late drop</span>
        </div>
      )}
    </div>
  );
}

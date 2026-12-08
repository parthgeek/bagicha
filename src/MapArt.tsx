import { useEffect, useRef, useState } from 'react';

export const ROUTE = 'M70 392 L70 316 L196 316 L196 196 L300 196 L300 132';

interface Props {
  height: number;
  progress?: number; // 0..1 rider along route
  showRoute?: boolean;
  pinPulse?: boolean;
}

/** Stylised neighbourhood map (no external map tiles needed for the prototype). */
export default function MapArt({ height, progress, showRoute, pinPulse }: Props) {
  const pathRef = useRef<SVGPathElement>(null);
  const [pt, setPt] = useState({ x: 70, y: 392, a: 0 });

  useEffect(() => {
    const p = pathRef.current;
    if (!p || progress === undefined) return;
    const L = p.getTotalLength();
    const a = p.getPointAtLength(L * progress);
    const b = p.getPointAtLength(Math.min(L, L * progress + 2));
    setPt({ x: a.x, y: a.y, a: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI });
  }, [progress]);

  const blocks: [number, number, number, number][] = [];
  for (let r = 0; r < 6; r++)
    for (let c = 0; c < 4; c++) blocks.push([14 + c * 98 + (r % 2) * 10, 20 + r * 82, 78, 62]);

  return (
    <svg viewBox="0 0 390 470" width="390" height={height} preserveAspectRatio="xMidYMid slice" style={{ display: 'block' }}>
      <rect width="390" height="470" fill="#e9efe4" />
      {blocks.map(([x, y, w, h], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} rx="10" fill={i % 7 === 3 ? '#cfe7c6' : '#f6f6f0'} />
      ))}
      <path d="M-10 250 C 80 230, 120 280, 220 262 S 360 240, 400 258" stroke="#bfe0f0" strokeWidth="20" fill="none" opacity=".8" />
      {/* roads */}
      <g stroke="#ffffff" strokeWidth="12" strokeLinecap="round" fill="none">
        <path d="M70 0 V470" /><path d="M196 0 V470" /><path d="M300 0 V470" />
        <path d="M0 132 H390" /><path d="M0 196 H390" /><path d="M0 316 H390" /><path d="M0 392 H390" />
      </g>
      <g stroke="#dfe6da" strokeWidth="1" fill="none">
        <path d="M70 0 V470" /><path d="M196 0 V470" /><path d="M300 0 V470" />
      </g>
      <text x="206" y="306" fontSize="9" fill="#9aa69e" fontFamily="Plus Jakarta Sans" fontWeight="700">BANER RD</text>
      <text x="80" y="186" fontSize="9" fill="#9aa69e" fontFamily="Plus Jakarta Sans" fontWeight="700">SUS RD</text>

      <path ref={pathRef} d={ROUTE} fill="none" stroke="none" />
      {showRoute && (
        <>
          <path d={ROUTE} fill="none" stroke="#0a3a28" strokeOpacity=".18" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
          <path d={ROUTE} fill="none" stroke="#158452" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 9" />
        </>
      )}

      {/* store */}
      <g transform="translate(70 392)">
        <circle r="22" fill="#0f6b43" opacity=".15" />
        <rect x="-15" y="-15" width="30" height="30" rx="9" fill="#0f6b43" />
        <path d="M-6 -2 h12 v8 h-12z M-8 -2 l3 -6 h10 l3 6" fill="none" stroke="#d6f36b" strokeWidth="2" strokeLinejoin="round" />
      </g>
      {/* home pin */}
      <g transform="translate(300 132)">
        {pinPulse && (
          <circle r="16" fill="#e4572e" opacity=".25">
            <animate attributeName="r" from="10" to="34" dur="1.6s" repeatCount="indefinite" />
            <animate attributeName="opacity" from=".35" to="0" dur="1.6s" repeatCount="indefinite" />
          </circle>
        )}
        <path d="M0 6 C -12 -6, -14 -12, -14 -18 a14 14 0 0 1 28 0 c0 6 -2 12 -14 24z" fill="#e4572e" />
        <circle cy="-18" r="5.5" fill="#fff" />
      </g>
      {progress !== undefined && (
        <g transform={`translate(${pt.x} ${pt.y})`}>
          <circle r="20" fill="#d6f36b" opacity=".45" />
          <circle r="14" fill="#0a3a28" stroke="#fff" strokeWidth="3" />
          <g transform={`rotate(${pt.a})`}>
            <path d="M-5 -4 L6 0 L-5 4 Z" fill="#d6f36b" />
          </g>
        </g>
      )}
    </svg>
  );
}

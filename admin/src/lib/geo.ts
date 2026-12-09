import type { Pt } from './types';

/** The stylised map uses a 1000 × 680 canvas; 70 units = 1 km. Roads run on a 0.5 km grid. */
export const MAP_W = 1000;
export const MAP_H = 680;
export const KM = 70;
export const GRID = 35;
export const STORE_PT: Pt = [500, 340];

export const kmToPt = (dx: number, dy: number): Pt => [STORE_PT[0] + dx * KM, STORE_PT[1] + dy * KM];

const snap = (v: number, origin: number) => origin + Math.round((v - origin) / GRID) * GRID;

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** A road-following route from the store to a drop point (L-shaped along the grid). */
export function routeTo(to: Pt, verticalFirst: boolean, from: Pt = STORE_PT): Pt[] {
  if (verticalFirst) {
    const y = snap(to[1], STORE_PT[1]);
    return [from, [from[0], y], [to[0], y], to];
  }
  const x = snap(to[0], STORE_PT[0]);
  return [from, [x, from[1]], [x, to[1]], to];
}

export function pathLength(pts: Pt[]) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]);
  return L;
}

export const routeKm = (pts: Pt[]) => pathLength(pts) / KM;

/** Simulated rider trip time for a route, in seconds (≈ 6–8 min for a typical 2–3 km drop). */
export const tripSeconds = (km: number) => Math.round(75 + km * 135);

/** Point (and heading) at fraction t of a polyline. */
export function pointAt(pts: Pt[], t: number): { p: Pt; angle: number } {
  const total = pathLength(pts);
  let target = Math.max(0, Math.min(1, t)) * total;
  for (let i = 1; i < pts.length; i++) {
    const seg = dist(pts[i - 1], pts[i]);
    if (target <= seg || i === pts.length - 1) {
      const f = seg === 0 ? 0 : Math.min(1, target / seg);
      const a = pts[i - 1];
      const b = pts[i];
      return {
        p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f],
        angle: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI,
      };
    }
    target -= seg;
  }
  return { p: pts[pts.length - 1], angle: 0 };
}

export function pointInPolygon(p: Pt, poly: Pt[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Approximate polygon area in km². */
export function polygonAreaKm2(poly: Pt[]) {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += (poly[j][0] + poly[i][0]) * (poly[j][1] - poly[i][1]);
  return Math.abs(a / 2) / (KM * KM);
}

export function circlePolygon(radiusKm: number, n = 12): Pt[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return [Math.round(STORE_PT[0] + Math.cos(a) * radiusKm * KM), Math.round(STORE_PT[1] + Math.sin(a) * radiusKm * KM)] as Pt;
  });
}

/** Neighbourhoods around the Baner store, positioned in km from the store (x east, y south). */
export const AREAS: { name: string; at: [number, number] }[] = [
  { name: 'Baner', at: [0.3, -0.4] },
  { name: 'Balewadi', at: [-0.9, -1.7] },
  { name: 'Balewadi High Street', at: [0.7, -1.6] },
  { name: 'Mahalunge', at: [-2.2, -1.1] },
  { name: 'Baner Hills', at: [-1.4, 0.3] },
  { name: 'Pancard Club Rd', at: [-0.6, 0.9] },
  { name: 'Sus Road', at: [-1.5, 1.6] },
  { name: 'Pashan', at: [0.4, 2.0] },
  { name: 'Aundh', at: [2.1, 0.2] },
  { name: 'Sakal Nagar', at: [1.8, 1.4] },
];

export const DEFAULT_ZONE: Pt[] = [
  kmToPt(0.1, -2.6),
  kmToPt(1.6, -2.2),
  kmToPt(2.8, -0.9),
  kmToPt(2.9, 0.8),
  kmToPt(2.2, 2.1),
  kmToPt(0.6, 2.8),
  kmToPt(-1.1, 2.5),
  kmToPt(-2.4, 1.6),
  kmToPt(-2.9, 0.1),
  kmToPt(-2.7, -1.6),
  kmToPt(-1.3, -2.5),
].map(([x, y]) => [Math.round(x), Math.round(y)] as Pt);

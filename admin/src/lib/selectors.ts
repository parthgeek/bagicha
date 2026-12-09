import { ACTIVE_STATES, OPEN_FOR_STOCK, businessDayStart } from './biz';
import type { Batch, Order, Product, Rider, Sku } from './types';

export interface StockInfo {
  onHand: number; // physical units, incl. expired not yet written off
  sellable: number; // non-expired units
  reserved: number; // in carts + open orders not yet packed
  available: number;
  expiring: number; // units whose sell-by is within 6 h
  status: 'in_stock' | 'low' | 'out' | 'hidden';
}

export function stockMap(skus: Sku[], batches: Batch[], orders: Order[], now: number): Record<string, StockInfo> {
  const res: Record<string, StockInfo> = {};
  for (const s of skus) res[s.id] = { onHand: 0, sellable: 0, reserved: s.inCarts, available: 0, expiring: 0, status: 'in_stock' };
  for (const b of batches) {
    const r = res[b.skuId];
    if (!r) continue;
    r.onHand += b.qty;
    if (b.sellBy > now) r.sellable += b.qty;
    if (b.sellBy > now && b.sellBy - now < 6 * 3600_000) r.expiring += b.qty;
  }
  for (const o of orders) {
    if (!OPEN_FOR_STOCK.includes(o.state)) continue;
    for (const i of o.items) if (i.status !== 'OOS' && res[i.skuId]) res[i.skuId].reserved += i.qty;
  }
  for (const s of skus) {
    const r = res[s.id];
    r.available = Math.max(0, r.sellable - r.reserved);
    r.status = !s.inApp ? 'hidden' : r.available <= 0 ? 'out' : r.available <= s.threshold ? 'low' : 'in_stock';
  }
  return res;
}

export interface SkuView extends Sku {
  name: string;
  local: string;
  image: string;
  category: Product['category'];
  farm: string;
  product: Product;
}

export function skuViews(skus: Sku[], products: Product[]): Record<string, SkuView> {
  const pm = Object.fromEntries(products.map((p) => [p.id, p]));
  return Object.fromEntries(
    skus.map((s) => {
      const p = pm[s.productId];
      return [s.id, { ...s, name: p.name, local: p.local, image: p.image, category: p.category, farm: p.farm, product: p }];
    }),
  );
}

export const isActive = (o: Order) => ACTIVE_STATES.includes(o.state);

export function remainingMs(o: Order, now: number) {
  if (!o.promiseAt) return undefined;
  return o.promiseAt - now;
}

export type Urgency = 'ok' | 'risk' | 'late' | 'done';
export function urgency(o: Order, now: number): Urgency {
  if (o.state === 'DELIVERED' || o.state === 'CANCELLED' || o.state === 'REFUNDED') return 'done';
  const rem = remainingMs(o, now);
  if (rem === undefined) return 'ok';
  if (rem <= 2 * 60_000) return 'late';
  if (rem <= 5 * 60_000) return 'risk';
  return 'ok';
}

export const deliveryMins = (o: Order) =>
  o.stamps.DELIVERED && o.stamps.CONFIRMED ? (o.stamps.DELIVERED - o.stamps.CONFIRMED) / 60_000 : undefined;

export function refundedFor(orderId: string, refunds: { orderId: string; amount: number; status: string }[]) {
  return refunds.filter((r) => r.orderId === orderId && r.status !== 'REJECTED').reduce((s, r) => s + r.amount, 0);
}

export function kpis(orders: Order[], riders: Rider[], lowStock: number, now: number) {
  const start = businessDayStart(now);
  const today = orders.filter((o) => o.createdAt >= start);
  const valid = today.filter((o) => o.state !== 'CANCELLED' && o.state !== 'PAYMENT_PENDING' && o.state !== 'CREATED');
  const delivered = today.filter((o) => o.stamps.DELIVERED);
  const times = delivered.map((o) => deliveryMins(o)!).filter((x) => x !== undefined);
  const onTime = delivered.filter((o) => o.stamps.DELIVERED! <= (o.promiseAt ?? Infinity)).length;
  const gmv = valid.reduce((s, o) => s + o.bill.total, 0);
  return {
    orders: today.length,
    gmv,
    aov: valid.length ? gmv / valid.length : 0,
    avgDelivery: times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0,
    onTimePct: delivered.length ? (onTime / delivered.length) * 100 : 0,
    cancelled: today.filter((o) => o.state === 'CANCELLED').length,
    ridersOnline: riders.filter((r) => r.status !== 'OFFLINE').length,
    ridersFree: riders.filter((r) => r.status === 'AT_STORE').length,
    lowStock,
    active: today.filter(isActive).length,
    delivered: delivered.length,
  };
}

export function riderQueue(riders: Rider[]) {
  return riders.filter((r) => r.status === 'AT_STORE').sort((a, b) => a.queuedAt - b.queuedAt);
}

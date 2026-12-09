import type { Bill, OrderItem, OrderState, StoreSettings } from './types';

/** Seeded PRNG so the mock data is the same on every load. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min: number, max: number) => Math.floor(next() * (max - min + 1)) + min,
    float: (min: number, max: number) => next() * (max - min) + min,
    chance: (p: number) => next() < p,
    pick: <T,>(arr: readonly T[]) => arr[Math.floor(next() * arr.length)],
    weighted: <T,>(arr: readonly T[], w: (t: T) => number) => {
      const total = arr.reduce((s, x) => s + w(x), 0);
      let r = next() * total;
      for (const x of arr) {
        r -= w(x);
        if (r <= 0) return x;
      }
      return arr[arr.length - 1];
    },
  };
}
export type Rng = ReturnType<typeof rng>;

export const COUPON_RULES: Record<string, { min: number; off: (sub: number) => number }> = {
  FRESH50: { min: 299, off: () => 50 },
  FIRSTHARVEST: { min: 0, off: (s) => Math.min(100, Math.round(s * 0.2)) },
  MORNING15: { min: 249, off: (s) => Math.min(60, Math.round(s * 0.15)) },
};

/** Checkout money rules: free delivery above ₹199 (else ₹25), ₹4 handling, FRESH50 = ₹50 off above ₹299, optional tip. */
export function computeBill(
  items: Pick<OrderItem, 'qty' | 'price' | 'mrp'>[],
  s: Pick<StoreSettings, 'freeAbove' | 'deliveryFee' | 'handling'>,
  coupon?: string,
  tip = 0,
): Bill {
  const itemTotal = items.reduce((t, i) => t + i.price * i.qty, 0);
  const mrpTotal = items.reduce((t, i) => t + i.mrp * i.qty, 0);
  const delivery = itemTotal >= s.freeAbove ? 0 : s.deliveryFee;
  const rule = coupon ? COUPON_RULES[coupon] : undefined;
  const couponOff = rule && itemTotal >= rule.min ? rule.off(itemTotal) : 0;
  return {
    itemTotal,
    mrpTotal,
    delivery,
    handling: s.handling,
    coupon: couponOff,
    tip,
    total: itemTotal + delivery + s.handling + tip - couponOff,
  };
}

export const ACTIVE_STATES: OrderState[] = ['CREATED', 'PAYMENT_PENDING', 'CONFIRMED', 'PICKING', 'PACKED', 'OUT_FOR_DELIVERY'];
export const OPEN_FOR_STOCK: OrderState[] = ['CREATED', 'PAYMENT_PENDING', 'CONFIRMED', 'PICKING'];
export const STATE_FLOW: OrderState[] = ['CREATED', 'PAYMENT_PENDING', 'CONFIRMED', 'PICKING', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED'];

export const CANCEL_REASONS = [
  'Customer requested',
  'Payment failed',
  'Items unavailable',
  'No rider available',
  'Address not serviceable',
  'Duplicate order',
  'Customer unreachable at delivery',
  'Other',
];

export const REFUND_REASONS = [
  'Item out of stock',
  'Item damaged or spoiled',
  'Item missing in bag',
  'Wrong item delivered',
  'Quality complaint',
  'Order cancelled',
  'Late delivery goodwill',
];

export function dayKey(t: number) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The business day starts at 06:00; before that, "today" is still the previous operating day. */
export function businessDayStart(now: number) {
  const d = new Date(now);
  d.setHours(6, 0, 0, 0);
  if (d.getTime() > now) d.setDate(d.getDate() - 1);
  return d.getTime();
}

export function ean13(base12: string) {
  const sum = base12.split('').reduce((s, c, i) => s + Number(c) * (i % 2 ? 3 : 1), 0);
  return base12 + ((10 - (sum % 10)) % 10);
}

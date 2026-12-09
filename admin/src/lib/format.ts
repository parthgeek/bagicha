import type { OrderState, PayMethod, PayStatus } from './types';

export const inr = (n: number, digits = 0) =>
  (n < 0 ? '−₹' : '₹') + Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits });

export const inrShort = (n: number) => {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(1)}k`;
  return inr(n);
};

export const time = (t: number, seconds = false) =>
  new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', second: seconds ? '2-digit' : undefined, hour12: true });

export const dateTime = (t: number) =>
  new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });

export const date = (t: number) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const shortDay = (day: string) => new Date(day + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export function ago(t: number, now: number) {
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.floor(h / 24)} d ago`;
}

export function clock(ms: number) {
  const neg = ms < 0;
  const s = Math.floor(Math.abs(ms) / 1000);
  const str = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  return neg ? `-${str}` : str;
}

export function mins(ms: number) {
  return `${Math.round(ms / 60000)} min`;
}

export const STATE_LABEL: Record<OrderState, string> = {
  CREATED: 'Created',
  PAYMENT_PENDING: 'Payment pending',
  CONFIRMED: 'New',
  PICKING: 'Picking',
  PACKED: 'Packed',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  REFUNDED: 'Refunded',
};

export const PAY_LABEL: Record<PayMethod, string> = { UPI: 'UPI', CARD: 'Card', WALLET: 'Wallet', COD: 'Cash on delivery' };

export const PAY_STATUS_LABEL: Record<PayStatus, string> = {
  pending: 'Pending',
  captured: 'Captured',
  failed: 'Failed',
  refunded: 'Refunded',
  partially_refunded: 'Part refunded',
  cod_due: 'COD due',
  cod_collected: 'COD collected',
};

export const initials = (name: string) => name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

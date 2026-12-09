'use client';
/**
 * Client-side store for the prototype. Every action here stands in for a call
 * to the future NestJS API (see README → "Swapping in the real API"). The
 * `tick()` action is the live simulator: it advances the clock, creates orders,
 * moves riders and lets background staff progress orders nobody touched.
 */
import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { DEMO_PICKER_ID, DEMO_USERS, buildSeed, draftOrder, type Seed } from '@/mock/data';
import { bus } from './bus';
import { computeBill, dayKey, rng } from './biz';
import { routeKm, tripSeconds } from './geo';
import { riderQueue, stockMap } from './selectors';
import type {
  AppNotification, Banner, Category, Coupon, FeedItem, Order, OrderState, Product, Refund, Rider, Role, SimSettings, Sku,
  StockReason, StoreSettings, TeamMember, Ticket,
} from './types';

export type VariantInput = Pick<Sku, 'id' | 'unit' | 'mrp' | 'price' | 'threshold' | 'inApp'> & Partial<Pick<Sku, 'barcode' | 'shelf'>>;

export interface Session {
  role: Role;
  name: string;
  email: string;
}

interface Actions {
  boot(): void;
  /** Writes the demo world to sessionStorage so a browser refresh keeps it. */
  saveSnapshot(): void;
  /** Throws the current demo world away and starts from a fresh seed. */
  resetDemo(): void;
  login(role: Role): void;
  logout(): void;
  tick(): void;
  setSim(p: Partial<SimSettings>): void;
  spawnOrder(): string | undefined;

  assignPicker(orderId: string, pickerId: string): void;
  scan(orderId: string, code: string): { ok: boolean; msg: string; skuId?: string };
  pickOne(orderId: string, skuId: string): void;
  markOutOfStock(orderId: string, skuId: string, substituteSkuId?: string): void;
  markPacked(orderId: string, bags: number): void;
  assignRider(orderId: string, riderId: string): void;
  simulateArrival(orderId: string): void;
  verifyOtp(orderId: string, otp: string): boolean;
  cancelOrder(orderId: string, reason: string, note?: string): void;
  createRefund(orderId: string, p: { type: Refund['type']; items?: { skuId: string; qty: number }[]; amount: number; reason: string; method: Refund['method'] }): Refund;
  addNote(orderId: string, text: string): void;
  logCall(orderId: string, who: 'customer' | 'rider'): void;
  decideRefund(refundId: string, approve: boolean): void;

  setRiderOnline(riderId: string, online: boolean): void;
  recordDeposit(riderId: string, amount: number, day?: string): void;

  adjustStock(p: { skuId: string; reason: StockReason; qty: number; note?: string; farm?: string; harvestedAt?: number; sellBy?: number; batchId?: string }): void;
  writeOffBatch(batchId: string, reason: 'EXPIRED' | 'DAMAGED'): void;
  setSkuInApp(skuId: string, inApp: boolean): void;
  setThreshold(skuId: string, n: number): void;

  saveProduct(p: Product, variants: VariantInput[]): void;
  setPublished(productId: string, published: boolean): void;
  saveCategories(c: Category[]): void;
  importProducts(rows: { product: Product; sku: Sku }[]): number;

  updateSettings(p: Partial<StoreSettings>): void;
  setPaused(paused: boolean, reason?: string): void;

  setBlocked(customerId: string, blocked: boolean, reason?: string): void;
  replyTicket(id: string, text: string): void;
  setTicketStatus(id: string, status: Ticket['status']): void;
  markTicketRead(id: string): void;
  resendOtp(orderId: string): void;

  saveCoupon(c: Coupon): void;
  saveBanner(b: Banner): void;
  moveBanner(id: string, dir: -1 | 1): void;

  inviteMember(m: Pick<TeamMember, 'name' | 'email' | 'role'>): void;
  setMemberStatus(id: string, status: TeamMember['status']): void;
  setMemberRole(id: string, role: Role): void;

  markRead(id: string): void;
  markAllRead(): void;
}

export interface State extends Seed, Actions {
  booted: boolean;
  session: Session | null;
  sim: SimSettings;
  lastRealTick: number;
  nextOrderRealAt: number;
  nextTicketRealAt: number;
}

const SESSION_KEY = 'bagicha-admin-session';
const SIM_KEY = 'bagicha-admin-sim';
const SNAP_KEY = 'bagicha-admin-demo';
const SNAP_MAX_AGE = 3 * 60 * 60_000;
const NOT_SEED = new Set(['booted', 'session', 'sim', 'lastRealTick', 'nextOrderRealAt', 'nextTicketRealAt']);
const live = rng(Date.now() % 100000);
const MIN = 60_000;

const DEFAULT_SIM: SimSettings = { running: true, speed: 1, autoOps: true, orderEvery: [20, 30], sound: true };

const actor = (s: State) => s.session?.name ?? 'System';

function feed(s: State, kind: FeedItem['kind'], text: string, orderId?: string) {
  s.feed.unshift({ id: `F${s.nextSeq++}`, at: s.now, kind, text, orderId });
  if (s.feed.length > 80) s.feed.length = 80;
}

function notify(s: State, n: Omit<AppNotification, 'id' | 'at' | 'read'>) {
  s.notifications.unshift({ ...n, id: `N${s.nextSeq++}`, at: s.now, read: false });
  if (s.notifications.length > 60) s.notifications.length = 60;
}

function setOrderState(s: State, o: Order, st: OrderState, label: string, by?: string) {
  o.state = st;
  o.stamps[st] = s.now;
  o.events.push({ at: s.now, kind: 'state', state: st, label, by });
  feed(s, st === 'CANCELLED' ? 'alert' : 'state', `${o.id} · ${label}`, o.id);
}

const findOrder = (s: State, id: string) => s.orders.find((o) => o.id === id)!;
const nameOfSku = (s: State, skuId: string) => {
  const sku = s.skus.find((k) => k.id === skuId);
  const p = sku && s.products.find((x) => x.id === sku.productId);
  return p ? `${p.name} ${sku!.unit}` : skuId;
};

function startPicking(s: State, o: Order, pickerId: string, by: string) {
  const pk = s.pickers.find((p) => p.id === pickerId)!;
  o.pickerId = pickerId;
  if (o.state === 'CONFIRMED') setOrderState(s, o, 'PICKING', `Picker ${pk.name} assigned · picking started`, by);
  else o.events.push({ at: s.now, kind: 'action', label: `Picker changed to ${pk.name}`, by });
}

function deductStock(s: State, o: Order) {
  const before = stockMap(s.skus, s.batches, s.orders, s.now);
  for (const it of o.items) {
    if (it.status === 'OOS') continue;
    let need = it.qty;
    const bs = s.batches.filter((b) => b.skuId === it.skuId && b.qty > 0).sort((a, b) => (a.sellBy > s.now ? 0 : 1) - (b.sellBy > s.now ? 0 : 1) || a.sellBy - b.sellBy);
    for (const b of bs) {
      if (need <= 0) break;
      const take = Math.min(b.qty, need);
      b.qty -= take;
      need -= take;
      s.stockMoves.unshift({ id: `SM${s.nextSeq++}`, at: s.now, skuId: it.skuId, batchId: b.id, delta: -take, reason: 'ORDER_PACKED', by: 'System', orderId: o.id });
    }
  }
  if (s.stockMoves.length > 400) s.stockMoves.length = 400;
  const after = stockMap(s.skus, s.batches, s.orders, s.now);
  for (const it of o.items) {
    const b = before[it.skuId];
    const a = after[it.skuId];
    const sku = s.skus.find((k) => k.id === it.skuId)!;
    if (!a || !b) continue;
    if (a.sellable <= 0 && b.sellable > 0) {
      notify(s, { kind: 'stock', title: `${nameOfSku(s, it.skuId)} is out of stock`, body: 'Sold out after the last pack. Receive stock or hide it.', href: '/inventory', roles: ['admin', 'manager'] });
      feed(s, 'stock', `${nameOfSku(s, it.skuId)} sold out`);
    } else if (a.available <= sku.threshold && b.available > sku.threshold) {
      notify(s, { kind: 'stock', title: `Low stock: ${nameOfSku(s, it.skuId)}`, body: `${a.available} left (threshold ${sku.threshold})`, href: '/inventory', roles: ['admin', 'manager'] });
    }
  }
}

function pack(s: State, o: Order, bags: number, by: string) {
  o.items.forEach((i) => (i.picked = i.status === 'OOS' ? 0 : i.qty));
  o.bags = bags;
  deductStock(s, o);
  setOrderState(s, o, 'PACKED', `Packed in ${bags} bag${bags > 1 ? 's' : ''} · bag labels printed`, by);
}

function offerTo(s: State, o: Order, rider: Rider, manual: boolean) {
  const tried = o.offer?.tried ?? [];
  rider.status = 'ASSIGNED';
  rider.orderId = o.id;
  const willAccept = manual || live.chance(0.88);
  o.offer = { riderId: rider.id, at: s.now, respondAt: s.now + live.int(3, 12) * 1000, willAccept, tried };
  o.riderId = rider.id;
  o.events.push({ at: s.now, kind: 'rider', label: manual ? `${rider.name} assigned by manager override` : `Auto-assigned to ${rider.name} (next in FIFO queue)`, by: manual ? actor(s) : 'Dispatcher' });
}

function freeRider(s: State, o: Order) {
  if (!o.offer) return;
  const r = s.riders.find((x) => x.id === o.offer!.riderId);
  if (r && r.status === 'ASSIGNED') {
    r.status = 'AT_STORE';
    r.orderId = undefined;
  }
}

function dispatch(s: State, o: Order, rider: Rider) {
  rider.status = 'ON_DELIVERY';
  rider.orderId = o.id;
  rider.route = { pts: o.route, start: s.now, end: s.now + tripSeconds(o.routeKm) * 1000 * live.float(0.9, 1.1), dir: 'out' };
  o.riderId = rider.id;
  o.offer = undefined;
  setOrderState(s, o, 'OUT_FOR_DELIVERY', `${rider.name} accepted and picked up ${o.bags ?? 1} bag${(o.bags ?? 1) > 1 ? 's' : ''}`, rider.name);
}

function deliver(s: State, o: Order, by: string) {
  o.otpVerified = true;
  setOrderState(s, o, 'DELIVERED', 'Delivered · customer OTP verified', by);
  const rider = s.riders.find((r) => r.id === o.riderId);
  const refunded = s.refunds.filter((r) => r.orderId === o.id && r.status !== 'REJECTED').reduce((t, r) => t + r.amount, 0);
  if (o.payment.method === 'COD') o.payment.status = 'cod_collected';
  if (rider) {
    rider.trips.push({ orderId: o.id, start: o.stamps.OUT_FOR_DELIVERY ?? s.now, end: s.now, km: o.routeKm, cod: o.payment.method === 'COD' ? o.bill.total - refunded : 0, onTime: s.now <= (o.promiseAt ?? Infinity) });
    const back = [...o.route].reverse();
    rider.status = 'RETURNING';
    rider.route = { pts: back, start: s.now, end: s.now + tripSeconds(routeKm(back)) * 700, dir: 'back' };
  }
  const c = s.customers.find((x) => x.id === o.customerId);
  c?.history.unshift({ id: o.id, at: o.createdAt, total: o.bill.total, items: o.items.length, status: 'DELIVERED' });
}

function processRefund(s: State, rf: Refund) {
  rf.status = 'PROCESSING';
  rf.updatedAt = s.now;
  const o = findOrder(s, rf.orderId);
  o?.events.push({ at: s.now, kind: 'refund', label: `Refund ₹${rf.amount} processing via ${rf.method}`, by: 'Payments' });
}

function newOrder(s: State, reliable = false) {
  const sm = stockMap(s.skus, s.batches, s.orders, s.now);
  const o = draftOrder(live, { id: `BG-${s.nextOrderNo++}`, now: s.now, customers: s.customers, skus: s.skus, settings: s.settings, canSell: (id, q) => (sm[id]?.available ?? 0) >= q });
  o.autoPickAt = s.now + live.int(60, 90) * 1000; // window for a manager to act before background staff pick it up
  if (o.payment.method !== 'COD') {
    o.payAt = s.now + live.int(4, 9) * 1000;
    o.payWillFail = !reliable && live.chance(0.06);
  }
  s.orders.push(o);
  feed(s, 'new', `${o.id} · New order · ${o.items.length} items · ₹${o.bill.total} · ${o.address.area}`, o.id);
  return o.id;
}

/** The store is alerted once an order is confirmed (COD placed, or online payment captured). */
function confirmOrder(s: State, o: Order, label: string, by: string) {
  o.promiseAt = s.now + o.etaMin * MIN;
  setOrderState(s, o, 'CONFIRMED', label, by);
  bus.emit({ type: 'order:new', orderId: o.id, area: o.address.area, total: o.bill.total, items: o.items.reduce((t, i) => t + i.qty, 0) });
}

const TICKET_TEMPLATES = [
  ['Rider is taking long', 'Order still not here, can you check?'],
  ['Wrong item delivered', 'I ordered red onions but got potatoes.'],
  ['Item quality issue', 'The bananas are overripe, please help.'],
  ['Need GST invoice', 'Please share a GST invoice for my order.'],
  ['Change payment to UPI', 'Can I pay by UPI instead of cash to the rider?'],
];

function simTicket(s: State) {
  const o = [...s.orders].reverse().find((x) => x.state === 'DELIVERED' || x.state === 'OUT_FOR_DELIVERY');
  if (!o) return;
  const [subject, text] = live.pick(TICKET_TEMPLATES);
  const id = `T-${3109 + s.tickets.filter((t) => Number(t.id.slice(2)) >= 3109).length}`;
  s.tickets.unshift({ id, customerId: o.customerId, orderId: o.id, subject, status: 'open', priority: subject.includes('long') ? 'high' : 'normal', createdAt: s.now, updatedAt: s.now, unread: true, messages: [{ from: 'customer', text, at: s.now }] });
  notify(s, { kind: 'ticket', title: `New support ticket ${id}`, body: subject, href: `/support?t=${id}`, roles: ['admin', 'ops'] });
  bus.emit({ type: 'ticket:new', ticketId: id, subject });
}

function loadJSON<T>(key: string): T | undefined {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : undefined;
  } catch {
    return undefined;
  }
}

export const useStore = create<State>()(
  immer((set, get) => ({
    ...(null as unknown as Seed),
    booted: false,
    session: null,
    sim: DEFAULT_SIM,
    lastRealTick: 0,
    nextOrderRealAt: 0,
    nextTicketRealAt: 0,

    boot() {
      if (get().booted) return;
      const now = Date.now();
      let seed: Seed = buildSeed(now);
      try {
        const snap = JSON.parse(sessionStorage.getItem(SNAP_KEY) ?? 'null') as { savedAt: number; data: Seed } | null;
        if (snap && now - snap.savedAt < SNAP_MAX_AGE) {
          // Carry on where the tab left off; the sim clock catches up on the time the page was away.
          seed = { ...snap.data, now: snap.data.now + (now - snap.savedAt) };
        }
      } catch {
        sessionStorage.removeItem(SNAP_KEY);
      }
      const role = loadJSON<{ role: Role }>(SESSION_KEY)?.role;
      const sim = { ...DEFAULT_SIM, ...loadJSON<Partial<SimSettings>>(SIM_KEY) };
      set(() => ({
        ...seed,
        booted: true,
        session: role ? { role, name: DEMO_USERS[role].name, email: DEMO_USERS[role].email } : null,
        sim,
        lastRealTick: now,
        nextOrderRealAt: now + 12_000,
        nextTicketRealAt: now + 150_000,
      }));
    },

    saveSnapshot() {
      const s = get();
      if (!s.booted) return;
      const data: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(s)) if (typeof v !== 'function' && !NOT_SEED.has(k)) data[k] = v;
      try {
        sessionStorage.setItem(SNAP_KEY, JSON.stringify({ savedAt: Date.now(), data }));
      } catch {
        /* storage full or blocked: a refresh then starts a fresh demo */
      }
    },

    resetDemo() {
      sessionStorage.removeItem(SNAP_KEY);
      set((s) => {
        s.booted = false;
      });
      window.location.reload();
    },

    login(role) {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ role }));
      set((s) => {
        s.session = { role, name: DEMO_USERS[role].name, email: DEMO_USERS[role].email };
      });
    },
    logout() {
      localStorage.removeItem(SESSION_KEY);
      set((s) => {
        s.session = null;
      });
    },

    setSim(p) {
      set((s) => {
        Object.assign(s.sim, p);
        if (p.orderEvery) s.nextOrderRealAt = Date.now() + p.orderEvery[0] * 1000;
        localStorage.setItem(SIM_KEY, JSON.stringify(s.sim));
      });
    },
    spawnOrder() {
      let id: string | undefined;
      set((s) => {
        id = newOrder(s, true);
      });
      return id;
    },

    tick() {
      set((s) => {
        const real = Date.now();
        const dt = Math.min(5000, real - s.lastRealTick);
        s.lastRealTick = real;
        if (!s.sim.running) return;
        s.now += dt * s.sim.speed;
        const now = s.now;

        if (!s.settings.paused && s.sim.orderEvery && real >= s.nextOrderRealAt) {
          newOrder(s);
          const [a, b] = s.sim.orderEvery;
          s.nextOrderRealAt = real + live.int(a, b) * 1000;
        }
        if (real >= s.nextTicketRealAt) {
          simTicket(s);
          s.nextTicketRealAt = real + live.int(180, 300) * 1000;
        }

        const busyPickers = new Set(s.orders.filter((o) => o.state === 'PICKING').map((o) => o.pickerId));
        for (const o of s.orders) {
          switch (o.state) {
            case 'CREATED':
              if (o.payment.method === 'COD') {
                if (now - o.createdAt >= 2000) confirmOrder(s, o, 'COD order confirmed', 'System');
              } else if (now - o.createdAt >= 1000) setOrderState(s, o, 'PAYMENT_PENDING', `Awaiting ${o.payment.method} payment`);
              break;
            case 'PAYMENT_PENDING':
              if (o.payAt && now >= o.payAt) {
                if (o.payWillFail) {
                  o.payment.status = 'failed';
                  o.payment.failReason = live.pick(['UPI collect request expired', 'Bank declined the transaction', 'Card 3-D Secure failed']);
                  o.cancelReason = 'Payment failed';
                  setOrderState(s, o, 'CANCELLED', `Payment failed (${o.payment.failReason}) · order auto-cancelled`, 'Payment gateway');
                  notify(s, { kind: 'payment', title: `Payment failed · ${o.id}`, body: `${o.payment.method} · ₹${o.bill.total} · ${o.payment.failReason}`, href: `/payments?q=${o.id}`, roles: ['admin', 'finance', 'ops'] });
                } else {
                  o.payment.status = 'captured';
                  confirmOrder(s, o, `Payment captured (${o.payment.method}) · order confirmed`, 'Payment gateway');
                }
              }
              break;
            case 'CONFIRMED':
              if (o.autopilot && s.sim.autoOps && o.autoPickAt && now >= o.autoPickAt) {
                const pk = s.pickers.find((p) => p.status === 'active' && p.id !== DEMO_PICKER_ID && !busyPickers.has(p.id));
                if (pk) {
                  busyPickers.add(pk.id);
                  startPicking(s, o, pk.id, 'Auto-assign');
                  o.pickDoneAt = now + live.int(50, 110) * 1000;
                }
              }
              break;
            case 'PICKING':
              if (o.autopilot && s.sim.autoOps && o.pickDoneAt) {
                const start = o.stamps.PICKING ?? now;
                const f = Math.min(1, (now - start) / Math.max(1, o.pickDoneAt - start));
                const done = Math.floor(f * o.items.length);
                o.items.forEach((it, k) => (it.picked = k < done ? it.qty : it.picked));
                if (now >= o.pickDoneAt) pack(s, o, o.items.length > 4 ? 2 : 1, s.pickers.find((p) => p.id === o.pickerId)?.name ?? 'Picker');
              }
              break;
            case 'PACKED': {
              if (o.offer) {
                const rider = s.riders.find((r) => r.id === o.offer!.riderId)!;
                if (o.offer.willAccept && now >= o.offer.respondAt) dispatch(s, o, rider);
                else if (!o.offer.willAccept && now - o.offer.at >= s.settings.acceptTimeoutSec * 1000) {
                  o.events.push({ at: now, kind: 'rider', label: `${rider.name} did not accept within ${s.settings.acceptTimeoutSec}s · re-assigning`, by: 'Dispatcher' });
                  feed(s, 'alert', `${o.id} · ${rider.name} missed the ${s.settings.acceptTimeoutSec}s accept window, re-assigning`, o.id);
                  rider.status = 'AT_STORE';
                  rider.orderId = undefined;
                  rider.queuedAt = now; // back of the queue
                  const tried = [...o.offer.tried, rider.id];
                  o.offer = undefined;
                  o.riderId = undefined;
                  const next = riderQueue(s.riders).find((r) => !tried.includes(r.id)) ?? riderQueue(s.riders)[0];
                  if (next) {
                    offerTo(s, o, next, false);
                    o.offer!.tried = tried;
                  }
                }
              } else if (s.settings.autoAssignRider) {
                const next = riderQueue(s.riders)[0];
                if (next) offerTo(s, o, next, false);
              }
              break;
            }
            case 'OUT_FOR_DELIVERY': {
              const rider = s.riders.find((r) => r.id === o.riderId);
              if (!o.arrivedAt && rider?.route && now >= rider.route.end) {
                o.arrivedAt = now;
                o.events.push({ at: now, kind: 'rider', label: 'Rider reached the doorstep · waiting for OTP', by: rider.name });
                if (o.autopilot) o.verifyAt = now + live.int(15, 40) * 1000;
              }
              if (o.autopilot && s.sim.autoOps && o.verifyAt && now >= o.verifyAt) deliver(s, o, rider?.name ?? 'Rider');
              break;
            }
          }
          // promise alerts
          if (o.promiseAt && ['CONFIRMED', 'PICKING', 'PACKED', 'OUT_FOR_DELIVERY'].includes(o.state)) {
            const rem = o.promiseAt - now;
            if (rem <= 5 * MIN && !o.flags.risk) o.flags.risk = true;
            if (rem <= 0 && !o.flags.late) {
              o.flags.late = true;
              o.events.push({ at: now, kind: 'alert', label: `Missed the ${o.etaMin}-min promise` });
              feed(s, 'alert', `${o.id} · breached the ${o.etaMin}-min promise (${o.state.replaceAll('_', ' ').toLowerCase()})`, o.id);
              notify(s, { kind: 'delay', title: `${o.id} is late`, body: `Still ${o.state.replaceAll('_', ' ').toLowerCase()} · ${o.address.area}`, href: `/orders?o=${o.id}`, roles: ['admin', 'manager', 'ops'] });
            }
          }
        }

        for (const r of s.riders) {
          if (r.status === 'RETURNING' && r.route && now >= r.route.end) {
            r.status = 'AT_STORE';
            r.route = undefined;
            r.orderId = undefined;
            r.queuedAt = now;
          }
        }
        for (const rf of s.refunds) {
          if (rf.status === 'PROCESSING' && now - rf.updatedAt > 6000) {
            rf.status = 'PROCESSED';
            rf.updatedAt = now;
            rf.gatewayRef = rf.method === 'COD adjustment' ? undefined : `rfnd_${Math.random().toString(36).slice(2, 12)}`;
            const o = findOrder(s, rf.orderId);
            if (o) {
              o.events.push({ at: now, kind: 'refund', label: `Refund ₹${rf.amount} processed${rf.gatewayRef ? ` · ${rf.gatewayRef}` : ''}`, by: 'Payments' });
              if (rf.type === 'full') {
                o.payment.status = 'refunded';
                if (o.state === 'DELIVERED' || o.state === 'CANCELLED') setOrderState(s, o, 'REFUNDED', `Fully refunded ₹${rf.amount}`, 'Payments');
              } else if (o.payment.method !== 'COD' && o.payment.status === 'captured') o.payment.status = 'partially_refunded';
            }
          }
        }
      });
    },

    assignPicker(orderId, pickerId) {
      set((s) => {
        const o = findOrder(s, orderId);
        o.autopilot = false;
        startPicking(s, o, pickerId, actor(s));
      });
    },

    scan(orderId, code) {
      let res: { ok: boolean; msg: string; skuId?: string } = { ok: false, msg: '' };
      set((s) => {
        const o = findOrder(s, orderId);
        const sku = s.skus.find((k) => k.barcode === code.trim() || k.id === code.trim().toLowerCase());
        if (!sku) {
          res = { ok: false, msg: `Unknown barcode ${code}` };
          return;
        }
        const it = o.items.find((i) => i.skuId === sku.id && i.status !== 'OOS');
        if (!it) {
          res = { ok: false, msg: `${nameOfSku(s, sku.id)} is not in ${o.id}`, skuId: sku.id };
          return;
        }
        if (it.picked >= it.qty) {
          res = { ok: false, msg: `Already picked all ${it.qty} × ${nameOfSku(s, sku.id)}`, skuId: sku.id };
          return;
        }
        it.picked += 1;
        o.autopilot = false;
        res = { ok: true, msg: `${nameOfSku(s, sku.id)} · ${it.picked}/${it.qty}`, skuId: sku.id };
      });
      return res;
    },

    pickOne(orderId, skuId) {
      set((s) => {
        const it = findOrder(s, orderId).items.find((i) => i.skuId === skuId && i.status !== 'OOS');
        if (it && it.picked < it.qty) it.picked += 1;
      });
    },

    markOutOfStock(orderId, skuId, substituteSkuId) {
      set((s) => {
        const o = findOrder(s, orderId);
        o.autopilot = false;
        const it = o.items.find((i) => i.skuId === skuId && i.status !== 'OOS')!;
        it.status = 'OOS';
        it.picked = 0;
        const by = actor(s);
        let amount = it.price * it.qty;
        let label = `${nameOfSku(s, skuId)} marked out of stock`;
        if (substituteSkuId) {
          const sub = s.skus.find((k) => k.id === substituteSkuId)!;
          o.items.push({ skuId: sub.id, qty: it.qty, price: Math.min(sub.price, it.price), mrp: sub.mrp, status: 'SUB', picked: 0, subFor: skuId });
          amount = Math.max(0, (it.price - sub.price) * it.qty);
          label += ` · substituted with ${nameOfSku(s, sub.id)}`;
        }
        it.refundedQty = it.qty;
        o.events.push({ at: s.now, kind: 'action', label, by });
        if (amount > 0) {
          const rf: Refund = {
            id: `RF-${s.nextSeq++}`, orderId, customerId: o.customerId, amount, type: substituteSkuId ? 'difference' : 'item',
            items: [{ skuId, qty: it.qty }], reason: substituteSkuId ? 'Substitute cheaper than ordered item' : 'Item out of stock', source: 'auto',
            method: o.payment.method === 'COD' ? 'COD adjustment' : 'Original payment', status: 'PROCESSING', createdAt: s.now, createdBy: by, updatedAt: s.now,
          };
          s.refunds.unshift(rf);
          o.events.push({ at: s.now, kind: 'refund', label: `Auto-refund ₹${amount} created (${rf.method})`, by: 'System' });
          feed(s, 'refund', `${o.id} · auto-refund ₹${amount} for ${nameOfSku(s, skuId)}`, o.id);
        }
      });
    },

    markPacked(orderId, bags) {
      set((s) => {
        const o = findOrder(s, orderId);
        o.autopilot = false;
        pack(s, o, bags, actor(s));
      });
    },

    assignRider(orderId, riderId) {
      set((s) => {
        const o = findOrder(s, orderId);
        freeRider(s, o);
        const r = s.riders.find((x) => x.id === riderId)!;
        offerTo(s, o, r, true);
      });
    },

    simulateArrival(orderId) {
      set((s) => {
        const o = findOrder(s, orderId);
        const r = s.riders.find((x) => x.id === o.riderId);
        if (r?.route) r.route.end = s.now;
        if (r?.route) r.route.start = Math.min(r.route.start, s.now - 1000);
        if (!o.arrivedAt) {
          o.arrivedAt = s.now;
          o.events.push({ at: s.now, kind: 'rider', label: 'Rider reached the doorstep · waiting for OTP', by: r?.name });
        }
      });
    },

    verifyOtp(orderId, otp) {
      const o = get().orders.find((x) => x.id === orderId);
      if (!o || o.otp !== otp.trim()) {
        set((s) => {
          findOrder(s, orderId).events.push({ at: s.now, kind: 'alert', label: 'Wrong delivery OTP entered', by: actor(s) });
        });
        return false;
      }
      set((s) => {
        const ord = findOrder(s, orderId);
        ord.autopilot = false;
        const r = s.riders.find((x) => x.id === ord.riderId);
        if (!ord.arrivedAt) {
          ord.arrivedAt = s.now;
          if (r?.route) r.route.end = s.now;
        }
        deliver(s, ord, r?.name ?? actor(s));
      });
      return true;
    },

    cancelOrder(orderId, reason, note) {
      set((s) => {
        const o = findOrder(s, orderId);
        freeRider(s, o);
        if (o.state === 'OUT_FOR_DELIVERY') {
          const r = s.riders.find((x) => x.id === o.riderId);
          if (r) {
            r.status = 'RETURNING';
            r.route = { pts: [...o.route].reverse(), start: s.now, end: s.now + 120_000, dir: 'back' };
          }
        }
        o.cancelReason = reason;
        o.autopilot = false;
        o.offer = undefined;
        setOrderState(s, o, 'CANCELLED', `Cancelled: ${reason}${note ? ` (${note})` : ''}`, actor(s));
        if (o.payment.method !== 'COD' && o.payment.status === 'captured') {
          const already = s.refunds.filter((r) => r.orderId === o.id && r.status !== 'REJECTED').reduce((t, r) => t + r.amount, 0);
          const rf: Refund = { id: `RF-${s.nextSeq++}`, orderId, customerId: o.customerId, amount: o.bill.total - already, type: 'full', reason: 'Order cancelled', source: 'auto', method: 'Original payment', status: 'PROCESSING', createdAt: s.now, createdBy: actor(s), updatedAt: s.now };
          s.refunds.unshift(rf);
          o.events.push({ at: s.now, kind: 'refund', label: `Full refund ₹${rf.amount} initiated to ${o.payment.method}`, by: 'System' });
        }
      });
    },

    createRefund(orderId, p) {
      let rf!: Refund;
      set((s) => {
        const o = findOrder(s, orderId);
        const role = s.session?.role;
        const needsApproval = role === 'ops' || role === 'manager';
        rf = { id: `RF-${s.nextSeq++}`, orderId, customerId: o.customerId, amount: p.amount, type: p.type, items: p.items, reason: p.reason, source: 'manual', method: p.method, status: needsApproval ? 'PENDING_APPROVAL' : 'PROCESSING', createdAt: s.now, createdBy: actor(s), updatedAt: s.now, decidedBy: needsApproval ? undefined : actor(s) };
        s.refunds.unshift(rf);
        p.items?.forEach((x) => {
          const it = o.items.find((i) => i.skuId === x.skuId);
          if (it) it.refundedQty = (it.refundedQty ?? 0) + x.qty;
        });
        o.events.push({ at: s.now, kind: 'refund', label: `${p.type === 'full' ? 'Full' : 'Item'} refund ₹${p.amount} requested · ${p.reason}${needsApproval ? ' · sent for finance approval' : ''}`, by: actor(s) });
        feed(s, 'refund', `${o.id} · refund ₹${p.amount} ${needsApproval ? 'awaiting approval' : 'initiated'}`, o.id);
        if (needsApproval) notify(s, { kind: 'refund', title: 'Refund awaiting approval', body: `${o.id} · ₹${p.amount} · ${p.reason}`, href: '/payments?tab=refunds', roles: ['admin', 'finance'] });
      });
      return rf;
    },

    addNote(orderId, text) {
      set((s) => {
        findOrder(s, orderId).events.push({ at: s.now, kind: 'note', label: text, by: actor(s) });
      });
    },
    logCall(orderId, who) {
      set((s) => {
        findOrder(s, orderId).events.push({ at: s.now, kind: 'action', label: `Called the ${who} via masked number`, by: actor(s) });
      });
    },

    decideRefund(refundId, approve) {
      set((s) => {
        const rf = s.refunds.find((r) => r.id === refundId)!;
        rf.decidedBy = actor(s);
        if (approve) processRefund(s, rf);
        else {
          rf.status = 'REJECTED';
          rf.updatedAt = s.now;
          findOrder(s, rf.orderId)?.events.push({ at: s.now, kind: 'refund', label: `Refund ₹${rf.amount} rejected`, by: actor(s) });
        }
      });
    },

    setRiderOnline(riderId, online) {
      set((s) => {
        const r = s.riders.find((x) => x.id === riderId)!;
        if (online && r.status === 'OFFLINE') {
          r.status = 'AT_STORE';
          r.queuedAt = s.now;
          r.shiftStart = s.now;
        } else if (!online && r.status === 'AT_STORE') r.status = 'OFFLINE';
      });
    },

    recordDeposit(riderId, amount, day) {
      set((s) => {
        s.codDeposits.push({ id: `DEP-${s.nextSeq++}`, riderId, day: day ?? dayKey(s.now), amount, at: s.now, by: actor(s) });
      });
    },

    adjustStock(p) {
      set((s) => {
        const sku = s.skus.find((k) => k.id === p.skuId)!;
        const prod = s.products.find((x) => x.id === sku.productId)!;
        if (p.reason === 'RECEIVED') {
          const harvestedAt = p.harvestedAt ?? s.now - 2 * 3600_000;
          const b = { id: `B-${s.nextSeq++}`, skuId: p.skuId, farm: p.farm ?? prod.farm, harvestedAt, receivedAt: s.now, sellBy: p.sellBy ?? harvestedAt + prod.shelfLifeHrs * 3600_000, qty: p.qty };
          s.batches.push(b);
          s.stockMoves.unshift({ id: `SM${s.nextSeq++}`, at: s.now, skuId: p.skuId, batchId: b.id, delta: p.qty, reason: 'RECEIVED', by: actor(s), note: p.note });
          return;
        }
        // negative adjustments come out of the chosen batch, else oldest first; count corrections may be + or -
        let delta = p.reason === 'COUNT_CORRECTION' ? p.qty : -Math.abs(p.qty);
        const bs = s.batches.filter((b) => b.skuId === p.skuId).sort((a, b) => a.sellBy - b.sellBy);
        const target = p.batchId ? bs.filter((b) => b.id === p.batchId) : bs;
        if (delta > 0 && target[target.length - 1]) target[target.length - 1].qty += delta;
        else
          for (const b of target) {
            if (delta >= 0) break;
            const take = Math.min(b.qty, -delta);
            b.qty -= take;
            delta += take;
          }
        s.stockMoves.unshift({ id: `SM${s.nextSeq++}`, at: s.now, skuId: p.skuId, batchId: p.batchId, delta: p.reason === 'COUNT_CORRECTION' ? p.qty : -Math.abs(p.qty), reason: p.reason, by: actor(s), note: p.note });
      });
    },

    writeOffBatch(batchId, reason) {
      set((s) => {
        const b = s.batches.find((x) => x.id === batchId)!;
        if (b.qty <= 0) return;
        s.stockMoves.unshift({ id: `SM${s.nextSeq++}`, at: s.now, skuId: b.skuId, batchId, delta: -b.qty, reason, by: actor(s), note: reason === 'EXPIRED' ? 'Written off past sell-by' : 'Written off as damaged' });
        b.qty = 0;
      });
    },

    setSkuInApp(skuId, inApp) {
      set((s) => {
        s.skus.find((k) => k.id === skuId)!.inApp = inApp;
        feed(s, 'stock', `${nameOfSku(s, skuId)} ${inApp ? 'back in the customer app' : 'marked out of stock (hidden in app)'}`);
      });
    },
    setThreshold(skuId, n) {
      set((s) => {
        s.skus.find((k) => k.id === skuId)!.threshold = n;
      });
    },

    saveProduct(p, variants) {
      set((s) => {
        const i = s.products.findIndex((x) => x.id === p.id);
        if (i >= 0) s.products[i] = p;
        else s.products.push(p);
        const keep = new Set<string>();
        variants.forEach((v, k) => {
          const existing = s.skus.find((x) => x.id === v.id);
          if (existing) Object.assign(existing, { unit: v.unit, mrp: v.mrp, price: v.price, threshold: v.threshold, inApp: v.inApp });
          else
            s.skus.push({ id: v.id, productId: p.id, unit: v.unit, mrp: v.mrp, price: v.price, threshold: v.threshold ?? 5, inApp: v.inApp ?? true, inCarts: 0, barcode: v.barcode ?? `89060${String(90000 + s.nextSeq++ * 7).padStart(7, '0')}`.slice(0, 13), shelf: v.shelf ?? `F-1-${String(k + 1).padStart(2, '0')}` });
          keep.add(v.id);
        });
        s.skus = s.skus.filter((x) => x.productId !== p.id || keep.has(x.id));
      });
    },
    setPublished(productId, published) {
      set((s) => {
        s.products.find((p) => p.id === productId)!.published = published;
      });
    },
    saveCategories(c) {
      set((s) => {
        s.categories = c;
      });
    },
    importProducts(rows) {
      let n = 0;
      set((s) => {
        for (const { product, sku } of rows) {
          if (!s.products.some((p) => p.id === product.id)) s.products.push(product);
          const ex = s.skus.find((k) => k.id === sku.id);
          if (ex) Object.assign(ex, { mrp: sku.mrp, price: sku.price, unit: sku.unit });
          else s.skus.push(sku);
          n++;
        }
      });
      return n;
    },

    updateSettings(p) {
      set((s) => {
        Object.assign(s.settings, p);
      });
    },
    setPaused(paused, reason) {
      set((s) => {
        s.settings.paused = paused;
        s.settings.pausedAt = paused ? s.now : undefined;
        s.settings.pauseReason = paused ? reason : undefined;
        feed(s, 'alert', paused ? `Store paused new orders${reason ? ` · ${reason}` : ''}` : 'Store is live again, accepting orders');
        notify(s, { kind: 'order', title: paused ? 'New orders paused' : 'Store is live', body: paused ? `${actor(s)} paused new orders${reason ? `: ${reason}` : ''}` : `${actor(s)} resumed new orders`, href: '/settings', roles: ['admin', 'manager', 'ops'] });
      });
    },

    setBlocked(customerId, blocked, reason) {
      set((s) => {
        const c = s.customers.find((x) => x.id === customerId)!;
        c.blocked = blocked;
        c.blockReason = blocked ? reason : undefined;
      });
    },
    replyTicket(id, text) {
      set((s) => {
        const t = s.tickets.find((x) => x.id === id)!;
        t.messages.push({ from: 'agent', text, at: s.now, by: actor(s) });
        t.updatedAt = s.now;
        t.assignee = t.assignee ?? actor(s);
        if (t.status === 'open') t.status = 'pending';
      });
    },
    setTicketStatus(id, status) {
      set((s) => {
        const t = s.tickets.find((x) => x.id === id)!;
        t.status = status;
        t.updatedAt = s.now;
        t.messages.push({ from: 'system', text: `Marked ${status} by ${actor(s)}`, at: s.now });
      });
    },
    markTicketRead(id) {
      set((s) => {
        const t = s.tickets.find((x) => x.id === id);
        if (t) t.unread = false;
      });
    },
    resendOtp(orderId) {
      set((s) => {
        findOrder(s, orderId)?.events.push({ at: s.now, kind: 'action', label: 'Delivery OTP re-sent to customer by SMS', by: actor(s) });
      });
    },

    saveCoupon(c) {
      set((s) => {
        const i = s.coupons.findIndex((x) => x.code === c.code);
        if (i >= 0) s.coupons[i] = c;
        else s.coupons.unshift(c);
      });
    },
    saveBanner(b) {
      set((s) => {
        const i = s.banners.findIndex((x) => x.id === b.id);
        if (i >= 0) s.banners[i] = b;
        else s.banners.push(b);
      });
    },
    moveBanner(id, dir) {
      set((s) => {
        const list = [...s.banners].sort((a, b) => a.order - b.order);
        const i = list.findIndex((b) => b.id === id);
        const j = i + dir;
        if (j < 0 || j >= list.length) return;
        [list[i], list[j]] = [list[j], list[i]];
        list.forEach((b, k) => (s.banners.find((x) => x.id === b.id)!.order = k + 1));
      });
    },

    inviteMember(m) {
      set((s) => {
        s.team.push({ id: `U${s.nextSeq++}`, ...m, phone: '', status: 'invited', invitedAt: s.now });
      });
    },
    setMemberStatus(id, status) {
      set((s) => {
        s.team.find((x) => x.id === id)!.status = status;
      });
    },
    setMemberRole(id, role) {
      set((s) => {
        s.team.find((x) => x.id === id)!.role = role;
      });
    },

    markRead(id) {
      set((s) => {
        const n = s.notifications.find((x) => x.id === id);
        if (n) n.read = true;
      });
    },
    markAllRead() {
      set((s) => {
        const role = s.session?.role;
        s.notifications.forEach((n) => role && n.roles.includes(role) && (n.read = true));
      });
    },
  })),
);

export { computeBill };

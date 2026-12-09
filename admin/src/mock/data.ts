/**
 * Mock data module: every seed record the prototype uses comes from here.
 *
 * When the NestJS API is ready, replace `buildSeed()` with API reads and the
 * store actions in `src/lib/store.ts` with API mutations; the screens only read
 * typed state, so they should not need to change.
 */
import { AREAS, DEFAULT_ZONE, kmToPt, pointInPolygon, routeKm, routeTo, tripSeconds } from '@/lib/geo';
import { businessDayStart, computeBill, dayKey, ean13, rng, type Rng } from '@/lib/biz';
import type {
  AppNotification, Banner, Batch, Category, CodDeposit, Coupon, Customer, FeedItem, History, Order, OrderEvent,
  OrderItem, OrderState, PayMethod, Picker, Product, Refund, Rider, Sku, StockMove, Store, StoreSettings, TeamMember,
  Ticket, Trip,
} from '@/lib/types';

export const STORE: Store = {
  id: 'baner-01',
  name: 'Bagicha Farm Store',
  area: 'Baner',
  city: 'Pune',
  address: 'Plot 14, Baner–Pashan Link Rd, Baner, Pune 411045',
  location: [500, 340],
};
export const STORES: Store[] = [STORE];

const img = (n: string) => `/products/${n}.webp`;
const MIN = 60_000;
const HR = 60 * MIN;
const DAY = 24 * HR;

export const CATEGORIES: Category[] = [
  { id: 'leafy', name: 'Leafy Greens', image: img('spinach'), order: 1, visible: true },
  { id: 'daily', name: 'Daily Veggies', image: img('tomato'), order: 2, visible: true },
  { id: 'roots', name: 'Roots & Tubers', image: img('carrot'), order: 3, visible: true },
  { id: 'exotic', name: 'Exotic Picks', image: img('broccoli'), order: 4, visible: true },
  { id: 'herbs', name: 'Herbs & Seasoning', image: img('coriander'), order: 5, visible: true },
  { id: 'fruits', name: 'Seasonal Fruits', image: img('mango'), order: 6, visible: true },
  { id: 'dairy', name: 'Farm Dairy & Eggs', image: img('milk'), order: 7, visible: true },
];

const P = (id: string, name: string, local: string, category: Product['category'], farm: string, harvest: string, shelfLifeHrs: number, description: string): Product => ({
  id, name, local, category, image: img(id), farm, harvest, shelfLifeHrs, published: true, description,
});

export const PRODUCTS: Product[] = [
  P('spinach', 'Organic Spinach', 'पालक · Palak', 'leafy', 'Bagicha Home Farm', '6:10 AM today', 30, 'Tender spinach bunches, cut at sunrise.'),
  P('microgreens', 'Mixed Microgreens', 'माइक्रोग्रीन्स · Microgreens', 'leafy', 'Bagicha Polyhouse', 'Cut on order', 48, 'Radish, mustard and sunflower shoots.'),
  P('tomato', 'Desi Tomato', 'टमाटर · Tamatar', 'daily', 'Kale Farms, Nashik', '5:40 AM today', 96, 'Vine-ripened desi tomatoes.'),
  P('cucumber', 'Green Cucumber', 'खीरा · Kheera', 'daily', 'Bagicha Home Farm', '6:25 AM today', 96, 'Crisp salad cucumbers.'),
  P('capsicum', 'Green Capsicum', 'शिमला मिर्च · Shimla Mirch', 'daily', 'Kale Farms, Nashik', '5:55 AM today', 120, 'Glossy, thick-walled capsicum.'),
  P('cauliflower', 'Cauliflower', 'फूल गोभी · Phool Gobhi', 'daily', 'Shinde Organics, Junnar', 'Today', 96, 'Tight white florets.'),
  P('okra', 'Tender Okra', 'भिंडी · Bhindi', 'daily', 'Bagicha Home Farm', '6:15 AM today', 60, 'Young pods that snap clean.'),
  P('brinjal', 'Purple Brinjal', 'बैंगन · Baingan', 'daily', 'Pawar Farms, Manchar', 'Today', 96, 'Small purple bharta brinjal.'),
  P('lauki', 'Bottle Gourd', 'लौकी · Lauki', 'daily', 'Pawar Farms, Manchar', 'Today', 96, 'Pale green, tender gourd.'),
  P('carrot', 'Orange Carrot', 'गाजर · Gajar', 'roots', 'Shinde Organics, Junnar', 'Yesterday', 240, 'Sweet orange carrots.'),
  P('potato', 'Farm Potato', 'आलू · Aloo', 'roots', 'Pawar Farms, Manchar', 'Yesterday', 480, 'All-purpose potatoes.'),
  P('onion', 'Red Onion', 'प्याज़ · Pyaaz', 'roots', 'Lasalgaon Co-op', '2 days ago', 480, 'Lasalgaon red onions.'),
  P('broccoli', 'Broccoli', 'हरी गोभी · Hari Gobhi', 'exotic', 'Bagicha Polyhouse', '6:00 AM today', 72, 'Polyhouse broccoli heads.'),
  P('corn', 'Sweet Corn', 'भुट्टा · Bhutta', 'exotic', 'Bagicha Polyhouse', '5:50 AM today', 72, 'Sweet yellow cobs.'),
  P('coriander', 'Fresh Coriander', 'धनिया · Dhaniya', 'herbs', 'Bagicha Home Farm', '6:30 AM today', 36, 'Fragrant coriander with roots.'),
  P('ginger', 'Organic Ginger', 'अदरक · Adrak', 'herbs', 'Kerala Spice Co-op', '3 days ago', 336, 'Fibre-free organic ginger.'),
  P('garlic', 'Desi Garlic', 'लहसुन · Lehsun', 'herbs', 'Mandsaur Farms', '4 days ago', 720, 'Small, pungent desi garlic.'),
  P('chilli', 'Green Chilli', 'हरी मिर्च · Hari Mirch', 'herbs', 'Bagicha Home Farm', '6:20 AM today', 96, 'Medium-hot green chillies.'),
  P('lemon', 'Juicy Lemon', 'नींबू · Nimbu', 'herbs', 'Kale Farms, Nashik', 'Yesterday', 240, 'Thin-skinned juicy lemons.'),
  P('banana', 'Robusta Banana', 'केला · Kela', 'fruits', 'Jalgaon Farms', 'Ripened naturally', 96, 'Naturally ripened bananas.'),
  P('apple', 'Shimla Apple', 'सेब · Seb', 'fruits', 'Kotgarh Orchards', 'This week', 336, 'Crisp hill apples.'),
  P('mango', 'Alphonso Mango', 'हापुस · Hapus', 'fruits', 'Devgad Orchards', 'Carbide-free', 120, 'Devgad Alphonso, carbide-free.'),
  P('pomegranate', 'Bhagwa Pomegranate', 'अनार · Anaar', 'fruits', 'Solapur Farms', 'This week', 240, 'Deep red Bhagwa arils.'),
  P('paneer', 'Fresh Malai Paneer', 'पनीर · Paneer', 'dairy', 'Bagicha Dairy', 'Made this morning', 48, 'Soft paneer from A2 milk.'),
  P('milk', 'A2 Desi Cow Milk', 'दूध · Doodh', 'dairy', 'Bagicha Dairy', 'Milked 4 AM', 36, 'Gir cow A2 milk in glass bottles.'),
  P('eggs', 'Free-range Brown Eggs', 'अंडे · Ande', 'dairy', 'Mulshi Poultry', 'Collected today', 336, 'Free-range brown eggs.'),
  P('honey', 'Raw Forest Honey', 'शहद · Shahad', 'dairy', 'Western Ghats Co-op', 'Unprocessed', 8760, 'Raw, unfiltered forest honey.'),
];

/** [productId, unit, mrp, price, threshold, popularity] — 30 SKUs (three products have two pack sizes). */
const SKU_DEFS: [string, string, number, number, number, number][] = [
  ['spinach', '1 bunch (250 g)', 30, 25, 12, 9],
  ['microgreens', '50 g box', 129, 99, 5, 2],
  ['tomato', '500 g', 40, 32, 15, 12],
  ['tomato', '1 kg', 76, 60, 10, 6],
  ['cucumber', '500 g', 35, 28, 10, 6],
  ['capsicum', '250 g', 38, 30, 10, 5],
  ['cauliflower', '1 pc (~500 g)', 45, 36, 8, 4],
  ['okra', '250 g', 30, 24, 10, 5],
  ['brinjal', '500 g', 42, 34, 8, 3],
  ['lauki', '1 pc (~700 g)', 36, 29, 6, 3],
  ['carrot', '500 g', 48, 38, 10, 6],
  ['potato', '1 kg', 50, 42, 15, 10],
  ['potato', '2 kg', 98, 80, 8, 4],
  ['onion', '1 kg', 56, 46, 15, 11],
  ['broccoli', '1 pc (~300 g)', 99, 79, 6, 3],
  ['corn', '2 pcs', 50, 40, 6, 3],
  ['coriander', '1 bunch (100 g)', 20, 15, 15, 12],
  ['ginger', '100 g', 24, 18, 10, 6],
  ['garlic', '100 g', 28, 22, 10, 6],
  ['chilli', '100 g', 14, 10, 10, 8],
  ['lemon', '4 pcs', 25, 20, 10, 7],
  ['banana', '6 pcs', 55, 45, 10, 7],
  ['apple', '4 pcs (~600 g)', 180, 149, 6, 3],
  ['mango', '3 pcs', 320, 249, 5, 3],
  ['pomegranate', '2 pcs', 150, 119, 6, 3],
  ['paneer', '200 g', 110, 95, 8, 6],
  ['milk', '1 L glass bottle', 99, 89, 12, 10],
  ['milk', '500 ml glass bottle', 55, 49, 10, 5],
  ['eggs', '6 pcs', 84, 72, 10, 7],
  ['honey', '250 g jar', 249, 199, 4, 2],
];

const AISLE: Record<Product['category'], string> = { leafy: 'A', herbs: 'A', daily: 'B', exotic: 'B', roots: 'C', fruits: 'D', dairy: 'E' };

export const POPULARITY: Record<string, number> = {};

function buildSkus(): Sku[] {
  const slot: Record<string, number> = {};
  return SKU_DEFS.map(([pid, unit, mrp, price, threshold, pop], i) => {
    const prod = PRODUCTS.find((p) => p.id === pid)!;
    const aisle = AISLE[prod.category];
    const n = (slot[aisle] = (slot[aisle] ?? 0) + 1);
    const id = SKU_DEFS.filter((d) => d[0] === pid).length > 1 ? `${pid}-${unit.split(' ')[0].replace(/[^0-9]/g, '') || i}${/kg|ml|L/.exec(unit)?.[0] ?? ''}`.toLowerCase() : pid;
    POPULARITY[id] = pop;
    return {
      id,
      productId: pid,
      unit,
      mrp,
      price,
      barcode: ean13(`890601${String(2000 + i * 7).padStart(6, '0')}`),
      shelf: `${aisle}-${Math.ceil(n / 3)}-${String(((n - 1) % 3) * 2 + 1).padStart(2, '0')}`,
      inApp: true,
      threshold,
      inCarts: 0,
    };
  });
}

const FIRST = ['Priya', 'Rohan', 'Ananya', 'Kunal', 'Sneha', 'Aditya', 'Meera', 'Siddharth', 'Kavya', 'Nikhil', 'Isha', 'Varun', 'Tanvi', 'Omkar', 'Riya', 'Harsh', 'Pooja', 'Aarav', 'Shruti', 'Yash', 'Neelam', 'Arjun', 'Gauri', 'Tejas', 'Divya', 'Kabir', 'Aditi', 'Manish', 'Sanika', 'Rahul', 'Ira', 'Ketan', 'Mrunal', 'Vivek', 'Shreya', 'Amol', 'Rucha', 'Faisal', 'Nandini', 'Chinmay'];
const LAST = ['Kulkarni', 'Deshpande', 'Joshi', 'Patil', 'Shah', 'Iyer', 'Menon', 'Gokhale', 'Bhide', 'Rao', 'Nair', 'Kapoor', 'Sathe', 'Apte', 'Chitale', 'Mehta', 'Khan', 'Sharma', 'Ranade', 'Pande'];
const SOCIETIES = ['Green Valley Apts', 'Mont Vert Belair', 'Kumar Primavera', 'Pride Platinum', 'Amar Westside', 'Sai Kunj', 'Rohan Leher', 'Mahindra Antheia', 'Kolte Patil Western Ave', 'Nyati Eternity', 'Sobha Ivory', 'Paranjape Blue Ridge', 'Vilas Javdekar Yashwin', 'Park Express', 'Kalpataru Jade'];

const RIDER_FIRST = ['Rahul', 'Sameer', 'Ganesh', 'Akash', 'Vijay', 'Irfan', 'Mahesh', 'Rohit', 'Kiran', 'Deepak', 'Sachin', 'Santosh', 'Ajay', 'Nitin', 'Prakash', 'Sagar', 'Amit', 'Swapnil', 'Tushar', 'Raju', 'Ashok', 'Imtiyaz', 'Pravin', 'Sunny', 'Vishal', 'Anil'];
const RIDER_LAST = ['Pawar', 'Shaikh', 'More', 'Jadhav', 'Gaikwad', 'Khan', 'Bhosale', 'Salunkhe', 'Chavan', 'Yadav', 'Kamble', 'Shinde', 'Mane', 'Kadam', 'Thorat', 'Waghmare', 'Sayyed', 'Lokhande', 'Kale', 'Gawade', 'Dhotre', 'Mulla', 'Sonawane', 'Ghule', 'Raut', 'Nimbalkar'];
const TINTS = ['#E4F4E8', '#FFF1DC', '#E8EEF8', '#FDECE4', '#F1ECFB', '#E6F5F3'];

export const PICKERS: Picker[] = [
  { id: 'p1', name: 'Jatin1', status: 'active', station: 'Station 1 · Tablet' },
  { id: 'p2', name: 'Asha Waghmare', status: 'active', station: 'Station 2' },
  { id: 'p3', name: 'Imran Sayyed', status: 'active', station: 'Station 3' },
  { id: 'p4', name: 'Pooja Nikam', status: 'active', station: 'Station 4' },
  { id: 'p5', name: 'Ravi Ghadge', status: 'active', station: 'Station 5' },
  { id: 'p6', name: 'Lata Sonawane', status: 'break', station: 'Station 6' },
];
/** The picker who uses the tablet in the demo; background simulation leaves their orders alone. */
export const DEMO_PICKER_ID = 'p1';

export const DEMO_USERS: Record<'admin' | 'manager' | 'picker' | 'ops' | 'finance', { name: string; email: string; phone: string; title: string }> = {
  admin: { name: 'Jatin', email: 'jatin@bagicha.farm', phone: '+91 98220 41190', title: 'Owner' },
  manager: { name: 'Parth', email: 'parth@bagicha.farm', phone: '+91 98500 12873', title: 'Store manager' },
  picker: { name: 'Jatin1', email: 'jatin1@bagicha.farm', phone: '+91 90110 55821', title: 'Picker / packer' },
  ops: { name: 'Parth1', email: 'parth1@bagicha.farm', phone: '+91 97300 66412', title: 'Ops & support' },
  finance: { name: 'Jatin2', email: 'jatin2@bagicha.farm', phone: '+91 99230 70155', title: 'Finance' },
};

export const DEFAULT_SETTINGS: StoreSettings = {
  hoursOpen: '06:00',
  hoursClose: '23:00',
  etaMin: 14,
  etaBoost: 0,
  minOrder: 99,
  deliveryFee: 25,
  freeAbove: 199,
  handling: 4,
  radiusKm: 3,
  polygon: DEFAULT_ZONE,
  paused: false,
  autoAssignRider: true,
  acceptTimeoutSec: 30,
  pickTargetSec: 120,
};

const gatewayId = (r: Rng, method: PayMethod, orderId: string) => {
  if (method === 'COD') return `cod_${orderId.replace('BG-', '')}`;
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  return `pay_${Array.from({ length: 14 }, () => chars[Math.floor(r.next() * chars.length)]).join('')}`;
};

export interface DraftCtx {
  id: string;
  now: number;
  customers: Customer[];
  skus: Sku[];
  settings: StoreSettings;
  canSell?: (skuId: string, qty: number) => boolean;
}

/** Builds a new customer order as it would arrive from the customer app. */
export function draftOrder(r: Rng, ctx: DraftCtx): Order {
  const customer = r.pick(ctx.customers.filter((c) => !c.blocked));
  const address = customer.addresses.length > 1 && r.chance(0.2) ? customer.addresses[1] : customer.addresses[0];
  const n = r.weighted([1, 2, 3, 4, 5, 6, 7], (k) => [10, 18, 22, 20, 14, 9, 5][k - 1]);
  const pool = ctx.skus.filter((s) => s.inApp && (!ctx.canSell || ctx.canSell(s.id, 1)));
  const items: OrderItem[] = [];
  for (let i = 0; i < n && pool.length; i++) {
    const s = r.weighted(pool, (x) => POPULARITY[x.id] ?? 1);
    pool.splice(pool.indexOf(s), 1);
    let qty = r.weighted([1, 2, 3], (q) => [75, 20, 5][q - 1]);
    if (ctx.canSell && !ctx.canSell(s.id, qty)) qty = 1;
    items.push({ skuId: s.id, qty, price: s.price, mrp: s.mrp, status: 'OK', picked: 0 });
  }
  const sub = items.reduce((t, i) => t + i.price * i.qty, 0);
  const coupon = sub >= 299 && r.chance(0.45) ? 'FRESH50' : r.chance(0.04) ? 'FIRSTHARVEST' : undefined;
  const tip = r.chance(0.25) ? r.pick([10, 20, 30]) : 0;
  const method = r.weighted(['UPI', 'COD', 'CARD', 'WALLET'] as PayMethod[], (m) => ({ UPI: 55, COD: 20, CARD: 15, WALLET: 10 })[m]);
  const route = routeTo(address.pos, r.chance(0.5));
  return {
    id: ctx.id,
    storeId: STORE.id,
    customerId: customer.id,
    address,
    createdAt: ctx.now,
    state: 'CREATED',
    stamps: { CREATED: ctx.now },
    etaMin: ctx.settings.etaMin + ctx.settings.etaBoost,
    items,
    bill: computeBill(items, ctx.settings, coupon, tip),
    couponCode: coupon,
    payment: { method, status: method === 'COD' ? 'cod_due' : 'pending', gatewayId: gatewayId(r, method, ctx.id) },
    otp: String(r.int(1000, 9999)),
    otpVerified: false,
    route,
    routeKm: Math.round(routeKm(route) * 10) / 10,
    events: [{ at: ctx.now, kind: 'state', state: 'CREATED', label: 'Order placed in the app', by: customer.name }],
    autopilot: true,
    flags: {},
  };
}

const ev = (at: number, state: OrderState, label: string, by?: string): OrderEvent => ({ at, kind: 'state', state, label, by });

export interface Seed {
  now: number;
  categories: Category[];
  products: Product[];
  skus: Sku[];
  batches: Batch[];
  stockMoves: StockMove[];
  customers: Customer[];
  orders: Order[];
  riders: Rider[];
  pickers: Picker[];
  refunds: Refund[];
  codDeposits: CodDeposit[];
  tickets: Ticket[];
  coupons: Coupon[];
  banners: Banner[];
  team: TeamMember[];
  notifications: AppNotification[];
  feed: FeedItem[];
  settings: StoreSettings;
  history: History;
  nextOrderNo: number;
  nextSeq: number;
}

export function buildSeed(now: number): Seed {
  const r = rng(20512);
  const settings: StoreSettings = { ...DEFAULT_SETTINGS, polygon: DEFAULT_SETTINGS.polygon.map((p) => [...p] as [number, number]) };
  const skus = buildSkus();
  const skuById = Object.fromEntries(skus.map((s) => [s.id, s]));
  const prodById = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));
  const dayStart = businessDayStart(now);
  let seq = 1;
  const uid = (p: string) => `${p}-${(seq++).toString(36).toUpperCase().padStart(4, '0')}`;

  // ---------- customers ----------
  // 160 customers: every first name pairs with four different surnames, so no two share a full name.
  const customers: Customer[] = Array.from({ length: FIRST.length * 4 }, (_, i) => {
    const first = FIRST[i % FIRST.length];
    const last = LAST[(i * 7 + Math.floor(i / FIRST.length) * 3) % LAST.length];
    const mkAddr = (label: string): Customer['addresses'][number] => {
      for (;;) {
        const area = r.pick(AREAS);
        const pos = kmToPt(area.at[0] + r.float(-0.45, 0.45), area.at[1] + r.float(-0.45, 0.45));
        if (!pointInPolygon(pos, settings.polygon)) continue;
        const flat = `${r.pick(['A', 'B', 'C', 'D'])}-${r.int(1, 18)}0${r.int(1, 4)}`;
        return { label, line: `${flat}, ${r.pick(SOCIETIES)}`, area: area.name, pos: [Math.round(pos[0]), Math.round(pos[1])] };
      }
    };
    const addresses = [mkAddr('Home')];
    if (r.chance(0.35)) addresses.push(mkAddr(r.chance(0.6) ? 'Work' : "Parents'"));
    const isNew = r.chance(0.18);
    const joinedAt = now - (isNew ? r.int(1, 25) : r.int(30, 420)) * DAY;
    const nHist = isNew ? 1 : r.int(1, 14);
    const history = Array.from({ length: nHist }, (_, k) => ({
      id: `BG-${12000 + i * 40 + k}`,
      at: now - r.int(1, Math.min(120, Math.floor((now - joinedAt) / DAY) + 1)) * DAY - r.int(0, 12) * HR,
      total: r.int(110, 720),
      items: r.int(1, 7),
      status: (r.chance(0.95) ? 'DELIVERED' : 'CANCELLED') as OrderState,
    })).sort((a, b) => b.at - a.at);
    return {
      id: `C${1001 + i}`,
      name: `${first} ${last}`,
      phone: `+91 ${r.pick(['98', '97', '99', '90', '88', '70'])}${r.int(100, 999)} ${r.int(10000, 99999)}`,
      email: `${first.toLowerCase()}.${last.toLowerCase()}@${r.pick(['gmail.com', 'outlook.com', 'yahoo.in'])}`,
      joinedAt,
      addresses,
      blocked: false,
      history,
    };
  });
  customers[33].blocked = true;
  customers[33].blockReason = 'Repeated COD refusals (4 in 30 days)';

  // ---------- riders & pickers ----------
  const riders: Rider[] = RIDER_FIRST.map((f, i) => ({
    id: `R${String(i + 1).padStart(2, '0')}`,
    name: `${f} ${RIDER_LAST[i]}`,
    phone: `+91 9${r.int(100, 999)}${r.int(10, 99)} ${r.int(10000, 99999)}`,
    vehicle: `${r.chance(0.7) ? 'EV scooter' : 'Bike'} · MH12 ${r.pick(['AB', 'KQ', 'TL', 'VX', 'HZ'])} ${r.int(1000, 9999)}`,
    avatarTint: TINTS[i % TINTS.length],
    status: i >= 22 ? 'OFFLINE' : 'AT_STORE',
    queuedAt: now - (30 - i) * MIN,
    rating: Math.round(r.float(4.3, 4.95) * 10) / 10,
    trips: [],
    shiftStart: i >= 22 ? dayStart : dayStart + (i % 3) * 2 * HR,
  }));
  const onlineRiders = riders.slice(0, 22);
  // R23–R26 rode the 06:00–12:00 morning shift and have signed off; their cash is reconciled.
  const morningRiders = riders.slice(22);
  const MORNING_END = dayStart + 6 * HR;
  const pickers = PICKERS.map((p) => ({ ...p }));

  // ---------- today's completed orders ----------
  const HOURLY: Record<number, number> = { 6: 14, 7: 28, 8: 36, 9: 30, 10: 22, 11: 18, 12: 20, 13: 19, 14: 15, 15: 15, 16: 18, 17: 26, 18: 34, 19: 40, 20: 38, 21: 28, 22: 14 };
  const orders: Order[] = [];
  const refunds: Refund[] = [];
  let orderNo = 21240;
  const histEnd = now - 18 * MIN;
  const times: number[] = [];
  for (let t = dayStart; t < histEnd; t += HR) {
    const h = new Date(t).getHours();
    const n = Math.round((HOURLY[h] ?? 4) * r.float(0.85, 1.1));
    for (let k = 0; k < n; k++) {
      const at = t + r.next() * HR;
      if (at < histEnd) times.push(at);
    }
  }
  times.sort((a, b) => a - b);
  const autoPickers = pickers.filter((p) => p.id !== 'p6');
  const CANCEL_MIX = ['Customer requested', 'Payment failed', 'Items unavailable', 'Customer requested', 'Address not serviceable', 'Payment failed', 'Duplicate order', 'No rider available'];
  for (const t0 of times) {
    const o = draftOrder(r, { id: `BG-${orderNo++}`, now: t0, customers, skus, settings });
    o.autopilot = false;
    const c = customers.find((x) => x.id === o.customerId)!;
    const online = o.payment.method !== 'COD';
    let t = t0;
    if (online) {
      t += r.int(3, 9) * 1000;
      o.stamps.PAYMENT_PENDING = t0 + 1000;
      o.events.push(ev(t0 + 1000, 'PAYMENT_PENDING', `Awaiting ${o.payment.method} payment`));
    }
    const roll = r.next();
    if (roll < 0.035) {
      const reason = online && r.chance(0.5) ? 'Payment failed' : r.pick(CANCEL_MIX);
      o.state = 'CANCELLED';
      o.cancelReason = reason;
      o.stamps.CANCELLED = t + r.int(10, 200) * 1000;
      o.payment.status = reason === 'Payment failed' ? 'failed' : online ? 'refunded' : 'cod_due';
      if (reason === 'Payment failed') o.payment.failReason = r.pick(['UPI collect request expired', 'Bank declined', 'Insufficient funds']);
      o.events.push({ at: o.stamps.CANCELLED, kind: 'state', state: 'CANCELLED', label: `Cancelled: ${reason}`, by: reason === 'Payment failed' ? 'System' : 'Parth1' });
      if (online && reason !== 'Payment failed') {
        refunds.push({ id: uid('RF'), orderId: o.id, customerId: o.customerId, amount: o.bill.total, type: 'full', reason: 'Order cancelled', source: 'auto', method: 'Original payment', status: 'PROCESSED', createdAt: o.stamps.CANCELLED, createdBy: 'System', updatedAt: o.stamps.CANCELLED + 40_000, gatewayRef: `rfnd_${o.payment.gatewayId.slice(4, 14)}` });
      }
      orders.push(o);
      c.history.unshift({ id: o.id, at: t0, total: o.bill.total, items: o.items.length, status: 'CANCELLED' });
      continue;
    }
    o.stamps.CONFIRMED = t;
    o.promiseAt = t + o.etaMin * MIN;
    o.payment.status = online ? 'captured' : 'cod_due';
    o.events.push(ev(t, 'CONFIRMED', online ? 'Payment captured · order confirmed' : 'COD order confirmed', 'System'));
    const picker = r.pick(autoPickers);
    o.pickerId = picker.id;
    t += r.int(10, 70) * 1000;
    o.stamps.PICKING = t;
    o.events.push(ev(t, 'PICKING', `Picker ${picker.name} started picking`, 'Parth'));
    t += r.int(55, 150) * 1000;
    if (r.chance(0.05) && o.items.length > 1) {
      const it = o.items[o.items.length - 1];
      it.status = 'OOS';
      it.refundedQty = it.qty;
      const amt = it.price * it.qty;
      refunds.push({ id: uid('RF'), orderId: o.id, customerId: o.customerId, amount: amt, type: 'item', items: [{ skuId: it.skuId, qty: it.qty }], reason: 'Item out of stock', source: 'auto', method: online ? 'Original payment' : 'COD adjustment', status: 'PROCESSED', createdAt: t - 20_000, createdBy: picker.name, updatedAt: t + 30_000, gatewayRef: online ? `rfnd_${o.payment.gatewayId.slice(4, 14)}` : undefined });
      o.events.push({ at: t - 20_000, kind: 'refund', label: `${prodById[skuById[it.skuId].productId].name} out of stock · ₹${amt} auto-refund`, by: picker.name });
    }
    o.items.forEach((i) => (i.picked = i.status === 'OK' ? i.qty : 0));
    o.bags = o.items.length > 4 ? 2 : 1;
    o.stamps.PACKED = t;
    o.events.push(ev(t, 'PACKED', `Packed in ${o.bags} bag${o.bags > 1 ? 's' : ''}`, picker.name));
    const rider = t < MORNING_END - 20 * MIN && r.chance(0.35) ? r.pick(morningRiders) : r.pick(onlineRiders);
    o.riderId = rider.id;
    t += r.int(12, 80) * 1000;
    o.stamps.OUT_FOR_DELIVERY = t;
    o.events.push(ev(t, 'OUT_FOR_DELIVERY', `${rider.name} picked up the order`, rider.name));
    const trip = tripSeconds(o.routeKm) * r.float(0.8, 1.2) * 1000;
    const delivered = t + trip;
    if (delivered > now - 2 * MIN) {
      orders.push(o);
      o.state = 'CANCELLED';
      o.cancelReason = 'Customer requested';
      continue;
    }
    o.arrivedAt = delivered - 30_000;
    o.otpVerified = true;
    o.stamps.DELIVERED = delivered;
    o.state = 'DELIVERED';
    if (!online) o.payment.status = 'cod_collected';
    o.events.push({ at: delivered - 30_000, kind: 'rider', label: 'Rider reached the doorstep' });
    o.events.push(ev(delivered, 'DELIVERED', 'Delivered · OTP verified', rider.name));
    const refunded = refunds.filter((x) => x.orderId === o.id).reduce((s, x) => s + x.amount, 0);
    if (o.items.some((i) => i.status === 'OOS') && online) o.payment.status = 'partially_refunded';
    rider.trips.push({ orderId: o.id, start: t, end: delivered, km: o.routeKm, cod: online ? 0 : o.bill.total - refunded, onTime: delivered <= o.promiseAt });
    // a few post-delivery complaints refunded
    if (r.chance(0.02)) {
      const it = o.items[0];
      const amt = it.price;
      refunds.push({ id: uid('RF'), orderId: o.id, customerId: o.customerId, amount: amt, type: 'item', items: [{ skuId: it.skuId, qty: 1 }], reason: r.pick(['Item damaged or spoiled', 'Quality complaint', 'Item missing in bag']), source: 'manual', method: online ? 'Original payment' : 'Bagicha wallet', status: 'PROCESSED', createdAt: delivered + 40 * MIN, createdBy: 'Parth1', updatedAt: delivered + 50 * MIN, decidedBy: 'Jatin2', gatewayRef: `rfnd_${o.payment.gatewayId.slice(4, 14)}` });
    }
    orders.push(o);
    c.history.unshift({ id: o.id, at: t0, total: o.bill.total, items: o.items.length, status: 'DELIVERED' });
  }
  // remove orders that couldn't finish before "now" (they were placeholders)
  for (let i = orders.length - 1; i >= 0; i--) if (orders[i].state === 'CANCELLED' && !orders[i].stamps.CANCELLED) orders.splice(i, 1);
  const kept = new Set(orders.map((o) => o.id));
  for (let i = refunds.length - 1; i >= 0; i--) if (!kept.has(refunds[i].orderId)) refunds.splice(i, 1);

  // ---------- live orders at boot ----------
  const live = (stateAgoSec: number, build: (o: Order, conf: number) => void) => {
    const conf = now - stateAgoSec * 1000;
    const o = draftOrder(r, { id: `BG-${orderNo++}`, now: conf - 6000, customers, skus, settings });
    o.stamps.CONFIRMED = conf;
    o.promiseAt = conf + o.etaMin * MIN;
    o.state = 'CONFIRMED';
    o.payment.status = o.payment.method === 'COD' ? 'cod_due' : 'captured';
    if (o.payment.method !== 'COD') {
      o.stamps.PAYMENT_PENDING = conf - 5000;
      o.events.push(ev(conf - 5000, 'PAYMENT_PENDING', `Awaiting ${o.payment.method} payment`));
    }
    o.events.push(ev(conf, 'CONFIRMED', o.payment.method === 'COD' ? 'COD order confirmed' : 'Payment captured · order confirmed', 'System'));
    build(o, conf);
    orders.push(o);
    return o;
  };
  const startPicking = (o: Order, at: number, pickerId: string) => {
    const pk = pickers.find((p) => p.id === pickerId)!;
    o.pickerId = pk.id;
    o.state = 'PICKING';
    o.stamps.PICKING = at;
    o.events.push(ev(at, 'PICKING', `Picker ${pk.name} started picking`, 'Parth'));
  };
  const pack = (o: Order, at: number) => {
    o.items.forEach((i) => (i.picked = i.qty));
    o.bags = o.items.length > 4 ? 2 : 1;
    o.state = 'PACKED';
    o.stamps.PACKED = at;
    o.events.push(ev(at, 'PACKED', `Packed in ${o.bags} bag${o.bags > 1 ? 's' : ''}`, pickers.find((p) => p.id === o.pickerId)?.name));
  };
  const dispatch = (o: Order, at: number, rider: Rider) => {
    o.riderId = rider.id;
    o.state = 'OUT_FOR_DELIVERY';
    o.stamps.OUT_FOR_DELIVERY = at;
    o.events.push(ev(at, 'OUT_FOR_DELIVERY', `${rider.name} picked up the order`, rider.name));
    rider.status = 'ON_DELIVERY';
    rider.orderId = o.id;
    rider.route = { pts: o.route, start: at, end: at + tripSeconds(o.routeKm) * 1000, dir: 'out' };
  };
  live(9 * 60, (o, c) => { startPicking(o, c + 30_000, 'p2'); pack(o, c + 120_000); dispatch(o, now - 240_000, riders[0]); });
  live(6 * 60, (o, c) => { startPicking(o, c + 20_000, 'p3'); pack(o, c + 110_000); dispatch(o, now - 100_000, riders[1]); });
  live(13 * 60 + 10, (o, c) => {
    startPicking(o, c + 70_000, 'p4');
    pack(o, c + 240_000);
    dispatch(o, now - 300_000, riders[2]);
    riders[2].route!.end = now + 25_000;
  });
  live(11 * 60, (o, c) => { startPicking(o, c + 40_000, 'p5'); pack(o, c + 160_000); dispatch(o, now - 380_000, riders[3]); riders[3].route!.end = now + 70_000; });
  live(4 * 60, (o, c) => { startPicking(o, c + 25_000, 'p2'); pack(o, now - 15_000); });
  live(2 * 60, (o) => { startPicking(o, now - 70_000, 'p3'); o.pickDoneAt = now + 25_000; o.items.forEach((i, k) => (i.picked = k < o.items.length - 1 ? i.qty : 0)); });
  live(60, (o) => { startPicking(o, now - 35_000, 'p4'); o.pickDoneAt = now + 60_000; });
  live(45, (o) => { o.autoPickAt = now + 25_000; });
  live(12, (o) => { o.autoPickAt = now + 55_000; });

  // returning riders
  [4, 5, 6].forEach((ri, k) => {
    const rd = riders[ri];
    const area = AREAS[(k * 3 + 1) % AREAS.length];
    const from = kmToPt(area.at[0], area.at[1]);
    const pts = routeTo(from, k % 2 === 0).reverse();
    const dur = tripSeconds(routeKm(pts)) * 700;
    rd.status = 'RETURNING';
    rd.route = { pts, start: now - dur * (0.3 + k * 0.2), end: now + dur * (0.7 - k * 0.2), dir: 'back' };
  });
  // queue: riders at store, FIFO by queuedAt; one has been idle for a while
  riders.filter((x) => x.status === 'AT_STORE').forEach((x, k) => (x.queuedAt = now - (24 - k) * MIN + k * 20_000));
  riders[7].queuedAt = now - 23 * MIN;

  // ---------- inventory ----------
  const batches: Batch[] = [];
  const stockMoves: StockMove[] = [];
  const todayMorning = dayStart - 30 * MIN; // 05:30
  for (const s of skus) {
    const prod = prodById[s.productId];
    const life = prod.shelfLifeHrs * HR;
    const fresh = Math.min(life / 2, 30 * HR);
    const mk = (harvestedAt: number, qty: number) => {
      const b: Batch = { id: uid('B'), skuId: s.id, farm: prod.farm, harvestedAt, receivedAt: harvestedAt + r.int(40, 120) * MIN, sellBy: harvestedAt + life, qty };
      batches.push(b);
      stockMoves.push({ id: uid('SM'), at: b.receivedAt, skuId: s.id, batchId: b.id, delta: qty, reason: 'RECEIVED', by: 'Parth', note: `GRN from ${prod.farm}` });
      return b;
    };
    const pop = POPULARITY[s.id] ?? 2;
    mk(todayMorning - r.int(0, 50) * MIN - (life > 72 * HR ? r.int(10, 40) * HR : 0), r.int(4, 8) * pop);
    if (r.chance(0.6) || life <= 48 * HR) mk(todayMorning - Math.min(fresh, life - r.int(2, 9) * HR), r.int(2, 5) + (pop > 6 ? 3 : 0));
  }
  // engineered situations for the demo
  const bySku = (id: string) => batches.filter((b) => b.skuId === id);
  bySku('microgreens').forEach((b) => (b.qty = 0));
  skus.find((s) => s.id === 'microgreens')!.inApp = false;
  bySku('broccoli').forEach((b, i) => (b.qty = i === 0 ? 5 : 0));
  bySku('honey').forEach((b) => (b.qty = 3));
  bySku('mango').forEach((b, i) => (b.qty = i === 0 ? 6 : 0));
  const lauki = bySku('lauki');
  lauki[lauki.length - 1].sellBy = now - 50 * MIN;
  lauki[lauki.length - 1].qty = 3;
  const sp = bySku('spinach');
  sp[sp.length - 1].sellBy = now + 2 * HR + 10 * MIN;
  const cor = bySku('coriander');
  cor[cor.length - 1].sellBy = now + 4 * HR;
  const mlk = bySku('milk-1l');
  mlk[mlk.length - 1].sellBy = now + 5 * HR;
  stockMoves.push({ id: uid('SM'), at: now - 3 * HR, skuId: 'tomato-500', delta: -3, reason: 'DAMAGED', by: 'Jatin1', note: 'Crushed in crate' });
  stockMoves.push({ id: uid('SM'), at: now - 2 * HR, skuId: 'spinach', delta: -4, reason: 'EXPIRED', by: 'Parth', note: 'Wilted · yesterday batch' });
  stockMoves.push({ id: uid('SM'), at: now - 70 * MIN, skuId: 'eggs', delta: -2, reason: 'COUNT_CORRECTION', by: 'Parth', note: 'Cycle count' });
  stockMoves.push({ id: uid('SM'), at: now - 40 * MIN, skuId: 'paneer', delta: 12, reason: 'RECEIVED', by: 'Parth', note: 'Second dairy run' });
  skus.forEach((s) => (s.inCarts = r.int(0, Math.max(1, Math.round((POPULARITY[s.id] ?? 2) / 3)))));
  stockMoves.sort((a, b) => b.at - a.at);

  // ---------- refunds waiting for a decision ----------
  const delivered = orders.filter((o) => o.state === 'DELIVERED');
  const d1 = delivered[delivered.length - 8];
  const d2 = delivered[delivered.length - 20];
  refunds.push({ id: uid('RF'), orderId: d1.id, customerId: d1.customerId, amount: d1.items[0].price, type: 'item', items: [{ skuId: d1.items[0].skuId, qty: 1 }], reason: 'Item damaged or spoiled', source: 'manual', method: d1.payment.method === 'COD' ? 'Bagicha wallet' : 'Original payment', status: 'PENDING_APPROVAL', createdAt: now - 12 * MIN, createdBy: 'Parth1', updatedAt: now - 12 * MIN });
  refunds.push({ id: uid('RF'), orderId: d2.id, customerId: d2.customerId, amount: 40, type: 'item', reason: 'Late delivery goodwill', source: 'manual', method: 'Bagicha wallet', status: 'PENDING_APPROVAL', createdAt: now - 34 * MIN, createdBy: 'Kavya Iyer', updatedAt: now - 34 * MIN });
  refunds.sort((a, b) => b.createdAt - a.createdAt);

  // ---------- COD deposits for today ----------
  // Riders on shift have deposited part of their cash; the morning shift has signed off,
  // and two of them came up short so finance has something to chase.
  const codDeposits: CodDeposit[] = [];
  const today = dayKey(now);
  riders.forEach((rd, i) => {
    if (i >= 22) {
      const cash = rd.trips.reduce((s, t) => s + t.cod, 0);
      const short = i === 23 ? 180 : i === 25 ? 65 : 0;
      if (cash > 0) codDeposits.push({ id: uid('DEP'), riderId: rd.id, day: today, amount: Math.max(0, cash - short), at: Math.min(now, MORNING_END + 10 * MIN), by: 'Parth' });
      return;
    }
    const early = rd.trips.filter((t) => t.end < now - 90 * MIN).reduce((s, t) => s + t.cod, 0);
    if (early > 0 && i % 4 !== 3) codDeposits.push({ id: uid('DEP'), riderId: rd.id, day: today, amount: early, at: now - 80 * MIN, by: 'Parth' });
  });

  // ---------- support ----------
  const ofd = orders.filter((o) => o.state === 'OUT_FOR_DELIVERY');
  const late = ofd.sort((a, b) => (a.promiseAt ?? 0) - (b.promiseAt ?? 0))[0];
  const cust = (id: string) => customers.find((c) => c.id === id)!;
  const pname = (skuId: string) => prodById[skuById[skuId].productId].name;
  const tk = (id: string, o: Order | undefined, customerId: string, subject: string, status: Ticket['status'], priority: Ticket['priority'], ago: number, msgs: [Ticket['messages'][number]['from'], string, number][], assignee?: string): Ticket => ({
    id, orderId: o?.id, customerId, subject, status, priority, createdAt: now - ago * MIN, updatedAt: now - msgs[msgs.length - 1][2] * MIN, assignee, unread: status === 'open',
    messages: msgs.map(([from, text, a]) => ({ from, text, at: now - a * MIN, by: from === 'agent' ? assignee : undefined })),
  });
  const dl = (k: number) => delivered[delivered.length - k];
  const tickets: Ticket[] = [
    tk('T-3108', late, late.customerId, 'Rider has not arrived yet', 'open', 'high', 2, [['customer', 'It has been 13 minutes, where is my order? Guests are waiting.', 2]]),
    tk('T-3107', dl(5), dl(5).customerId, `Damaged ${pname(dl(5).items[0].skuId).toLowerCase()} in my bag`, 'open', 'normal', 9, [['customer', `The ${pname(dl(5).items[0].skuId).toLowerCase()} was crushed when the bag arrived. Photo attached.`, 9], ['system', 'Photo: IMG_4821.jpg', 9]]),
    tk('T-3106', dl(30), dl(30).customerId, 'Coriander missing from order', 'open', 'normal', 24, [['customer', 'Coriander bunch was not in the bag but I was charged.', 24]]),
    tk('T-3105', d1, d1.customerId, 'Refund not received yet', 'pending', 'normal', 15, [['customer', 'You said you would refund the spoiled item. When will it reach me?', 15], ['agent', 'Sorry about that! I have raised a refund, it is with finance for approval. You will get an SMS once it is processed.', 12]], 'Parth1'),
    tk('T-3104', dl(40), dl(40).customerId, 'Delivery OTP not received', 'pending', 'low', 70, [['customer', 'I did not get the OTP SMS.', 70], ['agent', 'I have resent the OTP. It is also visible on the order tracking screen in the app.', 68]], 'Kavya Iyer'),
    tk('T-3103', dl(60), dl(60).customerId, 'Change delivery address', 'resolved', 'low', 150, [['customer', 'Can you deliver to my office instead?', 150], ['agent', 'Done, the rider has the updated address.', 148], ['customer', 'Thanks!', 147]], 'Parth1'),
    tk('T-3102', dl(90), dl(90).customerId, 'Want to cancel my order', 'resolved', 'normal', 260, [['customer', 'Please cancel, ordered by mistake.', 260], ['agent', 'Cancelled and refunded to your UPI. It takes 2–3 working days.', 258]], 'Kavya Iyer'),
  ];

  // ---------- offers & content ----------
  const coupons: Coupon[] = [
    { code: 'FRESH50', title: 'Flat ₹50 off', kind: 'flat', value: 50, minOrder: 299, validFrom: now - 40 * DAY, validTo: now + 50 * DAY, usageCount: 1284, newUsersOnly: false, active: true },
    { code: 'FIRSTHARVEST', title: '20% off first order', kind: 'percent', value: 20, maxOff: 100, minOrder: 0, validFrom: now - 90 * DAY, validTo: now + 90 * DAY, usageCount: 412, newUsersOnly: true, active: true },
    { code: 'MORNING15', title: '15% off before 9 AM', kind: 'percent', value: 15, maxOff: 60, minOrder: 249, validFrom: now - 10 * DAY, validTo: now + 20 * DAY, usageCount: 238, usageLimit: 2000, newUsersOnly: false, active: true },
    { code: 'WEEKEND75', title: '₹75 off weekend baskets', kind: 'flat', value: 75, minOrder: 499, validFrom: now + 4 * DAY, validTo: now + 6 * DAY, usageCount: 0, usageLimit: 500, newUsersOnly: false, active: true },
    { code: 'DAIRYDEAL', title: '₹30 off dairy', kind: 'flat', value: 30, minOrder: 199, validFrom: now - 60 * DAY, validTo: now - 5 * DAY, usageCount: 903, newUsersOnly: false, active: false },
  ];
  const banners: Banner[] = [
    { id: 'BN1', title: 'Harvested this morning', subtitle: 'Picked before sunrise, at your door by breakfast', image: '/banner.webp', link: 'collection/harvested-today', order: 1, active: true, startsAt: now - 20 * DAY, endsAt: now + 40 * DAY, clicks: 4210 },
    { id: 'BN2', title: 'Alphonso season is here', subtitle: 'Devgad Hapus, carbide-free', image: img('mango'), link: 'product/mango', order: 2, active: true, startsAt: now - 6 * DAY, endsAt: now + 25 * DAY, clicks: 1876 },
    { id: 'BN3', title: 'Farm dairy, 18 km away', subtitle: 'A2 milk in glass bottles, milked at 4 AM', image: img('milk'), link: 'category/dairy', order: 3, active: true, startsAt: now - 30 * DAY, endsAt: now + 60 * DAY, clicks: 2290 },
    { id: 'BN4', title: 'Weekend baskets: ₹75 off', subtitle: 'Use WEEKEND75 on ₹499+', image: img('pomegranate'), link: 'offers', order: 4, active: false, startsAt: now + 4 * DAY, endsAt: now + 6 * DAY, clicks: 0 },
  ];

  const team: TeamMember[] = [
    { id: 'U1', ...pickUser('admin'), role: 'admin', status: 'active', lastActive: now, invitedAt: now - 300 * DAY },
    { id: 'U2', ...pickUser('manager'), role: 'manager', status: 'active', lastActive: now - 2 * MIN, invitedAt: now - 240 * DAY },
    { id: 'U3', ...pickUser('picker'), role: 'picker', status: 'active', lastActive: now - 1 * MIN, invitedAt: now - 200 * DAY },
    { id: 'U4', ...pickUser('ops'), role: 'ops', status: 'active', lastActive: now - 5 * MIN, invitedAt: now - 180 * DAY },
    { id: 'U5', ...pickUser('finance'), role: 'finance', status: 'active', lastActive: now - 50 * MIN, invitedAt: now - 170 * DAY },
    { id: 'U6', name: 'Asha Waghmare', email: 'asha@bagicha.farm', phone: '+91 90490 22817', role: 'picker', status: 'active', lastActive: now - 3 * MIN, invitedAt: now - 150 * DAY },
    { id: 'U7', name: 'Imran Sayyed', email: 'imran@bagicha.farm', phone: '+91 97640 11389', role: 'picker', status: 'active', lastActive: now - 1 * MIN, invitedAt: now - 120 * DAY },
    { id: 'U8', name: 'Pooja Nikam', email: 'pooja@bagicha.farm', phone: '+91 88050 77431', role: 'picker', status: 'active', lastActive: now - 6 * MIN, invitedAt: now - 90 * DAY },
    { id: 'U9', name: 'Kavya Iyer', email: 'kavya@bagicha.farm', phone: '+91 98815 30042', role: 'ops', status: 'active', lastActive: now - 25 * MIN, invitedAt: now - 60 * DAY },
    { id: 'U10', name: 'Meera Bhide', email: 'meera@bagicha.farm', phone: '+91 98600 41875', role: 'manager', status: 'deactivated', lastActive: now - 45 * DAY, invitedAt: now - 260 * DAY },
    { id: 'U11', name: 'Sanket Patil', email: 'sanket@bagicha.farm', phone: '', role: 'picker', status: 'invited', invitedAt: now - 1 * DAY },
  ];

  const notifications: AppNotification[] = [
    { id: uid('N'), at: now - 2 * MIN, kind: 'ticket', title: 'New support ticket T-3108', body: 'Rider has not arrived yet', href: '/support?t=T-3108', roles: ['admin', 'ops'], read: false },
    { id: uid('N'), at: now - 6 * MIN, kind: 'stock', title: 'Mixed Microgreens is out of stock', body: 'Hidden from the customer app', href: '/inventory', roles: ['admin', 'manager'], read: false },
    { id: uid('N'), at: now - 50 * MIN, kind: 'stock', title: 'Bottle Gourd batch expired', body: '3 units past sell-by: write off', href: '/inventory?tab=batches', roles: ['admin', 'manager'], read: false },
    { id: uid('N'), at: now - 12 * MIN, kind: 'refund', title: 'Refund awaiting approval', body: `${d1.id} · ₹${d1.items[0].price}`, href: '/payments?tab=refunds', roles: ['admin', 'finance'], read: false },
  ];
  const lastPf = orders.filter((o) => o.payment.status === 'failed').pop();
  if (lastPf) notifications.push({ id: uid('N'), at: lastPf.stamps.CANCELLED!, kind: 'payment', title: `Payment failed · ${lastPf.id}`, body: lastPf.payment.failReason ?? 'Gateway declined', href: `/payments?q=${lastPf.id}`, roles: ['admin', 'finance', 'ops'], read: true });

  const feed: FeedItem[] = orders
    .flatMap((o) => o.events.filter((e) => e.kind === 'state' && e.at > now - 25 * MIN).map((e) => ({ id: uid('F'), at: e.at, kind: (e.state === 'CREATED' ? 'new' : 'state') as FeedItem['kind'], text: `${o.id} · ${e.label}`, orderId: o.id })))
    .sort((a, b) => b.at - a.at)
    .slice(0, 40);

  return {
    now, categories: CATEGORIES.map((c) => ({ ...c })), products: PRODUCTS.map((p) => ({ ...p })), skus, batches, stockMoves,
    customers, orders, riders, pickers, refunds, codDeposits, tickets, coupons, banners, team, notifications, feed, settings,
    history: buildHistory(r, now, skus, riders, pickers), nextOrderNo: orderNo, nextSeq: seq,
  };
}

function pickUser(role: keyof typeof DEMO_USERS) {
  const u = DEMO_USERS[role];
  return { name: u.name, email: u.email, phone: u.phone };
}

/** 30 days of daily facts for the reports (today's numbers are computed live). */
function buildHistory(r: Rng, now: number, skus: Sku[], riders: Rider[], pickers: Picker[]): History {
  const h: History = { days: [], items: [], pickers: [], riders: [], waste: [], cancels: [], refunds: [], lastWeekByHour: {} };
  const HOURLY: Record<number, number> = { 6: 13, 7: 25, 8: 33, 9: 29, 10: 20, 11: 17, 12: 19, 13: 18, 14: 14, 15: 15, 16: 17, 17: 24, 18: 31, 19: 37, 20: 35, 21: 26, 22: 12 };
  Object.entries(HOURLY).forEach(([k, v]) => (h.lastWeekByHour[Number(k)] = Math.round(v * r.float(0.85, 1.1))));
  const reasons = ['Customer requested', 'Payment failed', 'Items unavailable', 'No rider available', 'Address not serviceable', 'Duplicate order'];
  const totalPop = skus.reduce((s, k) => s + (POPULARITY[k.id] ?? 1), 0);
  for (let d = 30; d >= 1; d--) {
    const t = now - d * DAY;
    const day = dayKey(t);
    const wd = new Date(t).getDay();
    const weekend = wd === 0 || wd === 6;
    const growth = 0.82 + (30 - d) * 0.007;
    const orders = Math.round(400 * growth * (weekend ? 1.18 : 1) * r.float(0.9, 1.08));
    const cancelled = Math.round(orders * r.float(0.02, 0.05));
    const delivered = orders - cancelled;
    const aov = r.float(238, 272);
    const refundsN = r.int(4, 14);
    let refundAmount = 0;
    for (let k = 0; k < refundsN; k++) {
      const amt = r.int(15, 260);
      refundAmount += amt;
      h.refunds.push({ day, orderId: `BG-${17000 + (30 - d) * 420 + k * 23}`, amount: amt, reason: r.pick(['Item out of stock', 'Item damaged or spoiled', 'Item missing in bag', 'Order cancelled', 'Quality complaint', 'Late delivery goodwill']), method: r.pick(['Original payment', 'Original payment', 'Bagicha wallet', 'COD adjustment']), status: 'PROCESSED' });
    }
    h.days.push({ day, orders, delivered, gmv: Math.round(delivered * aov), cancelled, avgDeliveryMin: Math.round(r.float(10.2, 12.9) * 10) / 10, onTimePct: Math.round(r.float(82, 95) * 10) / 10, refunds: refundsN, refundAmount });
    let left = cancelled;
    reasons.forEach((reason, i) => {
      const c = i === reasons.length - 1 ? left : Math.min(left, Math.round(cancelled * [0.35, 0.25, 0.15, 0.12, 0.08, 0.05][i]));
      left -= c;
      if (c > 0) h.cancels.push({ day, reason, count: c });
    });
    const units = delivered * 4.1;
    skus.forEach((s) => {
      const qty = Math.round((units * (POPULARITY[s.id] ?? 1)) / totalPop * r.float(0.8, 1.2));
      h.items.push({ day, skuId: s.id, qty, revenue: qty * s.price });
      if (r.chance(0.18)) {
        const wq = r.int(1, 5);
        h.waste.push({ day, skuId: s.id, qty: wq, value: wq * s.price, reason: r.chance(0.7) ? 'EXPIRED' : 'DAMAGED' });
      }
    });
    pickers.forEach((p, i) => {
      if (r.chance(0.15)) return;
      const hours = r.pick([6, 8, 8, 9]);
      h.pickers.push({ day, pickerId: p.id, orders: Math.round((delivered / 5.2) * r.float(0.75, 1.2) * (hours / 8)), hours, avgPickSec: Math.round(r.float(70, 125) - i * 3), accuracy: Math.round(r.float(97.2, 99.8) * 10) / 10 });
    });
    riders.forEach((rd) => {
      if (r.chance(0.2)) return;
      const trips = r.int(12, 24);
      const cod = trips * r.int(45, 95);
      const short = r.chance(0.08) ? r.int(20, 180) : 0;
      h.riders.push({ day, riderId: rd.id, trips, avgTripMin: Math.round(r.float(5.6, 8.2) * 10) / 10, onTimePct: Math.round(r.float(80, 97)), codCollected: cod, codDeposited: cod - short, rating: Math.round(r.float(4.2, 5) * 10) / 10 });
    });
  }
  return h;
}

export type { Trip };

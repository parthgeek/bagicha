// Domain types shared by the mock data module, the store and the screens.
// They mirror what the NestJS API is expected to return, so swapping the mock
// store for real API calls should not change the screens.

export type Role = 'admin' | 'manager' | 'picker' | 'ops' | 'finance';

export type OrderState =
  | 'CREATED'
  | 'PAYMENT_PENDING'
  | 'CONFIRMED'
  | 'PICKING'
  | 'PACKED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUNDED';

export type PayMethod = 'UPI' | 'CARD' | 'WALLET' | 'COD';
export type PayStatus = 'pending' | 'captured' | 'failed' | 'refunded' | 'partially_refunded' | 'cod_due' | 'cod_collected';

export type CategoryId = 'leafy' | 'daily' | 'roots' | 'exotic' | 'herbs' | 'fruits' | 'dairy';

export type Pt = [number, number];

export interface Store {
  id: string;
  name: string;
  area: string;
  city: string;
  address: string;
  location: Pt; // map units
}

export interface Category {
  id: CategoryId;
  name: string;
  image: string;
  order: number;
  visible: boolean;
}

export interface Product {
  id: string;
  name: string;
  local: string; // Hindi name
  category: CategoryId;
  image: string;
  farm: string;
  harvest: string; // shown in the customer app, e.g. "5:40 AM today"
  shelfLifeHrs: number;
  published: boolean;
  description: string;
}

/** A sellable pack size of a product. Inventory is held per SKU. */
export interface Sku {
  id: string;
  productId: string;
  unit: string;
  mrp: number;
  price: number;
  barcode: string;
  shelf: string; // aisle-rack-bin, e.g. "A-2-03"
  inApp: boolean; // false = manually marked out of stock (hidden from the customer app)
  threshold: number; // low-stock threshold
  inCarts: number; // units sitting in live customer carts
}

export interface Batch {
  id: string;
  skuId: string;
  farm: string;
  harvestedAt: number;
  receivedAt: number;
  sellBy: number;
  qty: number;
}

export type StockReason = 'RECEIVED' | 'DAMAGED' | 'EXPIRED' | 'COUNT_CORRECTION' | 'ORDER_PACKED' | 'RETURNED';

export interface StockMove {
  id: string;
  at: number;
  skuId: string;
  batchId?: string;
  delta: number;
  reason: StockReason;
  by: string;
  note?: string;
  orderId?: string;
}

export interface Address {
  label: string;
  line: string;
  area: string;
  pos: Pt;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  joinedAt: number;
  addresses: Address[];
  blocked: boolean;
  blockReason?: string;
  history: { id: string; at: number; total: number; items: number; status: OrderState }[];
}

export type ItemStatus = 'OK' | 'OOS' | 'SUB';

export interface OrderItem {
  skuId: string;
  qty: number;
  price: number;
  mrp: number;
  status: ItemStatus;
  picked: number;
  subFor?: string; // skuId this line substitutes
  refundedQty?: number;
}

export interface OrderEvent {
  at: number;
  kind: 'state' | 'action' | 'note' | 'refund' | 'alert' | 'rider';
  label: string;
  by?: string;
  state?: OrderState;
}

export interface Bill {
  itemTotal: number;
  mrpTotal: number;
  delivery: number;
  handling: number;
  coupon: number;
  tip: number;
  total: number;
}

export interface RiderOffer {
  riderId: string;
  at: number;
  respondAt: number; // when the simulated rider responds
  willAccept: boolean;
  tried: string[]; // riders who already timed out on this order
}

export interface Order {
  id: string;
  storeId: string;
  customerId: string;
  address: Address;
  createdAt: number;
  state: OrderState;
  stamps: Partial<Record<OrderState, number>>;
  etaMin: number; // promise at confirmation
  promiseAt?: number;
  items: OrderItem[];
  bill: Bill;
  couponCode?: string;
  payment: { method: PayMethod; status: PayStatus; gatewayId: string; failReason?: string };
  pickerId?: string;
  riderId?: string;
  offer?: RiderOffer;
  bags?: number;
  otp: string;
  otpVerified: boolean;
  arrivedAt?: number;
  route: Pt[];
  routeKm: number;
  events: OrderEvent[];
  cancelReason?: string;
  autopilot: boolean; // background simulation may advance it
  payAt?: number;
  payWillFail?: boolean;
  autoPickAt?: number;
  pickDoneAt?: number;
  verifyAt?: number;
  flags: { risk?: boolean; late?: boolean; payFail?: boolean };
}

export type RiderStatus = 'AT_STORE' | 'ASSIGNED' | 'ON_DELIVERY' | 'RETURNING' | 'OFFLINE';

export interface Trip {
  orderId: string;
  start: number;
  end: number;
  km: number;
  cod: number;
  onTime: boolean;
}

export interface Rider {
  id: string;
  name: string;
  phone: string;
  vehicle: string;
  avatarTint: string;
  status: RiderStatus;
  queuedAt: number;
  orderId?: string;
  route?: { pts: Pt[]; start: number; end: number; dir: 'out' | 'back' };
  rating: number;
  trips: Trip[];
  shiftStart: number;
}

export interface Picker {
  id: string;
  name: string;
  status: 'active' | 'break' | 'offline';
  station: string;
}

export type RefundStatus = 'PENDING_APPROVAL' | 'PROCESSING' | 'PROCESSED' | 'REJECTED';

export interface Refund {
  id: string;
  orderId: string;
  customerId: string;
  amount: number;
  type: 'item' | 'full' | 'difference';
  items?: { skuId: string; qty: number }[];
  reason: string;
  source: 'auto' | 'manual';
  method: 'Original payment' | 'Bagicha wallet' | 'COD adjustment';
  status: RefundStatus;
  createdAt: number;
  createdBy: string;
  updatedAt: number;
  decidedBy?: string;
  gatewayRef?: string;
}

export interface CodDeposit {
  id: string;
  riderId: string;
  day: string; // YYYY-MM-DD
  amount: number;
  at: number;
  by: string;
}

export interface Ticket {
  id: string;
  customerId: string;
  orderId?: string;
  subject: string;
  status: 'open' | 'pending' | 'resolved';
  priority: 'high' | 'normal' | 'low';
  createdAt: number;
  updatedAt: number;
  assignee?: string;
  unread: boolean;
  messages: { from: 'customer' | 'agent' | 'system'; text: string; at: number; by?: string }[];
}

export interface Coupon {
  code: string;
  title: string;
  kind: 'flat' | 'percent';
  value: number;
  maxOff?: number;
  minOrder: number;
  validFrom: number;
  validTo: number;
  usageCount: number;
  usageLimit?: number;
  newUsersOnly: boolean;
  active: boolean;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  link: string;
  order: number;
  active: boolean;
  startsAt: number;
  endsAt: number;
  clicks: number;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  status: 'active' | 'invited' | 'deactivated';
  lastActive?: number;
  invitedAt: number;
}

export interface AppNotification {
  id: string;
  at: number;
  kind: 'delay' | 'stock' | 'ticket' | 'payment' | 'order' | 'rider' | 'refund';
  title: string;
  body: string;
  href: string;
  roles: Role[];
  read: boolean;
}

export interface FeedItem {
  id: string;
  at: number;
  kind: 'new' | 'state' | 'alert' | 'refund' | 'stock';
  text: string;
  orderId?: string;
}

export interface StoreSettings {
  hoursOpen: string; // "06:00"
  hoursClose: string; // "23:00"
  etaMin: number;
  etaBoost: number; // extra minutes shown while overloaded
  minOrder: number;
  deliveryFee: number;
  freeAbove: number;
  handling: number;
  radiusKm: number;
  polygon: Pt[];
  paused: boolean;
  pausedAt?: number;
  pauseReason?: string;
  autoAssignRider: boolean;
  acceptTimeoutSec: number;
  pickTargetSec: number;
}

export interface SimSettings {
  running: boolean;
  speed: number; // simulated seconds per real second
  autoOps: boolean; // background staff advance orders nobody touched
  orderEvery: [number, number] | null; // real seconds between new orders
  sound: boolean;
}

/** Historical daily facts used by reports (today is computed live from orders). */
export interface DayFact {
  day: string;
  orders: number;
  delivered: number;
  gmv: number;
  cancelled: number;
  avgDeliveryMin: number;
  onTimePct: number;
  refunds: number;
  refundAmount: number;
}

export interface ItemDay { day: string; skuId: string; qty: number; revenue: number }
export interface PickerDay { day: string; pickerId: string; orders: number; hours: number; avgPickSec: number; accuracy: number }
export interface RiderDay { day: string; riderId: string; trips: number; avgTripMin: number; onTimePct: number; codCollected: number; codDeposited: number; rating: number }
export interface WasteDay { day: string; skuId: string; qty: number; value: number; reason: 'EXPIRED' | 'DAMAGED' }
export interface CancelDay { day: string; reason: string; count: number }
export interface RefundDay { day: string; orderId: string; amount: number; reason: string; method: string; status: RefundStatus }

export interface History {
  days: DayFact[];
  items: ItemDay[];
  pickers: PickerDay[];
  riders: RiderDay[];
  waste: WasteDay[];
  cancels: CancelDay[];
  refunds: RefundDay[];
  lastWeekByHour: Record<number, number>;
}

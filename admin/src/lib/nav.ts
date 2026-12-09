import type { NavKey } from './rbac';

/**
 * One place for navigation labels, artwork and the plain-language help shown on
 * every screen ("How this page works"). Keeping it here means a new team member
 * reads the same words in the sidebar, the command palette and the page header.
 */
export interface NavMeta {
  key: NavKey;
  label: string; // short sidebar label
  title: string; // page title
  blurb: string; // one line: what this page is for
  art: ArtName;
  keywords: string;
  steps: { title: string; body: string }[];
}

export type ArtName =
  | 'dashboard' | 'orders' | 'packing' | 'dispatch' | 'inventory' | 'catalog' | 'offers'
  | 'customers' | 'support' | 'payments' | 'reports' | 'settings' | 'team' | 'sprout';

export const NAV_META: Record<NavKey, NavMeta> = {
  dashboard: {
    key: 'dashboard', label: 'Home', title: 'Today', art: 'dashboard', keywords: 'dashboard kpi live overview home',
    blurb: 'How the store is doing right now, and what needs you.',
    steps: [
      { title: 'Start with “Needs you now”', body: 'Only problems that need a person show up here. When it says all clear, the store is running itself.' },
      { title: 'Watch the pipeline', body: 'Every live order sits in one stage: new, picking, packed or on the road. Click a stage to jump to those orders.' },
      { title: 'Numbers update every second', body: 'Orders, money and delivery times are counted from 6:00 AM today.' },
    ],
  },
  orders: {
    key: 'orders', label: 'Orders', title: 'Orders', art: 'orders', keywords: 'orders board kanban table search',
    blurb: 'Every order, moving left to right from new to delivered.',
    steps: [
      { title: 'Each column is a stage', body: 'New → Picking → Packed → On the road → Delivered. Cards move by themselves as staff work.' },
      { title: 'Watch the timer colour', body: 'Green is on time. Amber means 5 minutes left on the 14-minute promise. Red means 2 minutes or late.' },
      { title: 'Click any card', body: 'The order panel opens with items, bill, map and every action: assign, refund, cancel, call.' },
      { title: 'Need a list?', body: 'Switch to Table to filter by state, payment, date or rider and export a CSV.' },
    ],
  },
  packing: {
    key: 'packing', label: 'Packing', title: 'Packing station', art: 'packing', keywords: 'packing picker pick scan barcode',
    blurb: 'Pick, scan and bag orders. Built for the tablet at the station.',
    steps: [
      { title: 'Pick the oldest order', body: 'Your queue is on the left, oldest first. Tap Start picking.' },
      { title: 'Walk the shelves in order', body: 'The list is sorted aisle → rack → bin. Scan each item or tap the tick.' },
      { title: 'Missing something?', body: 'Tap OOS. Choose a substitute or remove it; the refund is created for you.' },
      { title: 'Bag it', body: 'Mark packed, choose the bag count and print the labels. A rider is offered the order automatically.' },
    ],
  },
  dispatch: {
    key: 'dispatch', label: 'Riders', title: 'Riders & dispatch', art: 'dispatch', keywords: 'dispatch riders map fifo delivery assign',
    blurb: 'Who is free, who is on the road, and where.',
    steps: [
      { title: 'First in, first out', body: 'Riders waiting at the store form a queue. A packed order goes to the rider at the front.' },
      { title: '30 seconds to accept', body: 'If the rider doesn’t accept in time, the next rider gets it. You can always pick a rider yourself.' },
      { title: 'Live map', body: 'Riders move along their route. Click a rider or a drop pin for details.' },
    ],
  },
  inventory: {
    key: 'inventory', label: 'Stock', title: 'Stock', art: 'inventory', keywords: 'inventory stock batches expiry fresh adjust receive',
    blurb: 'What is on the shelves, and what must sell soon.',
    steps: [
      { title: 'Available = on shelf − reserved', body: 'Reserved counts items in customer carts and open orders.' },
      { title: 'Produce expires', body: 'Every crate is a dated batch. Pickers use the oldest first. Amber batches must sell within 6 hours.' },
      { title: 'Receive and adjust', body: 'Log new crates with Receive stock. Use Adjust for damage or a recount; every change is kept in History.' },
    ],
  },
  catalog: {
    key: 'catalog', label: 'Products', title: 'Products & prices', art: 'catalog', keywords: 'catalog products pricing categories csv upload',
    blurb: 'What customers can buy, at what price.',
    steps: [
      { title: 'One product, many pack sizes', body: 'Each pack size (500 g, 1 kg) has its own price and stock.' },
      { title: 'Hide without deleting', body: 'Turn off Published to remove a product from the app instantly.' },
      { title: 'Bulk changes', body: 'Upload a CSV. Rows with errors are shown before anything is imported.' },
    ],
  },
  offers: {
    key: 'offers', label: 'Offers', title: 'Offers & banners', art: 'offers', keywords: 'offers coupons banners promo',
    blurb: 'Coupons at checkout and banners on the app home screen.',
    steps: [
      { title: 'Coupons', body: 'Set the discount, the minimum order and the dates. One coupon per order.' },
      { title: 'Banners', body: 'Banners rotate in the order shown. Use the arrows to reorder.' },
    ],
  },
  customers: {
    key: 'customers', label: 'Customers', title: 'Customers', art: 'customers', keywords: 'customers profile block history',
    blurb: 'Everyone who has ordered, with their history.',
    steps: [
      { title: 'Search anything', body: 'Name, phone, email or area.' },
      { title: 'Open a profile', body: 'See orders, spend, refunds and saved addresses. Block a customer if needed.' },
    ],
  },
  support: {
    key: 'support', label: 'Support', title: 'Support inbox', art: 'support', keywords: 'support tickets chat inbox help',
    blurb: 'Customer chats, linked to their orders.',
    steps: [
      { title: 'Open first', body: 'High-priority open tickets are at the top.' },
      { title: 'Order context on the right', body: 'Refund an item, resend the delivery OTP or call the rider without leaving the chat.' },
    ],
  },
  payments: {
    key: 'payments', label: 'Payments', title: 'Payments & refunds', art: 'payments', keywords: 'payments refunds cod cash reconciliation gateway',
    blurb: 'Money in, refunds out, and rider cash.',
    steps: [
      { title: 'Refunds need a yes', body: 'Refunds raised by ops or managers wait here for finance approval.' },
      { title: 'COD cash', body: 'Riders deposit the cash they collect at the counter. Short riders are highlighted in red.' },
    ],
  },
  reports: {
    key: 'reports', label: 'Reports', title: 'Reports', art: 'reports', keywords: 'reports analytics sales export csv',
    blurb: 'Trends over days and weeks. Every report exports to CSV.',
    steps: [
      { title: 'Pick a report on the left', body: 'Sales, items, delivery time, people, wastage, cancellations and refunds.' },
      { title: 'Pick dates', body: 'The last 7 days by default. Today is included live.' },
    ],
  },
  settings: {
    key: 'settings', label: 'Store setup', title: 'Store setup', art: 'settings', keywords: 'settings store zone polygon hours pause eta fees',
    blurb: 'Delivery zone, hours, fees, and the pause switch.',
    steps: [
      { title: 'Too busy?', body: 'Pause new orders or raise the ETA shown in the app. Both take effect immediately.' },
      { title: 'Delivery zone', body: 'Drag the corners on the map. Only addresses inside can order.' },
    ],
  },
  team: {
    key: 'team', label: 'Team', title: 'Team & roles', art: 'team', keywords: 'team users roles invite access',
    blurb: 'Who can sign in, and what each person can see.',
    steps: [
      { title: 'Roles decide screens', body: 'A picker only sees packing; finance sees money. Change a role at any time.' },
      { title: 'Invite by email', body: 'Invited people show as pending until they sign in.' },
    ],
  },
};

export const NAV_GROUPS: { group: string; items: NavKey[] }[] = [
  { group: 'Run the store', items: ['dashboard', 'orders', 'packing', 'dispatch'] },
  { group: 'Stock & products', items: ['inventory', 'catalog', 'offers'] },
  { group: 'People', items: ['customers', 'support', 'team'] },
  { group: 'Money', items: ['payments', 'reports'] },
  { group: 'Setup', items: ['settings'] },
];

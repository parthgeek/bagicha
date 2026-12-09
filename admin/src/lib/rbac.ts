import type { Role } from './types';

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Admin / owner',
  manager: 'Store manager',
  picker: 'Picker / packer',
  ops: 'Ops / support',
  finance: 'Finance',
};

export const ROLE_HOME: Record<Role, string> = {
  admin: '/dashboard',
  manager: '/dashboard',
  picker: '/packing',
  ops: '/orders',
  finance: '/payments',
};

export type NavKey =
  | 'dashboard' | 'orders' | 'packing' | 'dispatch' | 'inventory' | 'catalog' | 'customers'
  | 'payments' | 'offers' | 'support' | 'reports' | 'settings' | 'team';

export const ACCESS: Record<NavKey, Role[]> = {
  dashboard: ['admin', 'manager', 'ops', 'finance'],
  orders: ['admin', 'manager', 'ops'],
  packing: ['admin', 'manager', 'picker'],
  dispatch: ['admin', 'manager'],
  inventory: ['admin', 'manager'],
  catalog: ['admin'],
  customers: ['admin', 'ops'],
  payments: ['admin', 'ops', 'finance'],
  offers: ['admin'],
  support: ['admin', 'ops'],
  reports: ['admin', 'finance'],
  settings: ['admin', 'manager'],
  team: ['admin'],
};

export type Action =
  | 'assignPicker' | 'pack' | 'assignRider' | 'cancel' | 'refund' | 'call' | 'note' | 'verifyOtp'
  | 'approveRefund' | 'cod' | 'block' | 'pause' | 'editStock';

const ACTIONS: Record<Action, Role[]> = {
  assignPicker: ['admin', 'manager'],
  pack: ['admin', 'manager', 'picker'],
  assignRider: ['admin', 'manager'],
  cancel: ['admin', 'manager', 'ops'],
  refund: ['admin', 'manager', 'ops', 'finance'],
  call: ['admin', 'manager', 'ops'],
  note: ['admin', 'manager', 'ops', 'finance'],
  verifyOtp: ['admin', 'manager'],
  approveRefund: ['admin', 'finance'],
  cod: ['admin', 'finance', 'manager'],
  block: ['admin', 'ops'],
  pause: ['admin', 'manager'],
  editStock: ['admin', 'manager'],
};

export const can = (role: Role | undefined, a: Action) => !!role && ACTIONS[a].includes(role);

export function navKeyFor(path: string): NavKey | undefined {
  const seg = path.split('/')[1] as NavKey;
  return seg in ACCESS ? seg : undefined;
}

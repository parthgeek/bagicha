import type { ArtName } from './nav';

/** 3D artwork that exists in public/art. Any name left out renders a green gradient fallback tile. */
export const ART_READY = new Set<ArtName>([
  'dashboard', 'orders', 'packing', 'dispatch', 'inventory', 'catalog', 'offers',
  'customers', 'support', 'payments', 'reports', 'settings', 'team', 'sprout',
]);

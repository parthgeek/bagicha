'use client';
import { create } from 'zustand';

/** UI-only state shared across screens (drawers, sidebar, command palette, guide, tour). */
export const useUi = create<{
  orderId?: string;
  customerId?: string;
  collapsed: boolean;
  palette: boolean;
  guide: boolean;
  tour: boolean;
  openOrder(id?: string): void;
  openCustomer(id?: string): void;
  setCollapsed(v: boolean): void;
  setPalette(v: boolean): void;
  setGuide(v: boolean): void;
  setTour(v: boolean): void;
}>((set) => ({
  collapsed: false,
  palette: false,
  guide: false,
  tour: false,
  openOrder: (orderId) => set({ orderId }),
  openCustomer: (customerId) => set({ customerId }),
  setCollapsed: (collapsed) => set({ collapsed }),
  setPalette: (palette) => set({ palette }),
  setGuide: (guide) => set({ guide }),
  setTour: (tour) => set({ tour }),
}));

'use client';
import { create } from 'zustand';

/** UI-only state shared across screens (which drawer is open, sidebar state). */
export const useUi = create<{
  orderId?: string;
  customerId?: string;
  collapsed: boolean;
  openOrder(id?: string): void;
  openCustomer(id?: string): void;
  setCollapsed(v: boolean): void;
}>((set) => ({
  collapsed: false,
  openOrder: (orderId) => set({ orderId }),
  openCustomer: (customerId) => set({ customerId }),
  setCollapsed: (collapsed) => set({ collapsed }),
}));

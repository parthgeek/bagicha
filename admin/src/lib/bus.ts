type Handler = (payload: BusEvent) => void;

export type BusEvent =
  | { type: 'order:new'; orderId: string; area: string; total: number; items: number }
  | { type: 'toast'; level: 'success' | 'info' | 'warning' | 'error'; text: string }
  | { type: 'ticket:new'; ticketId: string; subject: string };

const handlers = new Set<Handler>();

/** Tiny event bus so the store can trigger toasts and sounds in the shell. */
export const bus = {
  on(h: Handler) {
    handlers.add(h);
    return () => void handlers.delete(h);
  },
  emit(e: BusEvent) {
    handlers.forEach((h) => h(e));
  },
};

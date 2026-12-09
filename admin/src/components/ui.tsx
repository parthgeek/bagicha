'use client';
import { useMemo, type ReactNode } from 'react';
import { useStore } from '@/lib/store';
import { skuViews, stockMap, urgency, remainingMs } from '@/lib/selectors';
import { STATE_LABEL, PAY_LABEL, clock, initials } from '@/lib/format';
import type { Order, OrderState, PayMethod } from '@/lib/types';

export const useNow = () => useStore((s) => s.now);
export const useRole = () => useStore((s) => s.session?.role);

export function useSkuViews() {
  const skus = useStore((s) => s.skus);
  const products = useStore((s) => s.products);
  return useMemo(() => skuViews(skus, products), [skus, products]);
}

export function useStock() {
  const skus = useStore((s) => s.skus);
  const batches = useStore((s) => s.batches);
  const orders = useStore((s) => s.orders);
  const now = useStore((s) => s.now);
  // recompute at most every 5 simulated seconds unless the inputs change
  const bucket = Math.floor(now / 5000);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => stockMap(skus, batches, orders, now), [skus, batches, orders, bucket]);
}

export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <div className="brand-mark" style={{ width: size, height: size, borderRadius: size * 0.3 }}>
      <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none">
        <path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14Z" fill="#0A3A28" />
        <path d="M5 19c3-4 6-7 10-9" stroke="#D6F36B" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function PageHeader({ title, sub, actions }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-h">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {actions && <div className="row gap12 wrap">{actions}</div>}
    </div>
  );
}

export function Panel({ title, sub, extra, children, className, style }: { title?: ReactNode; sub?: ReactNode; extra?: ReactNode; children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <section className={`panel ${className ?? ''}`} style={style}>
      {(title || extra) && (
        <div className="panel-h">
          <div>
            <h3>{title}</h3>
            {sub && <div className="sub">{sub}</div>}
          </div>
          {extra}
        </div>
      )}
      {children}
    </section>
  );
}

export function StateBadge({ state }: { state: OrderState }) {
  return (
    <span className={`badge st-${state}`}>
      <span className="d" />
      {STATE_LABEL[state]}
    </span>
  );
}

export function Badge({ tone = 'gray', children, dot }: { tone?: 'green' | 'amber' | 'red' | 'gray' | 'blue' | 'purple' | 'teal' | 'lime'; children: ReactNode; dot?: boolean }) {
  return (
    <span className={`badge b-${tone}`}>
      {dot && <span className="d" />}
      {children}
    </span>
  );
}

export function PayBadge({ method }: { method: PayMethod }) {
  return <span className={`pay ${method === 'COD' ? 'cod' : ''}`}>{method === 'COD' ? 'COD' : PAY_LABEL[method]}</span>;
}

export function Timer({ order, now, compact }: { order: Order; now: number; compact?: boolean }) {
  if (order.state === 'DELIVERED' || order.state === 'REFUNDED') {
    const d = order.stamps.DELIVERED && order.stamps.CONFIRMED ? order.stamps.DELIVERED - order.stamps.CONFIRMED : 0;
    const ontime = order.stamps.DELIVERED! <= (order.promiseAt ?? Infinity);
    return <span className={`timer ${ontime ? 'ok' : 'late'}`} title="Delivery time">{ontime ? '✓' : '!'} {Math.round(d / 60000)}m</span>;
  }
  if (order.state === 'CANCELLED') return <span className="timer done">—</span>;
  const rem = remainingMs(order, now);
  if (rem === undefined) return <span className="timer done">{compact ? '…' : 'Awaiting payment'}</span>;
  const u = urgency(order, now);
  return (
    <span className={`timer ${u} ${rem < 0 ? 'pulse' : ''}`} title={`Promise ${order.etaMin} min`}>
      {rem < 0 ? `+${clock(-rem)} late` : clock(rem)}
    </span>
  );
}

export function Thumb({ src, size, alt }: { src: string; size?: 'sm' | 'lg' | 'xl'; alt?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`thumb ${size ?? ''}`} src={src} alt={alt ?? ''} loading="lazy" />;
}

export function Thumbs({ images, max = 4 }: { images: string[]; max?: number }) {
  return (
    <div className="thumbs">
      {images.slice(0, max).map((s, i) => (
        <Thumb key={i} src={s} size="sm" />
      ))}
      {images.length > max && <div className="more">+{images.length - max}</div>}
    </div>
  );
}

export function Avatar({ name, size, tint }: { name: string; size?: 'sm' | 'lg'; tint?: string }) {
  return (
    <div className={`avatar ${size ?? ''}`} style={tint ? { background: tint } : undefined}>
      {initials(name)}
    </div>
  );
}

export function Kpi({ label, value, unit, foot, icon, tone, flash }: { label: string; value: ReactNode; unit?: string; foot?: ReactNode; icon?: ReactNode; tone?: 'warn' | 'bad'; flash?: boolean }) {
  return (
    <div className={`kpi ${tone ?? ''} ${flash ? 'flash' : ''}`}>
      <div className="lbl">
        {icon && <span className="ic">{icon}</span>}
        {label}
      </div>
      <div className="val">
        {value}
        {unit && <small>{unit}</small>}
      </div>
      {foot && <div className="foot">{foot}</div>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

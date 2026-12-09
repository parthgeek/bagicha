'use client';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import {
  AppstoreOutlined, ShoppingOutlined, InboxOutlined, CarOutlined, DatabaseOutlined, TagsOutlined, GiftOutlined, UserOutlined,
  CustomerServiceOutlined, WalletOutlined, BarChartOutlined, ShopOutlined, TeamOutlined, QuestionCircleOutlined, CheckCircleOutlined,
} from '@ant-design/icons';
import { useStore } from '@/lib/store';
import { useUi } from '@/lib/ui-store';
import { navKeyFor } from '@/lib/rbac';
import { NAV_META, type ArtName } from '@/lib/nav';
import { ART_READY } from '@/lib/art';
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

/** Generated 3D artwork (public/art/*.webp) with a crafted fallback tile while art is missing. */
const ART_FALLBACK: Record<ArtName, ReactNode> = {
  dashboard: <AppstoreOutlined />, orders: <ShoppingOutlined />, packing: <InboxOutlined />, dispatch: <CarOutlined />,
  inventory: <DatabaseOutlined />, catalog: <TagsOutlined />, offers: <GiftOutlined />, customers: <UserOutlined />,
  support: <CustomerServiceOutlined />, payments: <WalletOutlined />, reports: <BarChartOutlined />, settings: <ShopOutlined />,
  team: <TeamOutlined />, sprout: <CheckCircleOutlined />,
};

export function Art({ name, size = 40, tile, className, alt }: { name: ArtName; size?: number; tile?: boolean; className?: string; alt?: string }) {
  const ready = ART_READY.has(name);
  return (
    <span className={`art ${tile && ready ? 'tile' : ''} ${className ?? ''}`} style={{ width: size, height: size }} aria-hidden={alt ? undefined : true}>
      {ready ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/art/${name}.webp`} alt={alt ?? ''} draggable={false} />
      ) : (
        <span className="art-fallback" style={{ fontSize: size * 0.44 }}>{ART_FALLBACK[name]}</span>
      )}
    </span>
  );
}

/** Page title with its 3D art and a "How this page works" link that opens the guide. */
export function PageHeader({ title, sub, actions, art }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode; art?: ArtName | false }) {
  const pathname = usePathname();
  const setGuide = useUi((s) => s.setGuide);
  const key = navKeyFor(pathname);
  const meta = key ? NAV_META[key] : undefined;
  const artName = art === false ? undefined : art ?? meta?.art;
  return (
    <motion.div className="page-h" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
      <div className="ph-main">
        {artName && <Art name={artName} size={60} tile />}
        <div style={{ minWidth: 0 }}>
          <h1>{title}</h1>
          {(sub || meta) && (
            <p>
              {sub ?? meta?.blurb}
              {meta && (
                <button className="help-link" onClick={() => setGuide(true)}>
                  <QuestionCircleOutlined /> How this page works
                </button>
              )}
            </p>
          )}
        </div>
      </div>
      {actions && <div className="row gap12 wrap">{actions}</div>}
    </motion.div>
  );
}

/** Number that glides to its new value instead of jumping. */
export function AnimatedNumber({ value, format = (v) => Math.round(v).toLocaleString('en-IN') }: { value: number; format?: (v: number) => string }) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => format(v));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      mv.set(0);
    }
    const c = animate(mv, value, { duration: 0.9, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [value, mv]);
  return <motion.span>{text}</motion.span>;
}

/** Tiny area sparkline for stat tiles. */
export function Spark({ data, color = '#0F6B43', id }: { data: number[]; color?: string; id: string }) {
  const rows = data.map((v, i) => ({ i, v }));
  return (
    <div className="spark" aria-hidden>
      <ResponsiveContainer>
        <AreaChart data={rows} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={`sp-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#sp-${id})`} isAnimationActive={false} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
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

export function Kpi({ label, value, unit, foot, icon, tone, flash, spark, sparkColor }: { label: string; value: ReactNode; unit?: string; foot?: ReactNode; icon?: ReactNode; tone?: 'warn' | 'bad'; flash?: boolean; spark?: number[]; sparkColor?: string }) {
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
      {spark && spark.length > 1 && <Spark data={spark} id={label.replace(/\W/g, '')} color={sparkColor} />}
    </div>
  );
}

export function Empty({ children, art }: { children: ReactNode; art?: ArtName }) {
  return (
    <div className="empty">
      {art && <div style={{ display: 'grid', placeItems: 'center', marginBottom: 8 }}><Art name={art} size={72} /></div>}
      {children}
    </div>
  );
}

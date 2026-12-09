'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ShoppingOutlined, RiseOutlined, WalletOutlined, ClockCircleOutlined, CheckCircleOutlined, StopOutlined, CarOutlined,
  DatabaseOutlined, ThunderboltOutlined, WarningOutlined, DollarOutlined, InboxOutlined, ExclamationCircleOutlined,
} from '@ant-design/icons';
import { useStore } from '@/lib/store';
import { useUi } from '@/lib/ui-store';
import { businessDayStart } from '@/lib/biz';
import { kpis, urgency } from '@/lib/selectors';
import { ago, inr, inrShort, time } from '@/lib/format';
import { Kpi, PageHeader, Panel, useNow, useStock, useSkuViews, StateBadge } from '@/components/ui';
import { AXIS, ChartTip, GRID, Legend, REF_GRAY, SERIES } from '@/components/charts';

export default function Dashboard() {
  const now = useNow();
  const orders = useStore((s) => s.orders);
  const riders = useStore((s) => s.riders);
  const feed = useStore((s) => s.feed);
  const history = useStore((s) => s.history);
  const batches = useStore((s) => s.batches);
  const session = useStore((s) => s.session);
  const openOrder = useUi((s) => s.openOrder);
  const stock = useStock();
  const views = useSkuViews();
  const router = useRouter();

  const lowStock = Object.values(stock).filter((s) => s.status === 'low' || s.status === 'out' || s.status === 'hidden').length;
  const outStock = Object.entries(stock).filter(([, s]) => s.status === 'out' || s.status === 'hidden');
  const k = kpis(orders, riders, lowStock, now);
  const prevOrders = useRef(k.orders);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (k.orders !== prevOrders.current) {
      prevOrders.current = k.orders;
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 1300);
      return () => clearTimeout(t);
    }
  }, [k.orders]);

  const start = businessDayStart(now);
  const lastWeekSame = history.days.length >= 7 ? history.days[history.days.length - 7] : undefined;

  const byHour = useMemo(() => {
    const rows: { hour: string; h: number; today: number; lastWeek: number }[] = [];
    for (let h = 6; h <= 22; h++) rows.push({ hour: `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`, h, today: 0, lastWeek: history.lastWeekByHour[h] ?? 0 });
    for (const o of orders) {
      if (o.createdAt < start) continue;
      const r = rows.find((x) => x.h === new Date(o.createdAt).getHours());
      if (r) r.today++;
    }
    const curH = new Date(now).getHours();
    return rows.map((r) => ({ ...r, today: r.h > curH && now - start < 20 * 3600_000 ? null : r.today }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, history, start, Math.floor(now / 10000)]);

  const funnel = useMemo(() => {
    const today = orders.filter((o) => o.createdAt >= start);
    const reached = (st: string) => today.filter((o) => o.stamps[st as keyof typeof o.stamps]).length;
    return [
      { label: 'Placed', n: today.length },
      { label: 'Confirmed', n: reached('CONFIRMED') },
      { label: 'Picking', n: reached('PICKING') },
      { label: 'Packed', n: reached('PACKED') },
      { label: 'Out for delivery', n: reached('OUT_FOR_DELIVERY') },
      { label: 'Delivered', n: reached('DELIVERED') },
    ];
  }, [orders, start]);
  const nowCounts = useMemo(() => {
    const c: Record<string, number> = {};
    orders.forEach((o) => ['PAYMENT_PENDING', 'CONFIRMED', 'PICKING', 'PACKED', 'OUT_FOR_DELIVERY'].includes(o.state) && (c[o.state] = (c[o.state] ?? 0) + 1));
    return c;
  }, [orders]);

  // alerts
  const active = orders.filter((o) => ['CONFIRMED', 'PICKING', 'PACKED', 'OUT_FOR_DELIVERY'].includes(o.state));
  const breaching = active.filter((o) => urgency(o, now) === 'late').sort((a, b) => (a.promiseAt ?? 0) - (b.promiseAt ?? 0));
  const atRisk = active.filter((o) => urgency(o, now) === 'risk');
  const idle = riders.filter((r) => r.status === 'AT_STORE' && now - r.queuedAt > 15 * 60_000);
  const payFails = orders.filter((o) => o.payment.status === 'failed' && (o.stamps.CANCELLED ?? 0) > now - 60 * 60_000);
  const waitingRider = orders.filter((o) => o.state === 'PACKED' && now - (o.stamps.PACKED ?? now) > 60_000);
  const expired = batches.filter((b) => b.qty > 0 && b.sellBy <= now);

  const alerts = [
    { tone: 'red', icon: <ClockCircleOutlined />, n: breaching.length, title: 'Orders breaching the promise', body: breaching.length ? breaching.slice(0, 3).map((o) => o.id).join(', ') + (breaching.length > 3 ? '…' : '') + ` · ${atRisk.length} more at risk` : `${atRisk.length} at risk, none late`, go: () => (breaching[0] ? openOrder(breaching[0].id) : router.push('/orders')) },
    { tone: 'red', icon: <DatabaseOutlined />, n: outStock.length, title: 'SKUs out of stock', body: outStock.slice(0, 3).map(([id]) => views[id]?.name).join(', ') || 'All SKUs available', go: () => router.push('/inventory') },
    { tone: 'amber', icon: <InboxOutlined />, n: waitingRider.length, title: 'Packed, waiting for a rider', body: waitingRider.length ? waitingRider.map((o) => o.id).slice(0, 3).join(', ') : `${k.ridersFree} riders free at the store`, go: () => router.push('/dispatch') },
    { tone: 'amber', icon: <CarOutlined />, n: idle.length, title: 'Riders idle over 15 min', body: idle.length ? idle.slice(0, 3).map((r) => r.name.split(' ')[0]).join(', ') : 'No idle riders', go: () => router.push('/dispatch') },
    { tone: 'red', icon: <DollarOutlined />, n: payFails.length, title: 'Payment failures (last hour)', body: payFails.length ? payFails.slice(-3).map((o) => `${o.id} ${o.payment.method}`).join(', ') : 'Gateway healthy', go: () => router.push(session?.role === 'manager' ? '/orders' : '/payments') },
    { tone: 'amber', icon: <WarningOutlined />, n: expired.length, title: 'Batches past sell-by', body: expired.length ? expired.map((b) => views[b.skuId]?.name).slice(0, 3).join(', ') + ' · write off' : 'Nothing expired on shelf', go: () => router.push('/inventory?tab=batches') },
  ].sort((a, b) => (b.n > 0 ? 1 : 0) - (a.n > 0 ? 1 : 0));

  const hourGreeting = new Date(now).getHours() < 12 ? 'Good morning' : new Date(now).getHours() < 17 ? 'Good afternoon' : 'Good evening';
  const yesterday = history.days[history.days.length - 1];
  const pctVs = (a: number, b?: number) => (b ? Math.round(((a - b) / b) * 100) : 0);

  return (
    <div>
      <PageHeader
        title={`${hourGreeting}, ${session?.name.split(' ')[0]}`}
        sub={<>Baner dark store · today since {time(start)} · live, updates every second</>}
        actions={<span className="chip"><span className="legend-dot" style={{ background: 'var(--g500)', borderRadius: 99 }} />{k.active} orders in progress</span>}
      />

      <div className="grid4">
        <Kpi flash={flash} icon={<ShoppingOutlined />} label="Orders today" value={k.orders} foot={<>{k.delivered} delivered · {k.active} live</>} />
        <Kpi icon={<RiseOutlined />} label="GMV today" value={inrShort(k.gmv)} foot={lastWeekSame && <><span className={`delta ${k.gmv >= lastWeekSame.gmv * ((now - start) / (17 * 3600_000)) ? 'up' : 'down'}`}>{inrShort(lastWeekSame.gmv)}</span> full day last week</>} />
        <Kpi icon={<WalletOutlined />} label="Average order value" value={inr(k.aov)} foot={yesterday && <><span className={`delta ${k.aov >= yesterday.gmv / yesterday.delivered ? 'up' : 'down'}`}>{pctVs(k.aov, yesterday.gmv / yesterday.delivered) >= 0 ? '+' : ''}{pctVs(k.aov, yesterday.gmv / yesterday.delivered)}%</span> vs yesterday</>} />
        <Kpi icon={<ClockCircleOutlined />} label="Avg delivery time" value={k.avgDelivery.toFixed(1)} unit="min" tone={k.avgDelivery > 14 ? 'warn' : undefined} foot={<>Promise 14 min · yesterday {yesterday?.avgDeliveryMin} min</>} />
        <Kpi icon={<CheckCircleOutlined />} label="Delivered on time" value={k.onTimePct.toFixed(1)} unit="%" tone={k.onTimePct < 85 ? 'warn' : undefined} foot={<>Target 90% · yesterday {yesterday?.onTimePct}%</>} />
        <Kpi icon={<StopOutlined />} label="Cancellations" value={k.cancelled} tone={k.cancelled / Math.max(1, k.orders) > 0.05 ? 'bad' : undefined} foot={<>{((k.cancelled / Math.max(1, k.orders)) * 100).toFixed(1)}% of orders</>} />
        <Kpi icon={<CarOutlined />} label="Riders online" value={k.ridersOnline} foot={<>{k.ridersFree} free in queue · {riders.filter((r) => r.status === 'ON_DELIVERY').length} on the road</>} />
        <Kpi icon={<DatabaseOutlined />} label="Low-stock SKUs" value={lowStock} tone={outStock.length ? 'bad' : lowStock ? 'warn' : undefined} foot={<>{outStock.length} out of stock or hidden</>} />
      </div>

      <div className="dash-grid mt16">
        <Panel title="Orders by hour" sub="Today vs the same day last week" extra={<Legend items={[{ label: 'Today', color: SERIES[0] }, { label: 'Same day last week', color: REF_GRAY, dashed: true }]} />}>
          <div style={{ height: 250 }}>
            <ResponsiveContainer>
              <ComposedChart data={byHour} margin={{ top: 6, right: 6, left: -18, bottom: 0 }} barCategoryGap={6}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="hour" {...AXIS} />
                <YAxis {...AXIS} allowDecimals={false} />
                <Tooltip cursor={{ fill: 'rgba(15,107,67,0.06)' }} content={<ChartTip />} />
                <Bar dataKey="today" name="Today" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
                <Line dataKey="lastWeek" name="Same day last week" stroke={REF_GRAY} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="Order funnel" sub="Today, by furthest state reached">
          {funnel.map((f) => (
            <div key={f.label} className="funnel-row">
              <span className="ink2 sb">{f.label}</span>
              <div className="funnel-bar"><div style={{ width: `${(f.n / Math.max(1, funnel[0].n)) * 100}%`, background: SERIES[0], opacity: 0.35 + 0.65 * (f.n / Math.max(1, funnel[0].n)) }} /></div>
              <b className="num" style={{ textAlign: 'right' }}>{f.n}</b>
            </div>
          ))}
          <div className="divider" />
          <div className="small sb mb8">Right now</div>
          <div className="row wrap" style={{ gap: 6 }}>
            {(['PAYMENT_PENDING', 'CONFIRMED', 'PICKING', 'PACKED', 'OUT_FOR_DELIVERY'] as const).map((st) => (
              <span key={st} className="row" style={{ gap: 4 }}><StateBadge state={st} /><b className="num small">{nowCounts[st] ?? 0}</b></span>
            ))}
          </div>
        </Panel>
      </div>

      <div className="dash-grid mt16">
        <Panel title="Live order feed" sub="Newest first" extra={<span className="chip"><ThunderboltOutlined style={{ color: 'var(--g700)' }} /> Live</span>}>
          <div className="feed">
            {feed.slice(0, 40).map((f) => {
              const tone = f.kind === 'new' ? ['var(--lime)', 'var(--g900)'] : f.kind === 'alert' ? ['var(--tomato-bg)', 'var(--tomato-ink)'] : f.kind === 'refund' ? ['#f1ecfb', '#6544b0'] : f.kind === 'stock' ? ['var(--amber-bg)', 'var(--amber-ink)'] : ['var(--g50)', 'var(--g700)'];
              return (
                <div key={f.id} className={`feed-item ${now - f.at < 4000 ? 'fresh' : ''}`} onClick={() => f.orderId && openOrder(f.orderId)}>
                  <span className="feed-ic" style={{ background: tone[0], color: tone[1] }}>
                    {f.kind === 'new' ? <ThunderboltOutlined /> : f.kind === 'alert' ? <ExclamationCircleOutlined /> : f.kind === 'refund' ? <WalletOutlined /> : f.kind === 'stock' ? <DatabaseOutlined /> : <CheckCircleOutlined />}
                  </span>
                  <span>{f.text}</span>
                  <span className="muted xs num" style={{ whiteSpace: 'nowrap' }}>{ago(f.at, now)}</span>
                </div>
              );
            })}
          </div>
        </Panel>
        <Panel title="Alerts" sub="Needs attention now">
          {alerts.map((a) => (
            <div key={a.title} className={`alert-row ${a.n ? a.tone : 'gray'}`} onClick={a.go}>
              <span className="ic">{a.icon}</span>
              <div className="grow">
                <b>{a.title}</b>
                <div className="muted small ellipsis" style={{ maxWidth: 230 }}>{a.body}</div>
              </div>
              <span className="n" style={{ color: a.n ? (a.tone === 'red' ? 'var(--tomato-ink)' : 'var(--amber-ink)') : 'var(--muted)' }}>{a.n}</span>
            </div>
          ))}
        </Panel>
      </div>
    </div>
  );
}

'use client';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { Area, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  WalletOutlined, ClockCircleOutlined, CheckCircleOutlined, StopOutlined, CarOutlined, DatabaseOutlined, ThunderboltOutlined,
  WarningOutlined, DollarOutlined, InboxOutlined, ExclamationCircleOutlined, ArrowRightOutlined, CheckOutlined,
} from '@ant-design/icons';
import { useStore } from '@/lib/store';
import { useUi } from '@/lib/ui-store';
import { businessDayStart } from '@/lib/biz';
import { kpis, urgency } from '@/lib/selectors';
import { ago, inr, inrShort, PAY_LABEL, time } from '@/lib/format';
import type { PayMethod } from '@/lib/types';
import { AnimatedNumber, Art, Kpi, Panel, useNow, useStock, useSkuViews } from '@/components/ui';
import { AXIS, ChartTip, GRID, Gradients, Legend, REF_GRAY, SERIES } from '@/components/charts';

const EASE = [0.22, 1, 0.36, 1] as const;
const rise = (i: number) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.55, delay: 0.05 * i, ease: EASE } });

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
  const today = useMemo(() => orders.filter((o) => o.createdAt >= start), [orders, start]);
  const yesterday = history.days[history.days.length - 1];
  const lastWeekSame = history.days.length >= 7 ? history.days[history.days.length - 7] : undefined;
  const dayFrac = Math.min(1, Math.max(0.05, (now - start) / (17 * 3600_000)));

  // ---- hourly ----
  const byHour = useMemo(() => {
    const rows: { hour: string; h: number; today: number | null; lastWeek: number }[] = [];
    for (let h = 6; h <= 22; h++) rows.push({ hour: `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`, h, today: 0, lastWeek: history.lastWeekByHour[h] ?? 0 });
    for (const o of today) {
      const r = rows.find((x) => x.h === new Date(o.createdAt).getHours());
      if (r) r.today = (r.today ?? 0) + 1;
    }
    const curH = new Date(now).getHours();
    return rows.map((r) => ({ ...r, today: r.h > curH && now - start < 20 * 3600_000 ? null : r.today }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, history, start, Math.floor(now / 10000)]);

  // ---- pipeline (right now) ----
  const pipe = useMemo(() => {
    const live = orders.filter((o) => ['PAYMENT_PENDING', 'CONFIRMED', 'PICKING', 'PACKED', 'OUT_FOR_DELIVERY'].includes(o.state));
    const stage = (states: string[]) => live.filter((o) => states.includes(o.state));
    const late = (list: typeof live) => list.filter((o) => urgency(o, now) === 'late').length;
    const nw = stage(['PAYMENT_PENDING', 'CONFIRMED']);
    const pk = stage(['PICKING']);
    const pd = stage(['PACKED']);
    const od = stage(['OUT_FOR_DELIVERY']);
    return [
      { key: 'new', label: 'New', color: '#7FB0F0', n: nw.length, late: late(nw), sub: nw.length ? `oldest ${ago(Math.min(...nw.map((o) => o.createdAt)), now).replace(' ago', '')}` : 'none waiting', href: '/orders' },
      { key: 'pick', label: 'Picking', color: '#F7C55E', n: pk.length, late: late(pk), sub: `target under 2 min`, href: '/packing' },
      { key: 'pack', label: 'Packed', color: '#B79CF0', n: pd.length, late: late(pd), sub: pd.some((o) => !o.offer) ? 'needs a rider' : 'riders assigned', href: '/dispatch' },
      { key: 'road', label: 'On the road', color: '#6FD3E0', n: od.length, late: late(od), sub: `${od.filter((o) => o.arrivedAt).length} at the door`, href: '/dispatch' },
      { key: 'done', label: 'Delivered today', color: '#D6F36B', n: k.delivered, late: 0, sub: `${k.onTimePct.toFixed(0)}% on time`, href: '/orders' },
    ];
  }, [orders, now, k.delivered, k.onTimePct]);

  // ---- needs you now ----
  const active = orders.filter((o) => ['CONFIRMED', 'PICKING', 'PACKED', 'OUT_FOR_DELIVERY'].includes(o.state));
  const breaching = active.filter((o) => urgency(o, now) === 'late').sort((a, b) => (a.promiseAt ?? 0) - (b.promiseAt ?? 0));
  const atRisk = active.filter((o) => urgency(o, now) === 'risk');
  const idle = riders.filter((r) => r.status === 'AT_STORE' && now - r.queuedAt > 15 * 60_000);
  const payFails = orders.filter((o) => o.payment.status === 'failed' && (o.stamps.CANCELLED ?? 0) > now - 60 * 60_000);
  const waitingRider = orders.filter((o) => o.state === 'PACKED' && now - (o.stamps.PACKED ?? now) > 60_000);
  const expired = batches.filter((b) => b.qty > 0 && b.sellBy <= now);
  const needs: { tone: 'red' | 'amber'; icon: ReactNode; n: number; title: string; body: string; cta: string; go: () => void }[] = [
    { tone: 'red', icon: <ClockCircleOutlined />, n: breaching.length, title: 'Orders running late', body: breaching.slice(0, 3).map((o) => o.id).join(', ') + (atRisk.length ? ` · ${atRisk.length} more at risk` : ''), cta: 'Open the latest', go: () => (breaching[0] ? openOrder(breaching[0].id) : router.push('/orders')) },
    { tone: 'red', icon: <DatabaseOutlined />, n: outStock.length, title: 'Products out of stock', body: outStock.slice(0, 3).map(([id]) => views[id]?.name).join(', '), cta: 'Restock', go: () => router.push('/inventory') },
    { tone: 'red', icon: <DollarOutlined />, n: payFails.length, title: 'Payments failed in the last hour', body: payFails.slice(-3).map((o) => `${o.id} ${o.payment.method}`).join(', '), cta: 'Review', go: () => router.push(session?.role === 'manager' ? '/orders' : '/payments') },
    { tone: 'amber', icon: <InboxOutlined />, n: waitingRider.length, title: 'Packed bags waiting for a rider', body: waitingRider.map((o) => o.id).slice(0, 3).join(', '), cta: 'Dispatch', go: () => router.push('/dispatch') },
    { tone: 'amber', icon: <WarningOutlined />, n: expired.length, title: 'Crates past their sell-by time', body: expired.map((b) => views[b.skuId]?.name).slice(0, 3).join(', '), cta: 'Write off', go: () => router.push('/inventory?tab=batches') },
    { tone: 'amber', icon: <CarOutlined />, n: idle.length, title: 'Riders idle over 15 min', body: idle.slice(0, 3).map((r) => r.name.split(' ')[0]).join(', '), cta: 'See riders', go: () => router.push('/dispatch') },
  ];
  const urgent = needs.filter((n) => n.n > 0);
  const calm = needs.filter((n) => n.n === 0);

  // ---- payment mix ----
  const mix = useMemo(() => {
    const valid = today.filter((o) => !['CANCELLED', 'CREATED', 'PAYMENT_PENDING'].includes(o.state));
    const methods: PayMethod[] = ['UPI', 'CARD', 'WALLET', 'COD'];
    const total = valid.reduce((s, o) => s + o.bill.total, 0);
    return methods.map((m, i) => {
      const list = valid.filter((o) => o.payment.method === m);
      const amt = list.reduce((s, o) => s + o.bill.total, 0);
      return { m, label: PAY_LABEL[m], n: list.length, amt, pct: total ? (amt / total) * 100 : 0, color: SERIES[i] };
    });
  }, [today]);

  // ---- funnel ----
  const funnel = useMemo(() => {
    const reached = (st: string) => today.filter((o) => o.stamps[st as keyof typeof o.stamps]).length;
    return [
      { label: 'Placed', n: today.length },
      { label: 'Confirmed', n: reached('CONFIRMED') },
      { label: 'Picked', n: reached('PACKED') },
      { label: 'Out for delivery', n: reached('OUT_FOR_DELIVERY') },
      { label: 'Delivered', n: reached('DELIVERED') },
    ];
  }, [today]);

  // ---- sparks: last 13 days + today ----
  const last = history.days.slice(-13);
  const sparkAov = [...last.map((d) => d.gmv / Math.max(1, d.delivered)), k.aov];
  const sparkOnTime = [...last.map((d) => d.onTimePct), k.onTimePct];
  const sparkCancel = [...last.map((d) => d.cancelled), k.cancelled];

  const hour = new Date(now).getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const pctVs = (a: number, b?: number) => (b ? Math.round(((a - b) / b) * 100) : 0);
  const gmvPace = lastWeekSame ? pctVs(k.gmv, lastWeekSame.gmv * dayFrac) : 0;
  const ordersPace = lastWeekSame ? pctVs(k.orders, lastWeekSame.orders * dayFrac) : 0;
  const late = k.delivered - Math.round((k.onTimePct / 100) * k.delivered);

  return (
    <div>
      {/* ================= HERO ================= */}
      <motion.section className="hero" {...rise(0)}>
        <div className="hero-grid">
          <div>
            <div className="row" style={{ gap: 10, color: 'rgba(255,255,255,0.6)', fontSize: 12.5, fontWeight: 500 }}>
              <span className="row" style={{ gap: 6 }}><span style={{ width: 7, height: 7, borderRadius: 9, background: 'var(--lime)', boxShadow: '0 0 0 4px rgba(214,243,107,0.2)' }} /> Live</span>
              <span>·</span>
              <span>Baner dark store · since {time(start)}</span>
            </div>
            <h1 className="mt12">
              {greeting}, {session?.name.split(' ')[0]}.<br />
              <em>{k.active} {k.active === 1 ? 'order is' : 'orders are'}</em> on the move.
            </h1>
            <p className="lede">
              {urgent.length === 0 ? 'Nothing needs you right now. The team and riders are keeping up.' : `${urgent.length} ${urgent.length === 1 ? 'thing needs' : 'things need'} your attention. They’re listed just below.`}
            </p>
            <div className="hero-stats">
              <div className={`hero-stat ${flash ? 'flash' : ''}`}>
                <b><AnimatedNumber value={k.orders} />{lastWeekSame && <span className={`delta ${ordersPace >= 0 ? 'up' : 'down'}`}>{ordersPace >= 0 ? '+' : ''}{ordersPace}%</span>}</b>
                <span>orders today · vs last week’s pace</span>
              </div>
              <div className="hero-stat">
                <b><AnimatedNumber value={k.gmv} format={(v) => inrShort(v)} />{lastWeekSame && <span className={`delta ${gmvPace >= 0 ? 'up' : 'down'}`}>{gmvPace >= 0 ? '+' : ''}{gmvPace}%</span>}</b>
                <span>sales (GMV)</span>
              </div>
              <div className="hero-stat">
                <b><AnimatedNumber value={k.avgDelivery} format={(v) => v.toFixed(1)} /><small style={{ fontSize: 15, opacity: 0.6, marginLeft: 3 }}>min</small></b>
                <span>avg delivery · promise 14</span>
              </div>
              <div className="hero-stat">
                <b><AnimatedNumber value={k.ridersOnline} /></b>
                <span>riders online · {k.ridersFree} free</span>
              </div>
            </div>
          </div>
          <div className="row" style={{ gap: 22 }}>
            <Ring pct={k.onTimePct} target={90} />
            <div className="ring-legend">
              <span><i style={{ background: 'var(--lime)' }} /><b>{k.delivered - late}</b> on time</span>
              <span><i style={{ background: 'rgba(255,255,255,0.18)' }} /><b>{late}</b> late</span>
              <span><i style={{ background: 'transparent', border: '1px dashed rgba(255,255,255,0.6)' }} />target 90%</span>
              <span style={{ opacity: 0.6 }}>yesterday {yesterday?.onTimePct}%</span>
            </div>
          </div>
        </div>

        <div className="pipe">
          {pipe.map((p, i) => (
            <button key={p.key} className={`pipe-stage ${p.late ? 'hot' : ''}`} onClick={() => router.push(p.href)}>
              <div className="lbl"><i style={{ background: p.color }} />{p.label}</div>
              <b><AnimatedNumber value={p.n} /></b>
              <small>{p.late ? <span style={{ color: '#ffc2b0' }}>{p.late} late · </span> : null}{p.sub}</small>
              {i < pipe.length - 2 && <div className="pipe-flow" />}
            </button>
          ))}
        </div>
      </motion.section>

      {/* ================= STAT TILES ================= */}
      <div className="grid4 mt16">
        <motion.div {...rise(1)}><Kpi icon={<WalletOutlined />} label="Average order value" value={inr(k.aov)} spark={sparkAov} foot={yesterday && <><span className={`delta ${k.aov >= yesterday.gmv / yesterday.delivered ? 'up' : 'down'}`}>{pctVs(k.aov, yesterday.gmv / yesterday.delivered) >= 0 ? '+' : ''}{pctVs(k.aov, yesterday.gmv / yesterday.delivered)}%</span> vs yesterday</>} /></motion.div>
        <motion.div {...rise(2)}><Kpi icon={<CheckCircleOutlined />} label="Delivered on time" value={k.onTimePct.toFixed(1)} unit="%" spark={sparkOnTime} tone={k.onTimePct < 85 && k.delivered > 0 ? 'warn' : undefined} foot={<>Target 90% · yesterday {yesterday?.onTimePct}%</>} /></motion.div>
        <motion.div {...rise(3)}><Kpi icon={<StopOutlined />} label="Cancellations" value={k.cancelled} spark={sparkCancel} sparkColor="#B23A19" tone={k.cancelled / Math.max(1, k.orders) > 0.05 ? 'bad' : undefined} foot={<>{((k.cancelled / Math.max(1, k.orders)) * 100).toFixed(1)}% of orders</>} /></motion.div>
        <motion.div {...rise(4)}><Kpi icon={<DatabaseOutlined />} label="Low-stock products" value={lowStock} tone={outStock.length ? 'bad' : lowStock ? 'warn' : undefined} foot={<>{outStock.length} out of stock or hidden</>} /></motion.div>
      </div>

      {/* ================= NEEDS + HOURLY ================= */}
      <div className="dash-grid mt16">
        <motion.div {...rise(5)} style={{ minWidth: 0 }}>
          <Panel title="Orders by hour" sub="Today compared with the same day last week" extra={<Legend items={[{ label: 'Today', color: SERIES[0] }, { label: 'Same day last week', color: REF_GRAY, dashed: true }]} />}>
            <div className="chart-fill">
              <ResponsiveContainer>
                <ComposedChart data={byHour} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <Gradients />
                  <CartesianGrid {...GRID} />
                  <XAxis dataKey="hour" {...AXIS} />
                  <YAxis {...AXIS} allowDecimals={false} />
                  <Tooltip cursor={{ stroke: '#0F6B43', strokeWidth: 1, strokeDasharray: '3 3' }} content={<ChartTip />} />
                  <Area type="monotone" dataKey="today" name="Today" stroke={SERIES[0]} strokeWidth={2.5} fill="url(#g-green-area)" dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }} connectNulls={false} isAnimationActive={false} />
                  <Line type="monotone" dataKey="lastWeek" name="Same day last week" stroke={REF_GRAY} strokeWidth={2} strokeDasharray="5 5" dot={false} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </motion.div>
        <motion.div {...rise(6)} style={{ minWidth: 0 }}>
          <Panel title="Needs you now" sub={urgent.length ? 'Most urgent first. Click to act.' : 'Checked every second'}>
            {urgent.length ? (
              <div className="need-list">
                {urgent.map((a) => (
                  <button key={a.title} className={`need ${a.tone}`} onClick={a.go}>
                    <span className="ic">{a.icon}</span>
                    <div style={{ minWidth: 0 }}>
                      <b>{a.title}</b>
                      <div className="muted small ellipsis">{a.body}</div>
                      <span className="go mt4">{a.cta} <ArrowRightOutlined /></span>
                    </div>
                    <span className="n">{a.n}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="all-clear">
                <Art name="sprout" size={96} />
                <b>All clear</b>
                <span className="muted small">No late orders, stock-outs, failed payments or idle riders.</span>
              </div>
            )}
            {calm.length > 0 && (
              <div className="quiet-list">
                {calm.map((c) => <span key={c.title} className="quiet"><CheckOutlined /> {c.title}: none</span>)}
              </div>
            )}
          </Panel>
        </motion.div>
      </div>

      {/* ================= FEED · MIX · FUNNEL ================= */}
      <div className="dash-grid3 mt16">
        <motion.div {...rise(7)} style={{ minWidth: 0 }}>
          <Panel title="Live activity" sub="Newest first · click to open" extra={<span className="chip"><ThunderboltOutlined style={{ color: 'var(--g700)' }} /> Live</span>}>
            <div className="feed">
              {feed.slice(0, 40).map((f) => {
                const tone = f.kind === 'new' ? ['var(--lime)', 'var(--g900)'] : f.kind === 'alert' ? ['var(--tomato-bg)', 'var(--tomato-ink)'] : f.kind === 'refund' ? ['var(--violet-bg)', 'var(--violet)'] : f.kind === 'stock' ? ['var(--amber-bg)', 'var(--amber-ink)'] : ['var(--g50)', 'var(--g700)'];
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
        </motion.div>

        <motion.div {...rise(8)} style={{ minWidth: 0 }}>
          <Panel title="How customers paid" sub="Today, by sales value">
            <div className="col panel-fill" style={{ gap: 16, alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ width: 180, height: 180, position: 'relative', flex: 'none' }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={mix} dataKey="amt" nameKey="label" innerRadius={60} outerRadius={86} paddingAngle={2} cornerRadius={5} stroke="#fff" strokeWidth={2} isAnimationActive={false}>
                      {mix.map((m) => <Cell key={m.m} fill={m.color} />)}
                    </Pie>
                    <Tooltip content={<ChartTip fmt={(v) => inr(v)} />} />
                  </PieChart>
                </ResponsiveContainer>
                <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', pointerEvents: 'none' }}>
                  <div><div style={{ fontSize: 20, fontWeight: 650, letterSpacing: -0.6 }}>{inrShort(k.gmv)}</div><div className="xs muted">today</div></div>
                </div>
              </div>
              <div className="donut-legend grow">
                {mix.map((m) => (
                  <div key={m.m} className="row">
                    <i style={{ background: m.color }} />
                    <span className="lg-text">
                      <span className="lg-top"><span className="ellipsis">{m.label}</span><b className="num">{m.pct.toFixed(0)}%</b></span>
                      <span className="xs muted num">{m.n} orders</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </Panel>
        </motion.div>

        <motion.div {...rise(9)} style={{ minWidth: 0 }}>
          <Panel title="Today’s funnel" sub="How far orders got">
            <div className="funnel">
            {funnel.map((f, i) => {
              const pct = (f.n / Math.max(1, funnel[0].n)) * 100;
              return (
                <div key={f.label} className="funnel-row">
                  <span className="ink2 sb">{f.label}</span>
                  <div className="funnel-bar"><div style={{ width: `${pct}%`, opacity: 0.45 + 0.55 * (pct / 100) }} /></div>
                  <span style={{ textAlign: 'right' }}><b className="num">{f.n}</b>{i > 0 && <div className="xs muted num">{pct.toFixed(0)}%</div>}</span>
                </div>
              );
            })}
            </div>
          </Panel>
        </motion.div>
      </div>
    </div>
  );
}

/** On-time ring: lime arc for the share delivered on time, dashed tick at the target. */
function Ring({ pct, target }: { pct: number; target: number }) {
  const r = 78;
  const c = 2 * Math.PI * r;
  const t = (target / 100) * 2 * Math.PI - Math.PI / 2;
  return (
    <div className="ring-wrap" role="img" aria-label={`${pct.toFixed(0)}% delivered on time, target ${target}%`}>
      <svg viewBox="0 0 188 188" width="188" height="188">
        <defs>
          <linearGradient id="ring-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F3FFC7" />
            <stop offset="100%" stopColor="#B5D94A" />
          </linearGradient>
        </defs>
        <circle cx="94" cy="94" r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="14" />
        <motion.circle
          cx="94" cy="94" r={r} fill="none" stroke="url(#ring-g)" strokeWidth="14" strokeLinecap="round"
          transform="rotate(-90 94 94)" strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.min(100, pct) / 100) }}
          transition={{ duration: 1.2, ease: EASE }}
          style={{ filter: 'drop-shadow(0 0 10px rgba(214,243,107,0.45))' }}
        />
        <line x1={94 + (r - 12) * Math.cos(t)} y1={94 + (r - 12) * Math.sin(t)} x2={94 + (r + 12) * Math.cos(t)} y2={94 + (r + 12) * Math.sin(t)} stroke="rgba(255,255,255,0.7)" strokeWidth="2" strokeDasharray="3 2" />
      </svg>
      <div className="ring-c">
        <div>
          <b><AnimatedNumber value={pct} format={(v) => v.toFixed(0)} /><span style={{ fontSize: 20, opacity: 0.7 }}>%</span></b>
          <small>delivered on time</small>
        </div>
      </div>
    </div>
  );
}

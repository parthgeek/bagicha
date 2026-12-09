'use client';
import { useMemo, useState, type ReactNode } from 'react';
import { App, Button, DatePicker, Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  BarChartOutlined, ShoppingOutlined, ClockCircleOutlined, InboxOutlined, CarOutlined, DeleteOutlined, StopOutlined,
  RollbackOutlined, DownloadOutlined,
} from '@ant-design/icons';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import dayjs, { type Dayjs } from 'dayjs';
import { useStore } from '@/lib/store';
import { businessDayStart, dayKey } from '@/lib/biz';
import { deliveryMins } from '@/lib/selectors';
import { inr, inrShort, shortDay } from '@/lib/format';
import { downloadCsv } from '@/lib/csv';
import type { CancelDay, DayFact, ItemDay, PickerDay, RefundDay, RiderDay, WasteDay } from '@/lib/types';
import { Kpi, PageHeader, Panel, Thumb, useNow, useSkuViews } from '@/components/ui';
import { AXIS, ChartTip, GRID, Gradients, Legend, SERIES } from '@/components/charts';

type Key = 'sales' | 'items' | 'delivery' | 'pickers' | 'riders' | 'waste' | 'cancels' | 'refunds';
const REPORTS: { key: Key; title: string; icon: ReactNode; sub: string }[] = [
  { key: 'sales', title: 'Sales by day', icon: <BarChartOutlined />, sub: 'Orders, GMV and average order value' },
  { key: 'items', title: 'Item-wise sales', icon: <ShoppingOutlined />, sub: 'Units and revenue per SKU' },
  { key: 'delivery', title: 'Delivery time & on-time %', icon: <ClockCircleOutlined />, sub: 'Against the 14-minute promise' },
  { key: 'pickers', title: 'Picker performance', icon: <InboxOutlined />, sub: 'Orders per hour and pick time' },
  { key: 'riders', title: 'Rider performance', icon: <CarOutlined />, sub: 'Trips, trip time, on-time %, COD' },
  { key: 'waste', title: 'Wastage & expired stock', icon: <DeleteOutlined />, sub: 'Written-off units and value' },
  { key: 'cancels', title: 'Cancellations by reason', icon: <StopOutlined />, sub: 'Why orders did not complete' },
  { key: 'refunds', title: 'Refunds', icon: <RollbackOutlined />, sub: 'Refunded amount by day and reason' },
];

/** Builds today's facts from live state so the reports include the current day. */
function useToday() {
  const orders = useStore((s) => s.orders);
  const refunds = useStore((s) => s.refunds);
  const riders = useStore((s) => s.riders);
  const pickers = useStore((s) => s.pickers);
  const moves = useStore((s) => s.stockMoves);
  const skus = useStore((s) => s.skus);
  const deposits = useStore((s) => s.codDeposits);
  const now = useNow();
  const bucket = Math.floor(now / 15000);
  return useMemo(() => {
    const start = businessDayStart(now);
    const day = dayKey(now);
    const today = orders.filter((o) => o.createdAt >= start);
    const delivered = today.filter((o) => o.stamps.DELIVERED);
    const valid = today.filter((o) => !['CANCELLED', 'CREATED', 'PAYMENT_PENDING'].includes(o.state));
    const rf = refunds.filter((r) => r.createdAt >= start && r.status !== 'REJECTED');
    const mins = delivered.map((o) => deliveryMins(o)!);
    const fact: DayFact = {
      day,
      orders: today.length,
      delivered: delivered.length,
      gmv: valid.reduce((s, o) => s + o.bill.total, 0),
      cancelled: today.filter((o) => o.state === 'CANCELLED').length,
      avgDeliveryMin: mins.length ? Math.round((mins.reduce((a, b) => a + b, 0) / mins.length) * 10) / 10 : 0,
      onTimePct: delivered.length ? Math.round((delivered.filter((o) => o.stamps.DELIVERED! <= (o.promiseAt ?? Infinity)).length / delivered.length) * 1000) / 10 : 0,
      refunds: rf.length,
      refundAmount: rf.reduce((s, r) => s + r.amount, 0),
    };
    const itemMap: Record<string, ItemDay> = {};
    valid.forEach((o) => o.items.filter((i) => i.status !== 'OOS').forEach((i) => {
      const r = (itemMap[i.skuId] ??= { day, skuId: i.skuId, qty: 0, revenue: 0 });
      r.qty += i.qty;
      r.revenue += i.qty * i.price;
    }));
    const pk: PickerDay[] = pickers.map((p) => {
      const mine = today.filter((o) => o.pickerId === p.id && o.stamps.PACKED && o.stamps.PICKING);
      const secs = mine.map((o) => (o.stamps.PACKED! - o.stamps.PICKING!) / 1000);
      const hours = Math.max(1, (now - start) / 3600_000);
      return { day, pickerId: p.id, orders: mine.length, hours: Math.round(hours * 10) / 10, avgPickSec: secs.length ? Math.round(secs.reduce((a, b) => a + b, 0) / secs.length) : 0, accuracy: 99.2 };
    }).filter((p) => p.orders > 0);
    const rd: RiderDay[] = riders.map((r) => {
      const t = r.trips.filter((x) => x.start >= start);
      return { day, riderId: r.id, trips: t.length, avgTripMin: t.length ? Math.round((t.reduce((s, x) => s + (x.end - x.start), 0) / t.length / 60000) * 10) / 10 : 0, onTimePct: t.length ? Math.round((t.filter((x) => x.onTime).length / t.length) * 100) : 0, codCollected: t.reduce((s, x) => s + x.cod, 0), codDeposited: deposits.filter((d) => d.riderId === r.id && d.day === day).reduce((s, d) => s + d.amount, 0), rating: r.rating };
    }).filter((r) => r.trips > 0);
    const waste: WasteDay[] = moves.filter((m) => m.at >= start && (m.reason === 'EXPIRED' || m.reason === 'DAMAGED')).map((m) => ({ day, skuId: m.skuId, qty: -m.delta, value: -m.delta * (skus.find((s) => s.id === m.skuId)?.price ?? 0), reason: m.reason as 'EXPIRED' | 'DAMAGED' }));
    const cancels: CancelDay[] = Object.entries(today.filter((o) => o.state === 'CANCELLED').reduce<Record<string, number>>((m, o) => ((m[o.cancelReason ?? 'Other'] = (m[o.cancelReason ?? 'Other'] ?? 0) + 1), m), {})).map(([reason, count]) => ({ day, reason, count }));
    const rfd: RefundDay[] = rf.map((r) => ({ day, orderId: r.orderId, amount: r.amount, reason: r.reason, method: r.method, status: r.status }));
    return { day, fact, items: Object.values(itemMap), pk, rd, waste, cancels, rfd };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, refunds, riders, pickers, moves, skus, deposits, bucket]);
}

export default function Reports() {
  const now = useNow();
  const history = useStore((s) => s.history);
  const riders = useStore((s) => s.riders);
  const pickers = useStore((s) => s.pickers);
  const views = useSkuViews();
  const today = useToday();
  const { message } = App.useApp();
  const [key, setKey] = useState<Key>('sales');
  const [range, setRange] = useState<[Dayjs, Dayjs]>([dayjs(now).subtract(6, 'day'), dayjs(now)]);
  const from = range[0].format('YYYY-MM-DD');
  const to = range[1].format('YYYY-MM-DD');
  const inR = (d: string) => d >= from && d <= to;
  const withToday = inR(today.day);

  const days = [...history.days.filter((d) => inR(d.day)), ...(withToday ? [today.fact] : [])];
  const meta = REPORTS.find((r) => r.key === key)!;

  let kpis: ReactNode = null;
  let chart: ReactNode = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let columns: ColumnsType<any> = [];
  let rows: Record<string, unknown>[] = [];

  const sumBy = <T,>(arr: T[], k: (t: T) => string, f: (acc: Record<string, number>, t: T) => void) => {
    const m: Record<string, Record<string, number>> = {};
    arr.forEach((t) => f((m[k(t)] ??= {}), t));
    return m;
  };

  if (key === 'sales') {
    rows = days.map((d) => ({ day: d.day, orders: d.orders, delivered: d.delivered, cancelled: d.cancelled, gmv: d.gmv, aov: Math.round(d.gmv / Math.max(1, d.delivered)) }));
    const gmv = days.reduce((s, d) => s + d.gmv, 0);
    const ord = days.reduce((s, d) => s + d.orders, 0);
    kpis = <><Kpi label="GMV" value={inrShort(gmv)} /><Kpi label="Orders" value={ord.toLocaleString('en-IN')} /><Kpi label="Avg order value" value={inr(gmv / Math.max(1, days.reduce((s, d) => s + d.delivered, 0)))} /><Kpi label="Avg orders / day" value={Math.round(ord / Math.max(1, days.length))} /></>;
    chart = (
      <BarChart data={rows} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
        <Gradients />
        <CartesianGrid {...GRID} />
        <XAxis dataKey="day" tickFormatter={shortDay} {...AXIS} />
        <YAxis tickFormatter={(v) => inrShort(v)} {...AXIS} width={64} />
        <Tooltip cursor={{ fill: 'rgba(15,107,67,0.05)', radius: 8 }} content={<ChartTip fmt={(v) => inr(v)} />} labelFormatter={(l) => shortDay(String(l))} />
        <Bar dataKey="gmv" name="GMV" fill="url(#g-green)" radius={[6, 6, 0, 0]} maxBarSize={36} />
      </BarChart>
    );
    columns = [
      { title: 'Day', dataIndex: 'day', render: (v) => shortDay(v) + (v === today.day ? ' (today, live)' : '') },
      { title: 'Orders', dataIndex: 'orders', align: 'right' },
      { title: 'Delivered', dataIndex: 'delivered', align: 'right' },
      { title: 'Cancelled', dataIndex: 'cancelled', align: 'right' },
      { title: 'GMV', dataIndex: 'gmv', align: 'right', render: (v) => <b className="num">{inr(v)}</b> },
      { title: 'AOV', dataIndex: 'aov', align: 'right', render: (v) => inr(v) },
    ];
  }

  if (key === 'items') {
    const agg = sumBy([...history.items.filter((i) => inR(i.day)), ...(withToday ? today.items : [])], (i) => i.skuId, (a, i) => { a.qty = (a.qty ?? 0) + i.qty; a.revenue = (a.revenue ?? 0) + i.revenue; });
    const total = Object.values(agg).reduce((s, a) => s + a.revenue, 0);
    rows = Object.entries(agg).map(([skuId, a]) => ({ sku: skuId, name: `${views[skuId]?.name} ${views[skuId]?.unit}`, qty: a.qty, revenue: a.revenue, share: Math.round((a.revenue / Math.max(1, total)) * 1000) / 10 })).sort((a, b) => (b.revenue as number) - (a.revenue as number));
    kpis = <><Kpi label="Units sold" value={rows.reduce((s, r) => s + (r.qty as number), 0).toLocaleString('en-IN')} /><Kpi label="Item revenue" value={inrShort(total)} /><Kpi label="Top SKU" value={<span style={{ fontSize: 18 }}>{views[rows[0]?.sku as string]?.name ?? '–'}</span>} /><Kpi label="SKUs sold" value={rows.length} /></>;
    chart = (
      <BarChart data={rows.slice(0, 10)} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
        <Gradients />
        <CartesianGrid {...GRID} horizontal={false} vertical />
        <XAxis type="number" tickFormatter={(v) => inrShort(v)} {...AXIS} />
        <YAxis type="category" dataKey="name" width={190} {...AXIS} />
        <Tooltip cursor={{ fill: 'rgba(15,107,67,0.05)', radius: 8 }} content={<ChartTip fmt={(v) => inr(v)} />} />
        <Bar dataKey="revenue" name="Revenue" fill="url(#g-green)" radius={[0, 6, 6, 0]} maxBarSize={18} />
      </BarChart>
    );
    columns = [
      { title: 'Product', dataIndex: 'sku', render: (v) => <div className="prod-cell"><Thumb src={views[v]?.image} size="sm" /><span className="nm">{views[v]?.name} <span className="muted small">{views[v]?.unit}</span></span></div> },
      { title: 'Units', dataIndex: 'qty', align: 'right', sorter: (a, b) => a.qty - b.qty },
      { title: 'Revenue', dataIndex: 'revenue', align: 'right', render: (v) => <b className="num">{inr(v)}</b>, sorter: (a, b) => a.revenue - b.revenue },
      { title: 'Share', dataIndex: 'share', align: 'right', render: (v) => `${v}%` },
    ];
  }

  if (key === 'delivery') {
    rows = days.map((d) => ({ day: d.day, delivered: d.delivered, avg_delivery_min: d.avgDeliveryMin, on_time_pct: d.onTimePct }));
    const avg = days.reduce((s, d) => s + d.avgDeliveryMin * d.delivered, 0) / Math.max(1, days.reduce((s, d) => s + d.delivered, 0));
    const ot = days.reduce((s, d) => s + d.onTimePct * d.delivered, 0) / Math.max(1, days.reduce((s, d) => s + d.delivered, 0));
    kpis = <><Kpi label="Avg delivery time" value={avg.toFixed(1)} unit="min" /><Kpi label="On time" value={ot.toFixed(1)} unit="%" tone={ot < 90 ? 'warn' : undefined} /><Kpi label="Promise" value="14" unit="min" /><Kpi label="Best day" value={shortDay([...days].sort((a, b) => a.avgDeliveryMin - b.avgDeliveryMin)[0]?.day ?? today.day)} /></>;
    chart = (
      <div className="grid2" style={{ height: '100%' }}>
        <ResponsiveContainer>
          <LineChart data={rows} margin={{ top: 18, right: 12, left: -10, bottom: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="day" tickFormatter={shortDay} {...AXIS} />
            <YAxis {...AXIS} domain={[0, 18]} unit="m" />
            <ReferenceLine y={14} stroke="#E4572E" strokeDasharray="4 4" label={{ value: '14-min promise', position: 'insideTopRight', fill: '#B83D1C', fontSize: 11 }} />
            <Tooltip content={<ChartTip fmt={(v) => `${v} min`} />} labelFormatter={(l) => shortDay(String(l))} />
            <Line dataKey="avg_delivery_min" name="Avg delivery time" stroke={SERIES[0]} strokeWidth={2.5} dot={{ r: 4, fill: SERIES[0], stroke: '#fff', strokeWidth: 2 }} />
          </LineChart>
        </ResponsiveContainer>
        <ResponsiveContainer>
          <LineChart data={rows} margin={{ top: 18, right: 12, left: -10, bottom: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="day" tickFormatter={shortDay} {...AXIS} />
            <YAxis {...AXIS} domain={[60, 100]} unit="%" />
            <ReferenceLine y={90} stroke="#A9B4AD" strokeDasharray="4 4" label={{ value: '90% target', position: 'insideBottomRight', fill: '#74827A', fontSize: 11 }} />
            <Tooltip content={<ChartTip fmt={(v) => `${v}%`} />} labelFormatter={(l) => shortDay(String(l))} />
            <Line dataKey="on_time_pct" name="On time" stroke={SERIES[2]} strokeWidth={2.5} dot={{ r: 4, fill: SERIES[2], stroke: '#fff', strokeWidth: 2 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
    columns = [
      { title: 'Day', dataIndex: 'day', render: (v) => shortDay(v) },
      { title: 'Delivered', dataIndex: 'delivered', align: 'right' },
      { title: 'Avg delivery time', dataIndex: 'avg_delivery_min', align: 'right', render: (v) => <span style={{ color: v > 14 ? 'var(--tomato-ink)' : undefined }} className="num b">{v} min</span> },
      { title: 'On time', dataIndex: 'on_time_pct', align: 'right', render: (v) => `${v}%` },
    ];
  }

  if (key === 'pickers') {
    const agg = sumBy([...history.pickers.filter((p) => inR(p.day)), ...(withToday ? today.pk : [])], (p) => p.pickerId, (a, p) => { a.orders = (a.orders ?? 0) + p.orders; a.hours = (a.hours ?? 0) + p.hours; a.secW = (a.secW ?? 0) + p.avgPickSec * p.orders; a.accW = (a.accW ?? 0) + p.accuracy * p.orders; a.days = (a.days ?? 0) + 1; });
    rows = Object.entries(agg).map(([id, a]) => ({ picker: pickers.find((p) => p.id === id)?.name ?? id, days: a.days, orders: a.orders, hours: Math.round(a.hours), orders_per_hour: Math.round((a.orders / Math.max(1, a.hours)) * 10) / 10, avg_pick_sec: Math.round(a.secW / Math.max(1, a.orders)), accuracy_pct: Math.round((a.accW / Math.max(1, a.orders)) * 10) / 10 })).sort((a, b) => (b.orders_per_hour as number) - (a.orders_per_hour as number));
    const tot = rows.reduce((s, r) => s + (r.orders as number), 0);
    kpis = <><Kpi label="Orders picked" value={tot.toLocaleString('en-IN')} /><Kpi label="Avg pick time" value={Math.round(rows.reduce((s, r) => s + (r.avg_pick_sec as number) * (r.orders as number), 0) / Math.max(1, tot))} unit="sec" foot="Target under 120 s" /><Kpi label="Top picker" value={<span style={{ fontSize: 18 }}>{rows[0]?.picker as string}</span>} /><Kpi label="Pickers" value={rows.length} /></>;
    chart = (
      <BarChart data={rows} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
        <Gradients />
        <CartesianGrid {...GRID} />
        <XAxis dataKey="picker" {...AXIS} />
        <YAxis {...AXIS} />
        <Tooltip cursor={{ fill: 'rgba(15,107,67,0.05)', radius: 8 }} content={<ChartTip />} />
        <Bar dataKey="orders_per_hour" name="Orders per hour" fill="url(#g-green)" radius={[6, 6, 0, 0]} maxBarSize={48} />
      </BarChart>
    );
    columns = [
      { title: 'Picker', dataIndex: 'picker', render: (v) => <b>{v}</b> },
      { title: 'Days', dataIndex: 'days', align: 'right' },
      { title: 'Orders', dataIndex: 'orders', align: 'right' },
      { title: 'Hours', dataIndex: 'hours', align: 'right' },
      { title: 'Orders / hour', dataIndex: 'orders_per_hour', align: 'right', render: (v) => <b className="num">{v}</b> },
      { title: 'Avg pick time', dataIndex: 'avg_pick_sec', align: 'right', render: (v) => <span style={{ color: v > 120 ? 'var(--tomato-ink)' : undefined }}>{v} s</span> },
      { title: 'Accuracy', dataIndex: 'accuracy_pct', align: 'right', render: (v) => `${v}%` },
    ];
  }

  if (key === 'riders') {
    const agg = sumBy([...history.riders.filter((p) => inR(p.day)), ...(withToday ? today.rd : [])], (p) => p.riderId, (a, p) => { a.trips = (a.trips ?? 0) + p.trips; a.tripW = (a.tripW ?? 0) + p.avgTripMin * p.trips; a.otW = (a.otW ?? 0) + p.onTimePct * p.trips; a.cod = (a.cod ?? 0) + p.codCollected; a.rating = p.rating; });
    rows = Object.entries(agg).map(([id, a]) => ({ rider: riders.find((r) => r.id === id)?.name ?? id, trips: a.trips, avg_trip_min: Math.round((a.tripW / Math.max(1, a.trips)) * 10) / 10, on_time_pct: Math.round(a.otW / Math.max(1, a.trips)), cod_collected: a.cod, rating: a.rating })).sort((a, b) => (b.trips as number) - (a.trips as number));
    kpis = <><Kpi label="Trips" value={rows.reduce((s, r) => s + (r.trips as number), 0).toLocaleString('en-IN')} /><Kpi label="Avg trip" value={(rows.reduce((s, r) => s + (r.avg_trip_min as number) * (r.trips as number), 0) / Math.max(1, rows.reduce((s, r) => s + (r.trips as number), 0))).toFixed(1)} unit="min" foot="Target 6–8 min" /><Kpi label="COD collected" value={inrShort(rows.reduce((s, r) => s + (r.cod_collected as number), 0))} /><Kpi label="Active riders" value={rows.length} /></>;
    chart = (
      <BarChart data={rows.slice(0, 14)} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
        <Gradients />
        <CartesianGrid {...GRID} />
        <XAxis dataKey="rider" tickFormatter={(v: string) => v.split(' ')[0]} {...AXIS} interval={0} />
        <YAxis {...AXIS} />
        <Tooltip cursor={{ fill: 'rgba(15,107,67,0.05)', radius: 8 }} content={<ChartTip />} />
        <Bar dataKey="trips" name="Trips" fill="url(#g-green)" radius={[6, 6, 0, 0]} maxBarSize={32} />
      </BarChart>
    );
    columns = [
      { title: 'Rider', dataIndex: 'rider', render: (v) => <b>{v}</b> },
      { title: 'Trips', dataIndex: 'trips', align: 'right', sorter: (a, b) => a.trips - b.trips },
      { title: 'Avg trip', dataIndex: 'avg_trip_min', align: 'right', render: (v) => <span style={{ color: v > 8 ? 'var(--tomato-ink)' : undefined }}>{v} min</span>, sorter: (a, b) => a.avg_trip_min - b.avg_trip_min },
      { title: 'On time', dataIndex: 'on_time_pct', align: 'right', render: (v) => `${v}%` },
      { title: 'COD collected', dataIndex: 'cod_collected', align: 'right', render: (v) => inr(v) },
      { title: 'Rating', dataIndex: 'rating', align: 'right', render: (v) => `★ ${v}` },
    ];
  }

  if (key === 'waste') {
    const all = [...history.waste.filter((w) => inR(w.day)), ...(withToday ? today.waste : [])];
    const byDay = sumBy(all, (w) => w.day, (a, w) => { a[w.reason] = (a[w.reason] ?? 0) + w.value; });
    const chartRows = days.map((d) => ({ day: d.day, EXPIRED: byDay[d.day]?.EXPIRED ?? 0, DAMAGED: byDay[d.day]?.DAMAGED ?? 0 }));
    const bySku = sumBy(all, (w) => w.skuId, (a, w) => { a.qty = (a.qty ?? 0) + w.qty; a.value = (a.value ?? 0) + w.value; a[w.reason] = (a[w.reason] ?? 0) + w.qty; });
    rows = Object.entries(bySku).map(([sku, a]) => ({ sku, name: views[sku]?.name, expired_units: a.EXPIRED ?? 0, damaged_units: a.DAMAGED ?? 0, units: a.qty, value: a.value })).sort((a, b) => (b.value as number) - (a.value as number));
    const val = rows.reduce((s, r) => s + (r.value as number), 0);
    const sales = days.reduce((s, d) => s + d.gmv, 0);
    kpis = <><Kpi label="Wastage value" value={inr(val)} tone="warn" /><Kpi label="Units written off" value={rows.reduce((s, r) => s + (r.units as number), 0)} /><Kpi label="Wastage % of sales" value={((val / Math.max(1, sales)) * 100).toFixed(2)} unit="%" foot="Fresh-produce benchmark: under 2%" /><Kpi label="Worst SKU" value={<span style={{ fontSize: 18 }}>{(rows[0]?.name as string) ?? '–'}</span>} /></>;
    chart = (
      <BarChart data={chartRows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <Gradients />
        <CartesianGrid {...GRID} />
        <XAxis dataKey="day" tickFormatter={shortDay} {...AXIS} />
        <YAxis tickFormatter={(v) => inrShort(v)} {...AXIS} width={56} />
        <Tooltip cursor={{ fill: 'rgba(15,107,67,0.05)', radius: 8 }} content={<ChartTip fmt={(v) => inr(v)} />} labelFormatter={(l) => shortDay(String(l))} />
        <Bar dataKey="EXPIRED" name="Expired" stackId="w" fill="url(#g-green)" stroke="#fff" strokeWidth={2} maxBarSize={36} />
        <Bar dataKey="DAMAGED" name="Damaged" stackId="w" fill="url(#g-orange)" stroke="#fff" strokeWidth={2} radius={[6, 6, 0, 0]} maxBarSize={36} />
      </BarChart>
    );
    columns = [
      { title: 'Product', dataIndex: 'sku', render: (v) => <div className="prod-cell"><Thumb src={views[v]?.image} size="sm" /><span className="nm">{views[v]?.name} <span className="muted small">{views[v]?.unit}</span></span></div> },
      { title: 'Expired', dataIndex: 'expired_units', align: 'right' },
      { title: 'Damaged', dataIndex: 'damaged_units', align: 'right' },
      { title: 'Value', dataIndex: 'value', align: 'right', render: (v) => <b className="num">{inr(v)}</b> },
    ];
  }

  if (key === 'cancels') {
    const agg = sumBy([...history.cancels.filter((c) => inR(c.day)), ...(withToday ? today.cancels : [])], (c) => c.reason, (a, c) => { a.count = (a.count ?? 0) + c.count; });
    const total = Object.values(agg).reduce((s, a) => s + a.count, 0);
    rows = Object.entries(agg).map(([reason, a]) => ({ reason, count: a.count, share: Math.round((a.count / Math.max(1, total)) * 1000) / 10 })).sort((a, b) => (b.count as number) - (a.count as number));
    const ord = days.reduce((s, d) => s + d.orders, 0);
    kpis = <><Kpi label="Cancelled" value={total} /><Kpi label="Cancellation rate" value={((total / Math.max(1, ord)) * 100).toFixed(1)} unit="%" tone={total / Math.max(1, ord) > 0.04 ? 'warn' : undefined} /><Kpi label="Top reason" value={<span style={{ fontSize: 18 }}>{(rows[0]?.reason as string) ?? '–'}</span>} /><Kpi label="Payment failures" value={(agg['Payment failed']?.count ?? 0)} /></>;
    chart = (
      <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
        <Gradients />
        <CartesianGrid {...GRID} horizontal={false} vertical />
        <XAxis type="number" {...AXIS} allowDecimals={false} />
        <YAxis type="category" dataKey="reason" width={200} {...AXIS} />
        <Tooltip cursor={{ fill: 'rgba(15,107,67,0.05)', radius: 8 }} content={<ChartTip />} />
        <Bar dataKey="count" name="Cancelled orders" fill="url(#g-green)" radius={[0, 6, 6, 0]} maxBarSize={20} />
      </BarChart>
    );
    columns = [
      { title: 'Reason', dataIndex: 'reason', render: (v) => <b>{v}</b> },
      { title: 'Orders', dataIndex: 'count', align: 'right' },
      { title: 'Share', dataIndex: 'share', align: 'right', render: (v) => `${v}%` },
    ];
  }

  if (key === 'refunds') {
    const all = [...history.refunds.filter((r) => inR(r.day)), ...(withToday ? today.rfd : [])];
    const byDay = sumBy(all, (r) => r.day, (a, r) => { a.amount = (a.amount ?? 0) + r.amount; a.n = (a.n ?? 0) + 1; });
    const chartRows = days.map((d) => ({ day: d.day, amount: byDay[d.day]?.amount ?? 0 }));
    rows = all.map((r) => ({ day: r.day, order: r.orderId, amount: r.amount, reason: r.reason, method: r.method, status: r.status })).sort((a, b) => String(b.day).localeCompare(String(a.day)));
    const total = all.reduce((s, r) => s + r.amount, 0);
    const byReason = sumBy(all, (r) => r.reason, (a, r) => { a.amt = (a.amt ?? 0) + r.amount; });
    const topReason = Object.entries(byReason).sort((a, b) => b[1].amt - a[1].amt)[0];
    kpis = <><Kpi label="Refunded" value={inr(total)} /><Kpi label="Refunds" value={all.length} /><Kpi label="% of GMV" value={((total / Math.max(1, days.reduce((s, d) => s + d.gmv, 0))) * 100).toFixed(2)} unit="%" /><Kpi label="Top reason" value={<span style={{ fontSize: 16 }}>{topReason?.[0] ?? '–'}</span>} /></>;
    chart = (
      <BarChart data={chartRows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <Gradients />
        <CartesianGrid {...GRID} />
        <XAxis dataKey="day" tickFormatter={shortDay} {...AXIS} />
        <YAxis tickFormatter={(v) => inrShort(v)} {...AXIS} width={56} />
        <Tooltip cursor={{ fill: 'rgba(15,107,67,0.05)', radius: 8 }} content={<ChartTip fmt={(v) => inr(v)} />} labelFormatter={(l) => shortDay(String(l))} />
        <Bar dataKey="amount" name="Refunded" fill="url(#g-green)" radius={[6, 6, 0, 0]} maxBarSize={36} />
      </BarChart>
    );
    columns = [
      { title: 'Day', dataIndex: 'day', render: (v) => shortDay(v) },
      { title: 'Order', dataIndex: 'order', render: (v) => <b>{v}</b> },
      { title: 'Amount', dataIndex: 'amount', align: 'right', render: (v) => <span className="num b">{inr(v)}</span> },
      { title: 'Reason', dataIndex: 'reason' },
      { title: 'Method', dataIndex: 'method' },
      { title: 'Status', dataIndex: 'status', render: (v) => <span className="small">{String(v).replace('_', ' ').toLowerCase()}</span> },
    ];
  }

  const exportCsv = () => {
    downloadCsv(`bagicha-${key}-${from}-to-${to}`, rows as Record<string, string | number>[]);
    message.success(`Exported ${rows.length} rows to CSV`);
  };

  return (
    <div>
      <PageHeader
        title="Reports"
        actions={
          <>
            <DatePicker.RangePicker
              value={range}
              allowClear={false}
              onChange={(v) => v && v[0] && v[1] && setRange([v[0], v[1]])}
              disabledDate={(d) => d.isAfter(dayjs(now), 'day') || d.isBefore(dayjs(now).subtract(30, 'day'), 'day')}
              presets={[
                { label: 'Today', value: [dayjs(now), dayjs(now)] },
                { label: 'Yesterday', value: [dayjs(now).subtract(1, 'day'), dayjs(now).subtract(1, 'day')] },
                { label: 'Last 7 days', value: [dayjs(now).subtract(6, 'day'), dayjs(now)] },
                { label: 'Last 30 days', value: [dayjs(now).subtract(29, 'day'), dayjs(now)] },
              ]}
            />
            <Button type="primary" icon={<DownloadOutlined />} onClick={exportCsv}>Export CSV</Button>
          </>
        }
      />
      <div style={{ display: 'grid', gridTemplateColumns: '240px minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        <div className="panel" style={{ padding: 8 }}>
          <div className="report-nav">
            {REPORTS.map((r) => (
              <button key={r.key} className={key === r.key ? 'on' : ''} onClick={() => setKey(r.key)}>{r.icon}{r.title}</button>
            ))}
          </div>
        </div>
        <div className="col gap16">
          <div className="grid4">{kpis}</div>
          <Panel title={meta.title} sub={`${meta.sub} · ${range[0].format('D MMM')} – ${range[1].format('D MMM YYYY')}`} extra={key === 'waste' ? <Legend items={[{ label: 'Expired', color: SERIES[0] }, { label: 'Damaged', color: SERIES[1] }]} /> : undefined}>
            <div style={{ height: key === 'items' ? 340 : 280 }}>
              {key === 'delivery' ? chart : <ResponsiveContainer>{chart as React.ReactElement}</ResponsiveContainer>}
            </div>
          </Panel>
          <div className="panel tight">
            <div className="panel-h" style={{ paddingBottom: 12 }}><h3>Data</h3><span className="muted small">{rows.length} rows</span></div>
            <Table size="small" rowKey={(r) => JSON.stringify(r)} dataSource={rows} columns={columns} pagination={{ pageSize: 12, size: 'small', showSizeChanger: false }} />
          </div>
        </div>
      </div>
    </div>
  );
}

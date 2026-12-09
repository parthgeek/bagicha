'use client';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { App, Button, DatePicker, Dropdown, Input, Segmented, Select, Table } from 'antd';
import { AppstoreOutlined, UnorderedListOutlined, SearchOutlined, UserAddOutlined, DownloadOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { useStore } from '@/lib/store';
import { useUi } from '@/lib/ui-store';
import { can } from '@/lib/rbac';
import { clock, dateTime, inr, PAY_STATUS_LABEL, STATE_LABEL, time } from '@/lib/format';
import { downloadCsv } from '@/lib/csv';
import { urgency } from '@/lib/selectors';
import type { Order, OrderState, PayMethod } from '@/lib/types';
import { Badge, PageHeader, PayBadge, StateBadge, Thumbs, Timer, useNow, useRole, useSkuViews } from '@/components/ui';

const LANES: { key: string; title: string; states: OrderState[]; sla: string; color: string }[] = [
  { key: 'new', title: 'New', states: ['CREATED', 'PAYMENT_PENDING', 'CONFIRMED'], sla: 'assign < 1 min', color: '#7FB0F0' },
  { key: 'picking', title: 'Picking', states: ['PICKING'], sla: 'pack < 2 min', color: '#F7C55E' },
  { key: 'packed', title: 'Packed', states: ['PACKED'], sla: 'rider < 90 s', color: '#B79CF0' },
  { key: 'ofd', title: 'On the road', states: ['OUT_FOR_DELIVERY'], sla: 'trip 6–8 min', color: '#6FD3E0' },
  { key: 'done', title: 'Delivered', states: ['DELIVERED'], sla: 'last 15', color: '#9BD86B' },
];

export default function Orders() {
  const params = useSearchParams();
  const openOrder = useUi((s) => s.openOrder);
  const [view, setView] = useState<'board' | 'table'>('board');
  const [q, setQ] = useState('');

  useEffect(() => {
    const o = params.get('o');
    if (o) openOrder(o);
  }, [params, openOrder]);

  return (
    <div>
      <PageHeader
        title="Orders"
        actions={
          <>
            <Input allowClear prefix={<SearchOutlined className="muted" />} placeholder="Order ID, customer, phone, area" style={{ width: 280 }} value={q} onChange={(e) => setQ(e.target.value)} />
            <Segmented
              value={view}
              onChange={(v) => setView(v as 'board' | 'table')}
              options={[{ value: 'board', label: 'Board', icon: <AppstoreOutlined /> }, { value: 'table', label: 'Table', icon: <UnorderedListOutlined /> }]}
            />
          </>
        }
      />
      {view === 'board' ? <Board q={q} /> : <OrderTable q={q} />}
    </div>
  );
}

function useSearch(q: string) {
  const customers = useStore((s) => s.customers);
  return useMemo(() => {
    const cm = Object.fromEntries(customers.map((c) => [c.id, c]));
    const needle = q.trim().toLowerCase();
    return (o: Order) => {
      if (!needle) return true;
      const c = cm[o.customerId];
      return o.id.toLowerCase().includes(needle) || c?.name.toLowerCase().includes(needle) || c?.phone.replace(/\s/g, '').includes(needle.replace(/\s/g, '')) || o.address.area.toLowerCase().includes(needle);
    };
  }, [customers, q]);
}

function Board({ q }: { q: string }) {
  const orders = useStore((s) => s.orders);
  const now = useNow();
  const match = useSearch(q);
  const lanes = useMemo(
    () =>
      LANES.map((l) => {
        let list = orders.filter((o) => l.states.includes(o.state) && match(o));
        if (l.key === 'done') list = list.sort((a, b) => (b.stamps.DELIVERED ?? 0) - (a.stamps.DELIVERED ?? 0)).slice(0, 15);
        else if (l.key === 'new') list = list.sort((a, b) => a.createdAt - b.createdAt);
        else list = list.sort((a, b) => (a.promiseAt ?? 0) - (b.promiseAt ?? 0));
        return { ...l, list };
      }),
    [orders, match],
  );
  return (
    <div className="board">
      {lanes.map((l) => (
        <div key={l.key} className="lane">
          <div className="lane-h">
            <span className="lane-dot" style={{ background: l.color }} />
            {l.title}
            <span className="cnt">{l.key === 'done' ? orders.filter((o) => o.state === 'DELIVERED').length : l.list.length}</span>
            <span className="sla">{l.sla}</span>
          </div>
          <div className="lane-body">
            {l.list.map((o) => <OrderCard key={o.id} o={o} now={now} />)}
            {!l.list.length && <div className="empty" style={{ padding: '28px 12px' }}>Nothing here right now</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

function OrderCard({ o, now }: { o: Order; now: number }) {
  const views = useSkuViews();
  const openOrder = useUi((s) => s.openOrder);
  const pickers = useStore((s) => s.pickers);
  const riders = useStore((s) => s.riders);
  const orders = useStore((s) => s.orders);
  const assignPicker = useStore((s) => s.assignPicker);
  const role = useRole();
  const { message } = App.useApp();
  const u = urgency(o, now);
  const rider = riders.find((r) => r.id === o.riderId);
  const picker = pickers.find((p) => p.id === o.pickerId);
  const busy = new Set(orders.filter((x) => x.state === 'PICKING').map((x) => x.pickerId));
  const live = o.items.filter((i) => i.status !== 'OOS');

  return (
    <div className={`ocard ${u === 'risk' ? 'risk' : u === 'late' ? 'late' : ''} ${now - o.createdAt < 6000 ? 'fresh' : ''}`} onClick={() => openOrder(o.id)}>
      <div className="row-sb">
        <span className="id">{o.id}</span>
        <Timer order={o} now={now} compact />
      </div>
      <div className="row-sb mt8">
        <Thumbs images={live.map((i) => views[i.skuId]?.image)} max={4} />
        <div style={{ textAlign: 'right' }}>
          <div className="b num">{inr(o.bill.total)}</div>
          <div className="muted xs">{live.reduce((s, i) => s + i.qty, 0)} items</div>
        </div>
      </div>
      <div className="meta">
        <PayBadge method={o.payment.method} />
        <span>{o.address.area}</span>
        <span className="sepdot" />
        <span>{o.routeKm} km</span>
        {o.state === 'PAYMENT_PENDING' && <Badge tone="gray">Awaiting payment</Badge>}
      </div>
      <div className="foot" onClick={(e) => e.stopPropagation()}>
        {o.state === 'CONFIRMED' &&
          (can(role, 'assignPicker') ? (
            <Dropdown
              trigger={['click']}
              menu={{
                items: pickers.filter((p) => p.status === 'active').map((p) => ({ key: p.id, label: <span>{p.name} <span className="muted xs">· {busy.has(p.id) ? 'busy' : 'free'}</span></span> })),
                onClick: ({ key }) => {
                  assignPicker(o.id, key);
                  message.success(`${o.id} → ${pickers.find((p) => p.id === key)?.name}`);
                },
              }}
            >
              <Button size="small" type="primary" icon={<UserAddOutlined />}>Assign picker</Button>
            </Dropdown>
          ) : (
            <span className="muted">Waiting for a picker · {clock(now - (o.stamps.CONFIRMED ?? now))}</span>
          ))}
        {o.state === 'PICKING' && (
          <span className="muted grow">
            {picker?.name} · {live.filter((i) => i.picked >= i.qty).length}/{live.length} picked · {clock(now - (o.stamps.PICKING ?? now))}
          </span>
        )}
        {o.state === 'PACKED' &&
          (o.offer ? (
            <span style={{ color: 'var(--amber-ink)' }} className="sb">Offered to {rider?.name.split(' ')[0]} · {Math.max(0, 30 - Math.floor((now - o.offer.at) / 1000))}s</span>
          ) : (
            <span style={{ color: 'var(--tomato-ink)' }} className="sb">No free rider · waiting {clock(now - (o.stamps.PACKED ?? now))}</span>
          ))}
        {o.state === 'OUT_FOR_DELIVERY' && (
          <span className="muted">
            {rider?.name} · {o.arrivedAt ? <b style={{ color: 'var(--g700)' }}>at the door, OTP pending</b> : rider?.route ? `arrives ${time(rider.route.end)}` : ''}
          </span>
        )}
        {o.state === 'DELIVERED' && <span className="muted">{rider?.name.split(' ')[0]} · delivered {time(o.stamps.DELIVERED!)}</span>}
        {o.state === 'PAYMENT_PENDING' && <span className="muted">{o.payment.method} collect request sent</span>}
      </div>
    </div>
  );
}

function OrderTable({ q }: { q: string }) {
  const orders = useStore((s) => s.orders);
  const customers = useStore((s) => s.customers);
  const riders = useStore((s) => s.riders);
  const pickers = useStore((s) => s.pickers);
  const openOrder = useUi((s) => s.openOrder);
  const now = useNow();
  const match = useSearch(q);
  const [states, setStates] = useState<OrderState[]>([]);
  const [pay, setPay] = useState<PayMethod | undefined>();
  const [riderId, setRiderId] = useState<string | undefined>();
  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(null);
  const cm = useMemo(() => Object.fromEntries(customers.map((c) => [c.id, c])), [customers]);

  const rows = useMemo(
    () =>
      orders
        .filter((o) => match(o) && (!states.length || states.includes(o.state)) && (!pay || o.payment.method === pay) && (!riderId || o.riderId === riderId) && (!range || (o.createdAt >= range[0].startOf('day').valueOf() && o.createdAt <= range[1].endOf('day').valueOf())))
        .sort((a, b) => b.createdAt - a.createdAt),
    [orders, match, states, pay, riderId, range],
  );

  const exportCsv = () =>
    downloadCsv(`bagicha-orders-${dayjs(now).format('YYYY-MM-DD')}`, rows.map((o) => ({
      order_id: o.id, placed_at: dateTime(o.createdAt), customer: cm[o.customerId]?.name, area: o.address.area, items: o.items.length,
      item_total: o.bill.itemTotal, delivery_fee: o.bill.delivery, handling: o.bill.handling, coupon: o.bill.coupon, tip: o.bill.tip, total: o.bill.total,
      payment: o.payment.method, payment_status: o.payment.status, state: o.state, picker: pickers.find((p) => p.id === o.pickerId)?.name, rider: riders.find((r) => r.id === o.riderId)?.name,
      delivery_min: o.stamps.DELIVERED && o.stamps.CONFIRMED ? ((o.stamps.DELIVERED - o.stamps.CONFIRMED) / 60000).toFixed(1) : '',
    })));

  return (
    <div className="panel tight">
      <div className="row wrap" style={{ padding: 14, gap: 10, borderBottom: '1px solid var(--line2)' }}>
        <Select mode="multiple" allowClear placeholder="State" style={{ minWidth: 220 }} value={states} onChange={setStates} options={(Object.keys(STATE_LABEL) as OrderState[]).map((s) => ({ value: s, label: STATE_LABEL[s] }))} maxTagCount="responsive" />
        <Select allowClear placeholder="Payment" style={{ width: 150 }} value={pay} onChange={setPay} options={['UPI', 'CARD', 'WALLET', 'COD'].map((m) => ({ value: m, label: m === 'COD' ? 'Cash on delivery' : m === 'CARD' ? 'Card' : m === 'WALLET' ? 'Wallet' : 'UPI' }))} />
        <DatePicker.RangePicker value={range} onChange={(v) => setRange(v as [Dayjs, Dayjs] | null)} presets={[{ label: 'Today', value: [dayjs(now), dayjs(now)] }, { label: 'Last 7 days', value: [dayjs(now).subtract(6, 'day'), dayjs(now)] }]} />
        <Select allowClear showSearch={{ optionFilterProp: 'label' }} placeholder="Rider" style={{ width: 190 }} value={riderId} onChange={setRiderId} options={riders.map((r) => ({ value: r.id, label: r.name }))} />
        <div className="grow" />
        <span className="muted small">{rows.length} orders</span>
        <Button icon={<DownloadOutlined />} onClick={exportCsv}>Export CSV</Button>
      </div>
      <Table
        rowKey="id"
        size="middle"
        dataSource={rows}
        pagination={{ pageSize: 15, showSizeChanger: false }}
        onRow={(o) => ({ className: 'clickable', onClick: () => openOrder(o.id) })}
        columns={[
          { title: 'Order', dataIndex: 'id', render: (v) => <b>{v}</b>, width: 100 },
          { title: 'Placed', dataIndex: 'createdAt', render: (v) => <span className="num">{time(v)}</span>, sorter: (a, b) => a.createdAt - b.createdAt, width: 100 },
          { title: 'Customer', key: 'c', render: (_, o) => <div><div className="sb">{cm[o.customerId]?.name}</div><div className="muted xs">{o.address.area}</div></div> },
          { title: 'Items', key: 'i', render: (_, o) => o.items.filter((i) => i.status !== 'OOS').length, align: 'right', width: 70 },
          { title: 'Amount', key: 'a', render: (_, o) => <span className="num b">{inr(o.bill.total)}</span>, align: 'right', sorter: (a, b) => a.bill.total - b.bill.total, width: 100 },
          { title: 'Payment', key: 'p', render: (_, o) => <div className="row" style={{ gap: 6 }}><PayBadge method={o.payment.method} /><span className="muted xs">{PAY_STATUS_LABEL[o.payment.status]}</span></div> },
          { title: 'State', dataIndex: 'state', render: (v) => <StateBadge state={v} /> },
          { title: 'Picker', key: 'pk', render: (_, o) => pickers.find((p) => p.id === o.pickerId)?.name.split(' ')[0] ?? <span className="muted">–</span> },
          { title: 'Rider', key: 'rd', render: (_, o) => riders.find((r) => r.id === o.riderId)?.name ?? <span className="muted">–</span> },
          { title: 'Timer', key: 't', render: (_, o) => <Timer order={o} now={now} compact />, width: 110 },
        ]}
      />
    </div>
  );
}

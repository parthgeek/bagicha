'use client';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { App, Button, DatePicker, Input, InputNumber, Modal, Popconfirm, Segmented, Select, Table, Tabs } from 'antd';
import { CheckOutlined, CloseOutlined, DownloadOutlined, SearchOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { useStore } from '@/lib/store';
import { useUi } from '@/lib/ui-store';
import { can } from '@/lib/rbac';
import { dayKey, businessDayStart } from '@/lib/biz';
import { dateTime, inr, PAY_LABEL, PAY_STATUS_LABEL, time } from '@/lib/format';
import { downloadCsv } from '@/lib/csv';
import type { PayStatus, Refund } from '@/lib/types';
import { Avatar, Badge, Kpi, PageHeader, PayBadge, useNow, useRole } from '@/components/ui';
import { RefundBadge } from '@/components/OrderDrawer';

const PAY_TONE: Record<PayStatus, 'green' | 'red' | 'amber' | 'purple' | 'gray' | 'blue'> = {
  captured: 'green', failed: 'red', pending: 'amber', refunded: 'purple', partially_refunded: 'purple', cod_due: 'amber', cod_collected: 'green',
};

export default function Payments() {
  const params = useSearchParams();
  const role = useRole();
  const refunds = useStore((s) => s.refunds);
  const pending = refunds.filter((r) => r.status === 'PENDING_APPROVAL').length;
  const tabs = [
    role !== 'ops' && { key: 'payments', label: 'Payments', children: <PaymentsTab initialQ={params.get('q') ?? ''} /> },
    { key: 'refunds', label: <span>Refunds {pending > 0 && <Badge tone="amber">{pending}</Badge>}</span>, children: <RefundsTab /> },
    role !== 'ops' && { key: 'cod', label: 'COD reconciliation', children: <CodTab /> },
  ].filter(Boolean) as { key: string; label: React.ReactNode; children: React.ReactNode }[];
  const initial = params.get('tab') ?? (role === 'ops' ? 'refunds' : 'payments');
  return (
    <div>
      <PageHeader title="Payments & refunds" sub="Gateway payments, refunds and cash collected by riders." />
      <div className="panel tight">
        <Tabs defaultActiveKey={tabs.some((t) => t.key === initial) ? initial : tabs[0].key} tabBarStyle={{ padding: '0 18px', marginBottom: 0 }} items={tabs} />
      </div>
    </div>
  );
}

function PaymentsTab({ initialQ }: { initialQ: string }) {
  const orders = useStore((s) => s.orders);
  const customers = useStore((s) => s.customers);
  const openOrder = useUi((s) => s.openOrder);
  const now = useNow();
  const [q, setQ] = useState(initialQ);
  const [status, setStatus] = useState<string>('all');
  const [method, setMethod] = useState<string>();
  const cm = useMemo(() => Object.fromEntries(customers.map((c) => [c.id, c.name])), [customers]);
  const start = businessDayStart(now);
  const today = orders.filter((o) => o.createdAt >= start);
  const sum = (f: (o: (typeof orders)[number]) => boolean) => today.filter(f).reduce((s, o) => s + o.bill.total, 0);
  const rows = useMemo(
    () =>
      orders
        .filter((o) => o.state !== 'CREATED')
        .filter((o) => !q || `${o.id} ${o.payment.gatewayId} ${cm[o.customerId]}`.toLowerCase().includes(q.toLowerCase()))
        .filter((o) => status === 'all' || (status === 'refunded' ? o.payment.status.includes('refund') : status === 'cod' ? o.payment.method === 'COD' : o.payment.status === status))
        .filter((o) => !method || o.payment.method === method)
        .sort((a, b) => b.createdAt - a.createdAt),
    [orders, q, status, method, cm],
  );
  const failed = today.filter((o) => o.payment.status === 'failed').length;
  const online = today.filter((o) => o.payment.method !== 'COD').length;
  return (
    <div>
      <div className="grid4" style={{ padding: '16px 18px 0' }}>
        <Kpi label="Captured today" value={inr(sum((o) => ['captured', 'partially_refunded'].includes(o.payment.status)))} foot="UPI, card and wallet" />
        <Kpi label="COD today" value={inr(sum((o) => o.payment.method === 'COD' && o.state !== 'CANCELLED'))} foot={`${inr(sum((o) => o.payment.status === 'cod_due' && o.state !== 'CANCELLED'))} on orders not yet delivered`} />
        <Kpi label="Payment success rate" value={`${(((online - failed) / Math.max(1, online)) * 100).toFixed(1)}%`} tone={failed / Math.max(1, online) > 0.05 ? 'warn' : undefined} foot={`${failed} failed of ${online} online`} />
        <Kpi label="Pending at gateway" value={today.filter((o) => o.payment.status === 'pending').length} foot="Collect requests in flight" />
      </div>
      <div className="row wrap" style={{ padding: 14, gap: 10 }}>
        <Input allowClear prefix={<SearchOutlined className="muted" />} placeholder="Order, gateway ref or customer" style={{ width: 280 }} value={q} onChange={(e) => setQ(e.target.value)} />
        <Segmented value={status} onChange={(v) => setStatus(String(v))} options={[{ label: 'All', value: 'all' }, { label: 'Captured', value: 'captured' }, { label: 'Pending', value: 'pending' }, { label: 'Failed', value: 'failed' }, { label: 'Refunded', value: 'refunded' }, { label: 'COD', value: 'cod' }]} />
        <Select allowClear placeholder="Method" style={{ width: 150 }} value={method} onChange={setMethod} options={(['UPI', 'CARD', 'WALLET', 'COD'] as const).map((m) => ({ value: m, label: PAY_LABEL[m] }))} />
        <div className="grow" />
        <Button icon={<DownloadOutlined />} onClick={() => downloadCsv(`bagicha-payments-${dayjs(now).format('YYYY-MM-DD')}`, rows.map((o) => ({ at: dateTime(o.createdAt), order: o.id, customer: cm[o.customerId], method: o.payment.method, gateway_ref: o.payment.gatewayId, amount: o.bill.total, status: o.payment.status, failure: o.payment.failReason })))}>Export CSV</Button>
      </div>
      <Table
        rowKey="id"
        size="middle"
        dataSource={rows}
        pagination={{ pageSize: 15, showSizeChanger: false }}
        onRow={(o) => ({ className: 'clickable', onClick: () => openOrder(o.id) })}
        columns={[
          { title: 'Time', dataIndex: 'createdAt', render: (v) => <span className="num">{time(v)}</span>, width: 100 },
          { title: 'Order', dataIndex: 'id', render: (v) => <b>{v}</b> },
          { title: 'Customer', key: 'c', render: (_, o) => cm[o.customerId] },
          { title: 'Method', key: 'm', render: (_, o) => <PayBadge method={o.payment.method} /> },
          { title: 'Gateway ref', key: 'g', render: (_, o) => <span className="mono muted">{o.payment.gatewayId}</span> },
          { title: 'Amount', key: 'a', align: 'right', render: (_, o) => <b className="num">{inr(o.bill.total)}</b> },
          { title: 'Status', key: 's', render: (_, o) => <div><Badge tone={PAY_TONE[o.payment.status]} dot>{PAY_STATUS_LABEL[o.payment.status]}</Badge>{o.payment.failReason && <div className="xs" style={{ color: 'var(--tomato-ink)', marginTop: 2 }}>{o.payment.failReason}</div>}</div> },
        ]}
      />
    </div>
  );
}

function RefundsTab() {
  const refunds = useStore((s) => s.refunds);
  const customers = useStore((s) => s.customers);
  const decide = useStore((s) => s.decideRefund);
  const openOrder = useUi((s) => s.openOrder);
  const role = useRole();
  const now = useNow();
  const { message } = App.useApp();
  const [f, setF] = useState<string>('all');
  const cm = useMemo(() => Object.fromEntries(customers.map((c) => [c.id, c.name])), [customers]);
  const rows = refunds.filter((r) => f === 'all' || r.status === f).sort((a, b) => (a.status === 'PENDING_APPROVAL' ? 0 : 1) - (b.status === 'PENDING_APPROVAL' ? 0 : 1) || b.createdAt - a.createdAt);
  const start = businessDayStart(now);
  const today = refunds.filter((r) => r.createdAt >= start && r.status !== 'REJECTED');
  return (
    <div>
      <div className="grid4" style={{ padding: '16px 18px 0' }}>
        <Kpi label="Needs approval" value={refunds.filter((r) => r.status === 'PENDING_APPROVAL').length} tone={refunds.some((r) => r.status === 'PENDING_APPROVAL') ? 'warn' : undefined} foot={inr(refunds.filter((r) => r.status === 'PENDING_APPROVAL').reduce((s, r) => s + r.amount, 0))} />
        <Kpi label="Refunded today" value={inr(today.reduce((s, r) => s + r.amount, 0))} foot={`${today.length} refunds`} />
        <Kpi label="Automatic" value={today.filter((r) => r.source === 'auto').length} foot="Out of stock and cancellations" />
        <Kpi label="Processing" value={refunds.filter((r) => r.status === 'PROCESSING').length} foot="At the gateway" />
      </div>
      <div className="row wrap" style={{ padding: 14, gap: 10 }}>
        <Segmented value={f} onChange={(v) => setF(String(v))} options={[{ label: 'All', value: 'all' }, { label: 'Needs approval', value: 'PENDING_APPROVAL' }, { label: 'Processing', value: 'PROCESSING' }, { label: 'Processed', value: 'PROCESSED' }, { label: 'Rejected', value: 'REJECTED' }]} />
        <div className="grow" />
        <Button icon={<DownloadOutlined />} onClick={() => downloadCsv(`bagicha-refunds-${dayjs(now).format('YYYY-MM-DD')}`, rows.map((r) => ({ refund_id: r.id, created: dateTime(r.createdAt), order: r.orderId, customer: cm[r.customerId], amount: r.amount, type: r.type, reason: r.reason, source: r.source, method: r.method, status: r.status, requested_by: r.createdBy, decided_by: r.decidedBy, gateway_ref: r.gatewayRef })))}>Export CSV</Button>
      </div>
      <Table
        rowKey="id"
        size="middle"
        dataSource={rows}
        pagination={{ pageSize: 15, showSizeChanger: false }}
        columns={[
          { title: 'Refund', dataIndex: 'id', render: (v, r) => <div><span className="mono">{v}</span><div className="xs muted">{dateTime(r.createdAt)}</div></div> },
          { title: 'Order', dataIndex: 'orderId', render: (v) => <a className="b" onClick={() => openOrder(v)}>{v}</a> },
          { title: 'Customer', key: 'c', render: (_, r) => cm[r.customerId] },
          { title: 'Amount', dataIndex: 'amount', align: 'right', render: (v) => <b className="num">{inr(v)}</b> },
          { title: 'Reason', key: 'r', render: (_, r) => <div><div>{r.reason}</div><div className="xs muted">{r.type === 'full' ? 'Full order' : r.type === 'difference' ? 'Price difference' : 'Item refund'} · {r.method}</div></div> },
          { title: 'Raised by', key: 'by', render: (_, r) => <div>{r.source === 'auto' ? <Badge tone="blue">Auto</Badge> : <Badge tone="gray">Manual</Badge>}<div className="xs muted mt4">{r.createdBy}</div></div> },
          { title: 'Status', key: 's', render: (_, r) => <div><RefundBadge status={r.status} />{r.decidedBy && r.source === 'manual' && <div className="xs muted mt4">by {r.decidedBy}</div>}</div> },
          {
            title: '',
            key: 'a',
            render: (_, r: Refund) =>
              r.status === 'PENDING_APPROVAL' && can(role, 'approveRefund') ? (
                <div className="row" style={{ gap: 6 }}>
                  <Button size="small" type="primary" icon={<CheckOutlined />} onClick={() => { decide(r.id, true); message.success(`${r.id} approved · ${inr(r.amount)} sent to ${r.method.toLowerCase()}`); }}>Approve</Button>
                  <Popconfirm title="Reject this refund?" onConfirm={() => { decide(r.id, false); message.warning(`${r.id} rejected`); }}>
                    <Button size="small" danger icon={<CloseOutlined />}>Reject</Button>
                  </Popconfirm>
                </div>
              ) : r.status === 'PENDING_APPROVAL' ? <span className="muted xs">Waiting for finance</span> : null,
          },
        ]}
      />
    </div>
  );
}

interface CodRow { riderId: string; name: string; tint: string; trips: number; collected: number; deposited: number; onShift: boolean }

function CodTab() {
  const riders = useStore((s) => s.riders);
  const deposits = useStore((s) => s.codDeposits);
  const history = useStore((s) => s.history);
  const record = useStore((s) => s.recordDeposit);
  const role = useRole();
  const now = useNow();
  const { message } = App.useApp();
  const [day, setDay] = useState<Dayjs>(dayjs(now));
  const [dep, setDep] = useState<CodRow | null>(null);
  const [amt, setAmt] = useState<number | null>(0);
  const key = day.format('YYYY-MM-DD');
  const isToday = key === dayKey(now);

  const rows: CodRow[] = useMemo(() => {
    if (isToday) {
      const start = businessDayStart(now);
      return riders
        .map((r) => {
          const t = r.trips.filter((x) => x.start >= start);
          return { riderId: r.id, name: r.name, tint: r.avatarTint, trips: t.length, collected: t.reduce((s, x) => s + x.cod, 0), deposited: deposits.filter((d) => d.riderId === r.id && d.day === key).reduce((s, d) => s + d.amount, 0), onShift: r.status !== 'OFFLINE' };
        })
        .filter((r) => r.trips || r.deposited);
    }
    return history.riders.filter((h) => h.day === key).map((h) => {
      const r = riders.find((x) => x.id === h.riderId)!;
      return { riderId: h.riderId, name: r.name, tint: r.avatarTint, trips: h.trips, collected: h.codCollected, deposited: h.codDeposited + deposits.filter((d) => d.riderId === h.riderId && d.day === key).reduce((s, d) => s + d.amount, 0), onShift: false };
    });
  }, [isToday, riders, deposits, history, key, now]);

  const tot = rows.reduce((a, r) => ({ c: a.c + r.collected, d: a.d + r.deposited }), { c: 0, d: 0 });
  const short = rows.filter((r) => r.collected - r.deposited > 0 && !r.onShift);
  const csv = () => downloadCsv(`bagicha-cod-reconciliation-${key}`, rows.map((r) => ({ day: key, rider_id: r.riderId, rider: r.name, cod_trips: r.trips, cash_collected: r.collected, cash_deposited: r.deposited, difference: r.deposited - r.collected, status: r.deposited >= r.collected ? 'Settled' : r.onShift ? 'In hand (on shift)' : 'Short' })));

  return (
    <div>
      <div className="grid4" style={{ padding: '16px 18px 0' }}>
        <Kpi label="Cash collected" value={inr(tot.c)} foot={`${rows.length} riders · ${day.format('D MMM')}`} />
        <Kpi label="Deposited at store" value={inr(tot.d)} />
        <Kpi label="Difference" value={inr(tot.d - tot.c)} tone={tot.d - tot.c < 0 ? 'bad' : undefined} foot={isToday ? 'Includes cash still with riders on shift' : 'End of day'} />
        <Kpi label="Riders short" value={short.length} tone={short.length ? 'bad' : undefined} foot={short.length ? inr(short.reduce((s, r) => s + r.collected - r.deposited, 0)) + ' unaccounted' : 'All settled'} />
      </div>
      <div className="row wrap" style={{ padding: 14, gap: 10 }}>
        <DatePicker value={day} onChange={(d) => d && setDay(d)} allowClear={false} disabledDate={(d) => d.isAfter(dayjs(now), 'day') || d.isBefore(dayjs(now).subtract(30, 'day'), 'day')} />
        <span className="muted small">Cash a rider collects on COD orders must be deposited at the store counter before the shift ends.</span>
        <div className="grow" />
        <Button icon={<DownloadOutlined />} onClick={csv}>Export CSV</Button>
      </div>
      <Table
        rowKey="riderId"
        size="middle"
        dataSource={[...rows].sort((a, b) => Number(a.onShift) - Number(b.onShift) || (a.deposited - a.collected) - (b.deposited - b.collected))}
        pagination={false}
        columns={[
          { title: 'Rider', key: 'n', render: (_, r) => <div className="row"><Avatar name={r.name} size="sm" tint={r.tint} /><div><div className="sb">{r.name}</div><div className="xs muted">{r.riderId}{r.onShift ? ' · on shift' : ''}</div></div></div> },
          { title: 'Trips', dataIndex: 'trips', align: 'right' },
          { title: 'Cash collected', dataIndex: 'collected', align: 'right', render: (v) => <span className="num">{inr(v)}</span> },
          { title: 'Deposited', dataIndex: 'deposited', align: 'right', render: (v) => <span className="num">{inr(v)}</span> },
          {
            title: 'Difference',
            key: 'd',
            align: 'right',
            render: (_, r) => {
              const d = r.deposited - r.collected;
              if (d >= 0) return <span className="diff-pos num">{d === 0 ? 'Settled' : `+${inr(d)}`}</span>;
              return r.onShift ? <span className="num" style={{ color: 'var(--amber-ink)', fontWeight: 700 }}>{inr(-d)} in hand</span> : <span className="diff-neg num">−{inr(-d)} short</span>;
            },
          },
          {
            title: '',
            key: 'a',
            render: (_, r) =>
              can(role, 'cod') && r.collected - r.deposited > 0 && (
                <Button size="small" onClick={() => { setDep(r); setAmt(r.collected - r.deposited); }}>Record deposit</Button>
              ),
          },
        ]}
      />
      <Modal
        open={!!dep}
        title={`Cash deposit from ${dep?.name}`}
        okText="Record deposit"
        onCancel={() => setDep(null)}
        okButtonProps={{ disabled: !amt }}
        onOk={() => {
          record(dep!.riderId, amt!, key);
          message.success(`${inr(amt!)} deposit recorded for ${dep!.name}`);
          setDep(null);
        }}
      >
        <p className="muted">Count the cash at the counter. Outstanding: <b>{dep && inr(dep.collected - dep.deposited)}</b>.</p>
        <InputNumber prefix="₹" style={{ width: '100%' }} size="large" min={1} value={amt} onChange={setAmt} />
      </Modal>
    </div>
  );
}

'use client';
import { useMemo, useState } from 'react';
import { App, Button, Drawer, Segmented, Select, Switch, Table, Tooltip } from 'antd';
import { PhoneOutlined, StarFilled, ThunderboltOutlined } from '@ant-design/icons';
import { useStore } from '@/lib/store';
import { useUi } from '@/lib/ui-store';
import { clock, inr, time } from '@/lib/format';
import { businessDayStart } from '@/lib/biz';
import { riderQueue } from '@/lib/selectors';
import type { Rider, RiderStatus } from '@/lib/types';
import { Avatar, Badge, Kpi, PageHeader, Panel, PayBadge, Timer, useNow } from '@/components/ui';
import StoreMap from '@/components/StoreMap';

export const RIDER_STATUS: Record<RiderStatus, { label: string; tone: 'green' | 'amber' | 'teal' | 'gray' | 'blue' }> = {
  AT_STORE: { label: 'At store · free', tone: 'green' },
  ASSIGNED: { label: 'Awaiting accept', tone: 'amber' },
  ON_DELIVERY: { label: 'On delivery', tone: 'teal' },
  RETURNING: { label: 'Returning', tone: 'blue' },
  OFFLINE: { label: 'Offline', tone: 'gray' },
};

export default function Dispatch() {
  const now = useNow();
  const riders = useStore((s) => s.riders);
  const orders = useStore((s) => s.orders);
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  const assignRider = useStore((s) => s.assignRider);
  const openOrder = useUi((s) => s.openOrder);
  const { message } = App.useApp();
  const [filter, setFilter] = useState<'all' | RiderStatus>('all');
  const [sel, setSel] = useState<string>();
  const [detail, setDetail] = useState<string>();

  const queue = riderQueue(riders);
  const packed = orders.filter((o) => o.state === 'PACKED').sort((a, b) => (a.stamps.PACKED ?? 0) - (b.stamps.PACKED ?? 0));
  const ofd = orders.filter((o) => o.state === 'OUT_FOR_DELIVERY');
  const start = businessDayStart(now);
  const tripsToday = riders.flatMap((r) => r.trips.filter((t) => t.start >= start));
  const avgTrip = tripsToday.length ? tripsToday.reduce((s, t) => s + (t.end - t.start), 0) / tripsToday.length / 60000 : 0;
  const count = (st: RiderStatus) => riders.filter((r) => r.status === st).length;
  const list = useMemo(() => riders.filter((r) => filter === 'all' || r.status === filter).sort((a, b) => order(a) - order(b) || a.queuedAt - b.queuedAt), [riders, filter]);

  return (
    <div>
      <PageHeader
        title="Dispatch & riders"
        sub="Packed orders go to the rider at the front of the FIFO queue. A rider has 30 seconds to accept before the order moves to the next one."
        actions={
          <div className="chip" style={{ padding: '6px 12px' }}>
            <ThunderboltOutlined style={{ color: 'var(--g700)' }} />
            Auto-assign riders
            <Switch size="small" checked={settings.autoAssignRider} onChange={(v) => { updateSettings({ autoAssignRider: v }); message.info(v ? 'Auto-assign on' : 'Auto-assign off: assign riders manually'); }} />
          </div>
        }
      />
      <div className="grid4 mb16" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
        <Kpi label="Free at store" value={queue.length} tone={queue.length === 0 ? 'bad' : queue.length < 3 ? 'warn' : undefined} foot="FIFO queue" />
        <Kpi label="On delivery" value={count('ON_DELIVERY')} foot={`${ofd.filter((o) => o.arrivedAt).length} at the doorstep`} />
        <Kpi label="Returning" value={count('RETURNING')} foot="Back to store" />
        <Kpi label="Awaiting rider" value={packed.length} tone={packed.some((o) => !o.offer) ? 'bad' : undefined} foot={`${count('ASSIGNED')} offers pending`} />
        <Kpi label="Avg trip today" value={avgTrip.toFixed(1)} unit="min" tone={avgTrip > 8 ? 'warn' : undefined} foot="Target 6–8 min" />
      </div>

      <div className="dispatch-grid">
        <div className="col gap16">
          <Panel title="Packed · waiting for a rider" sub={packed.length ? 'Oldest first' : 'Nothing waiting'}>
            {packed.map((o) => {
              const r = riders.find((x) => x.id === o.offer?.riderId);
              const left = o.offer ? Math.max(0, settings.acceptTimeoutSec - (now - o.offer.at) / 1000) : 0;
              return (
                <div key={o.id} className="offer-card">
                  <div className="row-sb">
                    <a className="b" onClick={() => openOrder(o.id)}>{o.id}</a>
                    <span className="row" style={{ gap: 6 }}><PayBadge method={o.payment.method} /><Timer order={o} now={now} compact /></span>
                  </div>
                  <div className="small muted mt4">{o.address.area} · {o.routeKm} km · {o.bags ?? 1} bag{(o.bags ?? 1) > 1 ? 's' : ''} · packed {clock(now - (o.stamps.PACKED ?? now))} ago</div>
                  {o.offer && r ? (
                    <>
                      <div className="row-sb mt8 small">
                        <span>Offered to <b>{r.name}</b>{o.offer.tried.length ? ` · ${o.offer.tried.length} missed` : ''}</span>
                        <b className="num" style={{ color: 'var(--amber-ink)' }}>{Math.ceil(left)}s</b>
                      </div>
                      <div className="offer-bar"><div style={{ width: `${(left / settings.acceptTimeoutSec) * 100}%` }} /></div>
                    </>
                  ) : (
                    <div className="small mt8" style={{ color: 'var(--tomato-ink)' }}>{settings.autoAssignRider ? 'No free rider in the queue' : 'Auto-assign is off'}</div>
                  )}
                  <Select
                    size="small"
                    className="mt8"
                    style={{ width: '100%' }}
                    placeholder="Manager override: assign a rider"
                    value={undefined}
                    onChange={(rid: string) => { assignRider(o.id, rid); message.success(`${o.id} assigned to ${riders.find((x) => x.id === rid)?.name}`); }}
                    options={queue.map((x, i) => ({ value: x.id, label: `${i + 1}. ${x.name} · waiting ${clock(now - x.queuedAt)}` }))}
                    notFoundContent="No free riders"
                  />
                </div>
              );
            })}
          </Panel>

          <Panel title="FIFO queue" sub="Riders at the store, first in is offered first">
            {queue.slice(0, 8).map((r, i) => (
              <div key={r.id} className={`rider-row ${sel === r.id ? 'sel' : ''}`} onClick={() => { setSel(r.id); setDetail(r.id); }}>
                <span className="queue-pos">{i + 1}</span>
                <Avatar name={r.name} size="sm" tint={r.avatarTint} />
                <div className="grow"><div className="sb small">{r.name}</div><div className="xs muted">Waiting {clock(now - r.queuedAt)}{now - r.queuedAt > 15 * 60_000 ? ' · idle' : ''}</div></div>
                <span className="xs muted"><StarFilled style={{ color: 'var(--amber)' }} /> {r.rating}</span>
              </div>
            ))}
            {queue.length > 8 && <div className="muted small" style={{ padding: '4px 10px' }}>+{queue.length - 8} more in queue</div>}
            {!queue.length && <div className="empty" style={{ padding: 16 }}>Queue is empty. Riders join when they return.</div>}
          </Panel>
        </div>

        <div className="col gap16">
          <Panel title="Live map" sub="Baner store, delivery zone, riders and drops" extra={<span className="chip"><span className="legend-dot" style={{ background: 'var(--g500)', borderRadius: 99 }} />{ofd.length} on the road</span>}>
            <StoreMap now={now} polygon={settings.polygon} riders={riders} orders={orders} selectedRiderId={sel} onRiderClick={(id) => { setSel(id); setDetail(id); }} onOrderClick={openOrder} />
          </Panel>
          <Panel title="All riders" extra={<Segmented size="small" value={filter} onChange={(v) => setFilter(v as typeof filter)} options={[{ label: `All ${riders.length}`, value: 'all' }, { label: 'At store', value: 'AT_STORE' }, { label: 'On delivery', value: 'ON_DELIVERY' }, { label: 'Returning', value: 'RETURNING' }, { label: 'Offline', value: 'OFFLINE' }]} />}>
            <Table
              size="small"
              rowKey="id"
              dataSource={list}
              pagination={{ pageSize: 10, size: 'small' }}
              onRow={(r) => ({ className: 'clickable', onClick: () => { setSel(r.id); setDetail(r.id); } })}
              columns={[
                { title: 'Rider', key: 'n', render: (_, r) => <div className="row"><Avatar name={r.name} size="sm" tint={r.avatarTint} /><div><div className="sb">{r.name}</div><div className="xs muted">{r.vehicle}</div></div></div> },
                { title: 'Status', key: 's', render: (_, r) => <Badge tone={RIDER_STATUS[r.status].tone} dot>{RIDER_STATUS[r.status].label}</Badge> },
                { title: 'Current', key: 'c', render: (_, r) => r.orderId ? <a onClick={(e) => { e.stopPropagation(); openOrder(r.orderId!); }}>{r.orderId}</a> : <span className="muted">–</span> },
                { title: 'ETA', key: 'e', render: (_, r) => r.route ? <span className="num">{clock(Math.max(0, r.route.end - now))}</span> : <span className="muted">–</span> },
                { title: 'Trips today', key: 't', align: 'right', render: (_, r) => r.trips.filter((t) => t.start >= start).length },
                { title: 'COD today', key: 'cod', align: 'right', render: (_, r) => <span className="num">{inr(r.trips.filter((t) => t.start >= start).reduce((s, t) => s + t.cod, 0))}</span> },
              ]}
            />
          </Panel>
        </div>
      </div>
      <RiderDrawer id={detail} onClose={() => setDetail(undefined)} />
    </div>
  );
}

const order = (r: Rider) => ['ASSIGNED', 'AT_STORE', 'ON_DELIVERY', 'RETURNING', 'OFFLINE'].indexOf(r.status);

function RiderDrawer({ id, onClose }: { id?: string; onClose: () => void }) {
  const r = useStore((s) => s.riders.find((x) => x.id === id));
  const now = useNow();
  const setOnline = useStore((s) => s.setRiderOnline);
  const openOrder = useUi((s) => s.openOrder);
  const { message } = App.useApp();
  if (!r) return <Drawer open={false} onClose={onClose} />;
  const start = businessDayStart(now);
  const trips = r.trips.filter((t) => t.start >= start).sort((a, b) => b.start - a.start);
  const avg = trips.length ? trips.reduce((s, t) => s + (t.end - t.start), 0) / trips.length / 60000 : 0;
  const cod = trips.reduce((s, t) => s + t.cod, 0);
  const onTime = trips.length ? (trips.filter((t) => t.onTime).length / trips.length) * 100 : 0;
  return (
    <Drawer open={!!id} onClose={onClose} size={560} title="Rider">
      <div className="row gap16">
        <Avatar name={r.name} size="lg" tint={r.avatarTint} />
        <div className="grow">
          <div style={{ fontFamily: 'var(--serif)', fontSize: 22, fontWeight: 600 }}>{r.name}</div>
          <div className="muted small">{r.id} · {r.vehicle}</div>
          <div className="row mt4"><Badge tone={RIDER_STATUS[r.status].tone} dot>{RIDER_STATUS[r.status].label}</Badge><span className="small"><StarFilled style={{ color: 'var(--amber)' }} /> {r.rating}</span><span className="muted small">shift from {time(r.shiftStart)}</span></div>
        </div>
      </div>
      <div className="row mt16">
        <Button icon={<PhoneOutlined />} onClick={() => message.info(`Calling ${r.name} on ${r.phone}…`)}>Call {r.name.split(' ')[0]}</Button>
        <Tooltip title={r.status === 'AT_STORE' || r.status === 'OFFLINE' ? '' : 'Riders can go offline only when free at the store'}>
          <span className="chip" style={{ padding: '6px 12px' }}>
            Online
            <Switch size="small" checked={r.status !== 'OFFLINE'} disabled={!(r.status === 'AT_STORE' || r.status === 'OFFLINE')} onChange={(v) => setOnline(r.id, v)} />
          </span>
        </Tooltip>
      </div>
      <div className="grid2 mt16">
        <Kpi label="Trips today" value={trips.length} />
        <Kpi label="Avg trip time" value={avg.toFixed(1)} unit="min" tone={avg > 8 ? 'warn' : undefined} foot="Target 6–8 min" />
        <Kpi label="COD collected" value={inr(cod)} foot="Today, to deposit at store" />
        <Kpi label="On time" value={onTime.toFixed(0)} unit="%" />
      </div>
      <div className="od-section">
        <h4>Today’s trips</h4>
        <Table
          size="small"
          rowKey="orderId"
          dataSource={trips}
          pagination={{ pageSize: 8, size: 'small' }}
          onRow={(t) => ({ className: 'clickable', onClick: () => openOrder(t.orderId) })}
          columns={[
            { title: 'Order', dataIndex: 'orderId', render: (v) => <b>{v}</b> },
            { title: 'Picked up', dataIndex: 'start', render: (v) => time(v) },
            { title: 'Trip', key: 'd', render: (_, t) => `${((t.end - t.start) / 60000).toFixed(1)} min` },
            { title: 'Km', dataIndex: 'km' },
            { title: 'COD', dataIndex: 'cod', align: 'right', render: (v) => (v ? inr(v) : <span className="muted">–</span>) },
            { title: '', dataIndex: 'onTime', render: (v) => (v ? <Badge tone="green">On time</Badge> : <Badge tone="red">Late</Badge>) },
          ]}
        />
      </div>
    </Drawer>
  );
}

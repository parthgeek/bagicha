'use client';
import { useMemo, useState } from 'react';
import { App, Button, Drawer, Input, Modal, Table } from 'antd';
import { EnvironmentOutlined, LockOutlined, UnlockOutlined, PhoneOutlined, MailOutlined } from '@ant-design/icons';
import { useStore } from '@/lib/store';
import { useUi } from '@/lib/ui-store';
import { can } from '@/lib/rbac';
import { date, dateTime, inr } from '@/lib/format';
import { Avatar, Badge, StateBadge, useRole } from './ui';
import { RefundBadge } from './OrderDrawer';

export default function CustomerDrawer() {
  const id = useUi((s) => s.customerId);
  const openCustomer = useUi((s) => s.openCustomer);
  const customer = useStore((s) => s.customers.find((c) => c.id === id));
  return (
    <Drawer open={!!customer} onClose={() => openCustomer(undefined)} size={720} title={customer ? 'Customer profile' : ''} destroyOnHidden>
      {customer && <CustomerProfile id={customer.id} />}
    </Drawer>
  );
}

export function CustomerProfile({ id }: { id: string }) {
  const c = useStore((s) => s.customers.find((x) => x.id === id))!;
  const orders = useStore((s) => s.orders);
  const refundsAll = useStore((s) => s.refunds);
  const setBlocked = useStore((s) => s.setBlocked);
  const openOrder = useUi((s) => s.openOrder);
  const role = useRole();
  const { message } = App.useApp();
  const [blockOpen, setBlockOpen] = useState(false);
  const [reason, setReason] = useState('');

  const live = useMemo(() => orders.filter((o) => o.customerId === id), [orders, id]);
  const liveIds = new Set(live.map((o) => o.id));
  const history = useMemo(
    () => [
      ...live.map((o) => ({ id: o.id, at: o.createdAt, total: o.bill.total, items: o.items.length, status: o.state, live: true })),
      ...c.history.filter((h) => !liveIds.has(h.id)).map((h) => ({ ...h, live: false })),
    ].sort((a, b) => b.at - a.at),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [live, c.history],
  );
  const refunds = useMemo(() => refundsAll.filter((r) => r.customerId === id), [refundsAll, id]);
  const spend = history.filter((h) => h.status === 'DELIVERED').reduce((s, h) => s + h.total, 0);
  const refundTotal = refunds.filter((r) => r.status !== 'REJECTED').reduce((s, r) => s + r.amount, 0);

  return (
    <div>
      <div className="row gap16">
        <Avatar name={c.name} size="lg" />
        <div className="grow">
          <div className="row">
            <span style={{ fontFamily: 'var(--serif)', fontSize: 24, fontWeight: 600 }}>{c.name}</span>
            {c.blocked ? <Badge tone="red" dot>Blocked</Badge> : <Badge tone="green" dot>Active</Badge>}
          </div>
          <div className="muted small row gap12 mt4">
            <span><PhoneOutlined /> {c.phone}</span>
            <span><MailOutlined /> {c.email}</span>
            <span>Customer since {date(c.joinedAt)}</span>
          </div>
          {c.blocked && c.blockReason && <div className="small mt4" style={{ color: 'var(--tomato-ink)' }}>Reason: {c.blockReason}</div>}
        </div>
        {can(role, 'block') &&
          (c.blocked ? (
            <Button icon={<UnlockOutlined />} onClick={() => { setBlocked(c.id, false); message.success(`${c.name} unblocked`); }}>Unblock</Button>
          ) : (
            <Button danger icon={<LockOutlined />} onClick={() => setBlockOpen(true)}>Block</Button>
          ))}
      </div>

      <div className="grid4 mt20" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <div className="kpi"><div className="lbl">Orders</div><div className="val">{history.length}</div></div>
        <div className="kpi"><div className="lbl">Total spend</div><div className="val" style={{ fontSize: 22 }}>{inr(spend)}</div></div>
        <div className="kpi"><div className="lbl">Avg order</div><div className="val" style={{ fontSize: 22 }}>{inr(spend / Math.max(1, history.filter((h) => h.status === 'DELIVERED').length))}</div></div>
        <div className="kpi"><div className="lbl">Refunds</div><div className="val" style={{ fontSize: 22 }}>{inr(refundTotal)}</div><div className="foot">{refunds.length} refund{refunds.length === 1 ? '' : 's'}</div></div>
      </div>

      <div className="od-section">
        <h4>Saved addresses</h4>
        <div className="grid2">
          {c.addresses.map((a) => (
            <div key={a.label + a.line} className="cat-card" style={{ alignItems: 'flex-start' }}>
              <EnvironmentOutlined style={{ color: 'var(--g700)', marginTop: 3 }} />
              <div className="small"><b>{a.label}</b><div>{a.line}</div><div className="muted">{a.area}, Pune</div></div>
            </div>
          ))}
        </div>
      </div>

      <div className="od-section">
        <h4>Order history</h4>
        <Table
          size="small"
          rowKey="id"
          dataSource={history}
          pagination={{ pageSize: 8, size: 'small' }}
          onRow={(r) => ({ className: r.live ? 'clickable' : '', onClick: () => r.live && openOrder(r.id) })}
          columns={[
            { title: 'Order', dataIndex: 'id', render: (v, r) => <b style={{ color: r.live ? 'var(--g700)' : undefined }}>{v}</b> },
            { title: 'Placed', dataIndex: 'at', render: (v) => dateTime(v) },
            { title: 'Items', dataIndex: 'items', align: 'right' },
            { title: 'Total', dataIndex: 'total', align: 'right', render: (v) => <span className="num">{inr(v)}</span> },
            { title: 'Status', dataIndex: 'status', render: (v) => <StateBadge state={v} /> },
          ]}
        />
      </div>

      {refunds.length > 0 && (
        <div className="od-section">
          <h4>Refunds</h4>
          {refunds.map((r) => (
            <div key={r.id} className="row-sb small" style={{ padding: '7px 0', borderBottom: '1px solid var(--line2)' }}>
              <span><b>{r.orderId}</b> · {r.reason}<div className="muted xs">{dateTime(r.createdAt)} · {r.method}</div></span>
              <span className="row"><b className="num">{inr(r.amount)}</b><RefundBadge status={r.status} /></span>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={blockOpen}
        title={`Block ${c.name}?`}
        okText="Block customer"
        okButtonProps={{ danger: true, disabled: !reason.trim() }}
        onCancel={() => setBlockOpen(false)}
        onOk={() => {
          setBlocked(c.id, true, reason.trim());
          setBlockOpen(false);
          setReason('');
          message.warning(`${c.name} is blocked from placing orders`);
        }}
      >
        <p className="muted">Blocked customers can browse the app but cannot place orders. They see a message to contact support.</p>
        <Input.TextArea rows={3} placeholder="Reason (kept in the audit log)" value={reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
    </div>
  );
}

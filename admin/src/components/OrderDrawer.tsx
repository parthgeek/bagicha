'use client';
import { useMemo, useState } from 'react';
import { App, Button, Checkbox, Drawer, Input, InputNumber, Modal, QRCode, Radio, Select, Tooltip } from 'antd';
import {
  PhoneOutlined, StopOutlined, RollbackOutlined, EditOutlined, UserAddOutlined, CarOutlined, InboxOutlined,
  CheckCircleFilled, SafetyCertificateOutlined, EnvironmentOutlined, AimOutlined, CopyOutlined,
} from '@ant-design/icons';
import { useStore } from '@/lib/store';
import { useUi } from '@/lib/ui-store';
import { can } from '@/lib/rbac';
import { CANCEL_REASONS, REFUND_REASONS } from '@/lib/biz';
import { clock, dateTime, inr, PAY_LABEL, PAY_STATUS_LABEL, time } from '@/lib/format';
import { refundedFor, riderQueue } from '@/lib/selectors';
import type { Order, Refund } from '@/lib/types';
import { Badge, PayBadge, StateBadge, Thumb, Timer, useNow, useRole, useSkuViews, Avatar } from './ui';
import StoreMap from './StoreMap';

export default function OrderDrawer() {
  const id = useUi((s) => s.orderId);
  const openOrder = useUi((s) => s.openOrder);
  const order = useStore((s) => s.orders.find((o) => o.id === id));
  return (
    <Drawer open={!!order} onClose={() => openOrder(undefined)} size={780} title={null} closable={false} destroyOnHidden styles={{ body: { padding: 0 } }}>
      {order && <OrderDetail order={order} onClose={() => openOrder(undefined)} />}
    </Drawer>
  );
}

function OrderDetail({ order: o, onClose }: { order: Order; onClose: () => void }) {
  const now = useNow();
  const role = useRole();
  const views = useSkuViews();
  const customer = useStore((s) => s.customers.find((c) => c.id === o.customerId))!;
  const pickers = useStore((s) => s.pickers);
  const riders = useStore((s) => s.riders);
  const allRefunds = useStore((s) => s.refunds);
  const refunds = useMemo(() => allRefunds.filter((r) => r.orderId === o.id), [allRefunds, o.id]);
  const polygon = useStore((s) => s.settings.polygon);
  const assignPicker = useStore((s) => s.assignPicker);
  const assignRider = useStore((s) => s.assignRider);
  const addNote = useStore((s) => s.addNote);
  const logCall = useStore((s) => s.logCall);
  const simulateArrival = useStore((s) => s.simulateArrival);
  const verifyOtp = useStore((s) => s.verifyOtp);
  const openCustomer = useUi((s) => s.openCustomer);
  const { message } = App.useApp();
  const [modal, setModal] = useState<'cancel' | 'refund' | 'pack' | null>(null);
  const [note, setNote] = useState('');
  const [otp, setOtp] = useState('');

  const picker = pickers.find((p) => p.id === o.pickerId);
  const rider = riders.find((r) => r.id === o.riderId);
  const refunded = refundedFor(o.id, refunds);
  const active = !['DELIVERED', 'CANCELLED', 'REFUNDED'].includes(o.state);
  const allOrders = useStore((s) => s.orders);
  const busy = new Set(allOrders.filter((x) => x.state === 'PICKING').map((x) => x.pickerId));
  const queue = riderQueue(riders);

  const stage = (a?: number, b?: number) => (a && b ? b - a : a && !b && active ? now - a : undefined);
  const sla = [
    { label: 'Wait for picker', v: stage(o.stamps.CONFIRMED, o.stamps.PICKING), target: 60_000 },
    { label: 'Pick & pack', v: stage(o.stamps.PICKING, o.stamps.PACKED), target: 120_000 },
    { label: 'Rider pickup', v: stage(o.stamps.PACKED, o.stamps.OUT_FOR_DELIVERY), target: 90_000 },
    { label: 'Trip', v: stage(o.stamps.OUT_FOR_DELIVERY, o.arrivedAt ?? o.stamps.DELIVERED), target: 8 * 60_000 },
  ];

  return (
    <div>
      {/* header */}
      <div style={{ padding: '18px 24px 16px', borderBottom: '1px solid var(--line)', position: 'sticky', top: 0, background: '#fff', zIndex: 2 }}>
        <div className="row-sb">
          <div className="od-head">
            <span style={{ fontFamily: 'var(--serif)', fontSize: 26, fontWeight: 600, letterSpacing: -0.4 }}>{o.id}</span>
            <StateBadge state={o.state} />
            <Timer order={o} now={now} />
            <PayBadge method={o.payment.method} />
            {o.autopilot && active && <Tooltip title="Background staff in the simulator are handling this order. Any action you take hands it over to you."><span><Badge tone="gray">Auto</Badge></span></Tooltip>}
          </div>
          <Button type="text" onClick={onClose} aria-label="Close">✕</Button>
        </div>
        <div className="muted small mt4">
          Placed {dateTime(o.createdAt)} · {o.items.length} items · {inr(o.bill.total)} · promise {o.etaMin} min{o.promiseAt ? ` (by ${time(o.promiseAt)})` : ''}
        </div>

        <div className="action-bar mt12">
          {o.state === 'CONFIRMED' && can(role, 'assignPicker') && (
            <Select
              placeholder={<span><UserAddOutlined /> Assign picker</span>}
              style={{ width: 210 }}
              onChange={(pid: string) => { assignPicker(o.id, pid); message.success(`Assigned to ${pickers.find((p) => p.id === pid)?.name}`); }}
              options={pickers.map((p) => ({ value: p.id, disabled: p.status !== 'active', label: <span>{p.name} <span className="muted xs">· {p.status !== 'active' ? 'on break' : busy.has(p.id) ? 'busy' : 'free'}</span></span> }))}
            />
          )}
          {o.state === 'PICKING' && can(role, 'assignPicker') && (
            <Select
              value={o.pickerId}
              style={{ width: 190 }}
              onChange={(pid: string) => assignPicker(o.id, pid)}
              options={pickers.map((p) => ({ value: p.id, disabled: p.status !== 'active', label: p.name }))}
            />
          )}
          {o.state === 'PICKING' && can(role, 'pack') && (
            <Button type="primary" icon={<InboxOutlined />} onClick={() => setModal('pack')}>Mark packed</Button>
          )}
          {o.state === 'PACKED' && can(role, 'assignRider') && (
            <Select
              placeholder={<span><CarOutlined /> {o.offer ? 'Re-assign rider' : 'Assign rider'}</span>}
              value={undefined}
              style={{ width: 240 }}
              onChange={(rid: string) => { assignRider(o.id, rid); message.success(`Offered to ${riders.find((r) => r.id === rid)?.name}`); }}
              options={[
                { label: 'Free riders · FIFO', options: queue.map((r, i) => ({ value: r.id, label: `${i + 1}. ${r.name}` })) },
              ]}
            />
          )}
          {active && can(role, 'call') && (
            <Button icon={<PhoneOutlined />} onClick={() => { logCall(o.id, 'customer'); message.info(`Calling ${customer.name} via masked number…`); }}>Call customer</Button>
          )}
          {rider && o.state === 'OUT_FOR_DELIVERY' && can(role, 'call') && (
            <Button icon={<PhoneOutlined />} onClick={() => { logCall(o.id, 'rider'); message.info(`Calling ${rider.name}…`); }}>Call rider</Button>
          )}
          {can(role, 'refund') && o.state !== 'CANCELLED' && o.state !== 'REFUNDED' && o.payment.status !== 'failed' && o.state !== 'PAYMENT_PENDING' && o.state !== 'CREATED' && (
            <Button icon={<RollbackOutlined />} onClick={() => setModal('refund')}>Refund</Button>
          )}
          {active && can(role, 'cancel') && (
            <Button danger icon={<StopOutlined />} onClick={() => setModal('cancel')}>Cancel</Button>
          )}
        </div>
      </div>

      <div style={{ padding: '4px 24px 32px' }}>
        {/* stage timings */}
        {o.stamps.CONFIRMED && (
          <div className="od-section">
            <div className="sla-strip">
              {sla.map((s) => (
                <div key={s.label} className={`sla-cell ${s.v && s.v > s.target ? 'over' : ''}`}>
                  {s.label}
                  <b>{s.v !== undefined ? clock(s.v) : '–'}</b>
                  <span className="xs">target {clock(s.target)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* delivery OTP / rider */}
        {o.state === 'OUT_FOR_DELIVERY' && (
          <div className="od-section">
            <div className="otp-box">
              <SafetyCertificateOutlined style={{ fontSize: 22, color: 'var(--g700)' }} />
              <div className="grow">
                <div className="b">{o.arrivedAt ? `Rider at the doorstep for ${clock(now - o.arrivedAt)}` : `Rider on the way · ${o.routeKm} km`}</div>
                <div className="muted small">Customer shares this OTP with the rider. Demo OTP: <b className="mono">{o.otp}</b></div>
              </div>
              {can(role, 'verifyOtp') && (
                <>
                  {!o.arrivedAt && <Button size="small" icon={<AimOutlined />} onClick={() => simulateArrival(o.id)}>Skip to arrival</Button>}
                  <Input.OTP length={4} value={otp} onChange={setOtp} size="small" style={{ width: 150 }} />
                  <Button
                    type="primary"
                    disabled={otp.length !== 4}
                    onClick={() => {
                      if (verifyOtp(o.id, otp)) message.success(`${o.id} delivered · OTP verified`);
                      else message.error('Wrong OTP. Ask the customer to read it from the app.');
                      setOtp('');
                    }}
                  >
                    Verify
                  </Button>
                </>
              )}
            </div>
          </div>
        )}

        {/* items */}
        <div className="od-section">
          <h4>Items ({o.items.filter((i) => i.status !== 'OOS').length})</h4>
          {o.items.map((it, k) => {
            const v = views[it.skuId];
            return (
              <div key={k} className={`item-row ${it.status === 'OOS' ? 'oos' : ''}`}>
                <Thumb src={v?.image ?? ''} />
                <div>
                  <div className="nm sb">{v?.name} <span className="muted small">· {v?.unit}</span></div>
                  <div className="muted xs">{v?.local} · shelf {v?.shelf}</div>
                  <div className="row mt4">
                    {it.status === 'OOS' && <Badge tone="red">Out of stock · refunded</Badge>}
                    {it.status === 'SUB' && <Badge tone="purple">Substitute for {views[it.subFor!]?.name}</Badge>}
                    {it.status !== 'OOS' && ['PICKING', 'CONFIRMED'].includes(o.state) && <Badge tone={it.picked >= it.qty ? 'green' : 'gray'}>Picked {it.picked}/{it.qty}</Badge>}
                    {!!it.refundedQty && it.status !== 'OOS' && <Badge tone="amber">{it.refundedQty} refunded</Badge>}
                  </div>
                </div>
                <div className="num" style={{ fontWeight: 700 }}>× {it.qty}</div>
                <div className="num" style={{ textAlign: 'right', minWidth: 70 }}>
                  <div className="b">{inr(it.price * it.qty)}</div>
                  {it.mrp > it.price && <div className="muted xs" style={{ textDecoration: 'line-through' }}>{inr(it.mrp * it.qty)}</div>}
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid2 od-section">
          {/* bill */}
          <div>
            <h4 style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, color: 'var(--muted)', margin: '0 0 10px' }}>Bill</h4>
            <div className="bill-row"><span>Item total</span><span className="num">{inr(o.bill.itemTotal)}</span></div>
            <div className="bill-row"><span className="muted">MRP savings</span><span className="num muted">−{inr(o.bill.mrpTotal - o.bill.itemTotal)}</span></div>
            <div className="bill-row"><span>Delivery fee</span><span className="num">{o.bill.delivery ? inr(o.bill.delivery) : <span style={{ color: 'var(--g700)', fontWeight: 700 }}>FREE</span>}</span></div>
            <div className="bill-row"><span>Handling charge</span><span className="num">{inr(o.bill.handling)}</span></div>
            {o.bill.coupon > 0 && <div className="bill-row"><span>Coupon <b>{o.couponCode}</b></span><span className="num" style={{ color: 'var(--g700)' }}>−{inr(o.bill.coupon)}</span></div>}
            {o.bill.tip > 0 && <div className="bill-row"><span>Rider tip</span><span className="num">{inr(o.bill.tip)}</span></div>}
            <div className="bill-row total"><span>{o.payment.method === 'COD' ? 'To collect' : 'Paid'}</span><span className="num">{inr(o.bill.total)}</span></div>
            {refunded > 0 && (
              <>
                <div className="bill-row"><span style={{ color: '#6544b0' }}>Refunds / adjustments</span><span className="num" style={{ color: '#6544b0' }}>−{inr(refunded)}</span></div>
                <div className="bill-row b"><span>Net</span><span className="num">{inr(o.bill.total - refunded)}</span></div>
              </>
            )}
          </div>
          {/* payment */}
          <div>
            <h4 style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, color: 'var(--muted)', margin: '0 0 10px' }}>Payment</h4>
            <dl className="kv">
              <dt>Method</dt><dd>{PAY_LABEL[o.payment.method]}</dd>
              <dt>Status</dt><dd><Badge tone={o.payment.status === 'failed' ? 'red' : o.payment.status === 'captured' || o.payment.status === 'cod_collected' ? 'green' : o.payment.status.includes('refund') ? 'purple' : 'amber'} dot>{PAY_STATUS_LABEL[o.payment.status]}</Badge></dd>
              <dt>Gateway ref</dt><dd className="mono">{o.payment.gatewayId} <CopyOutlined style={{ color: 'var(--muted)', cursor: 'pointer' }} onClick={() => { navigator.clipboard?.writeText(o.payment.gatewayId); message.success('Copied'); }} /></dd>
              {o.payment.failReason && <><dt>Failure</dt><dd style={{ color: 'var(--tomato-ink)' }}>{o.payment.failReason}</dd></>}
              {o.cancelReason && <><dt>Cancel reason</dt><dd>{o.cancelReason}</dd></>}
            </dl>
            {refunds.length > 0 && (
              <div className="mt12">
                {refunds.map((r) => (
                  <div key={r.id} className="row-sb small" style={{ padding: '6px 0', borderTop: '1px dashed var(--line)' }}>
                    <span>{r.reason}<div className="muted xs">{r.id} · {r.method}</div></span>
                    <span className="row"><b className="num">{inr(r.amount)}</b><RefundBadge status={r.status} /></span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* customer & address */}
        <div className="od-section">
          <h4>Customer & drop</h4>
          <div className="grid2" style={{ gridTemplateColumns: '1fr 1.25fr', alignItems: 'start' }}>
            <div>
              <div className="row gap12">
                <Avatar name={customer.name} />
                <div>
                  <a className="b" onClick={() => openCustomer(customer.id)}>{customer.name}</a>
                  <div className="muted small">{customer.phone}</div>
                </div>
                {customer.blocked && <Badge tone="red">Blocked</Badge>}
              </div>
              <div className="mt12 small">
                <div className="row" style={{ alignItems: 'flex-start' }}><EnvironmentOutlined style={{ marginTop: 3, color: 'var(--g700)' }} /><div><b>{o.address.label}</b> · {o.address.line}<div className="muted">{o.address.area}, Pune · {o.routeKm} km by road</div></div></div>
              </div>
              <dl className="kv mt12">
                <dt>Picker</dt><dd>{picker ? picker.name : <span className="muted">Not assigned</span>}</dd>
                <dt>Rider</dt>
                <dd>
                  {rider ? rider.name : <span className="muted">Not assigned</span>}
                  {o.offer && o.state === 'PACKED' && <div className="xs" style={{ color: 'var(--amber-ink)' }}>Awaiting accept · {Math.max(0, 30 - Math.floor((now - o.offer.at) / 1000))}s left</div>}
                </dd>
                <dt>Bags</dt><dd>{o.bags ?? '–'}</dd>
                <dt>Delivery OTP</dt><dd>{o.otpVerified ? <span style={{ color: 'var(--g700)' }}><CheckCircleFilled /> Verified</span> : o.state === 'CANCELLED' ? '–' : 'Sent to customer · not verified yet'}</dd>
              </dl>
            </div>
            <StoreMap now={now} polygon={polygon} focusOrder={o} riders={rider ? [rider] : []} height={240} showAreas={false} />
          </div>
        </div>

        {/* timeline + note */}
        <div className="od-section">
          <h4>Timeline</h4>
          {can(role, 'note') && (
            <div className="row mb12">
              <Input prefix={<EditOutlined className="muted" />} placeholder="Add an internal note (not visible to the customer)" value={note} onChange={(e) => setNote(e.target.value)} onPressEnter={() => { if (note.trim()) { addNote(o.id, note.trim()); setNote(''); } }} />
              <Button onClick={() => { if (note.trim()) { addNote(o.id, note.trim()); setNote(''); } }}>Add note</Button>
            </div>
          )}
          <div className="tl">
            {[...o.events].reverse().map((e, i) => (
              <div key={i} className={`tl-item ${e.kind}`}>
                <span className="dot" />
                <div className="row-sb">
                  <span className={e.kind === 'state' ? 'sb' : ''}>{e.kind === 'note' && <b>Note: </b>}{e.label}</span>
                  <span className="when">{time(e.at, true)}</span>
                </div>
                {e.by && <div className="muted xs">by {e.by}</div>}
              </div>
            ))}
          </div>
        </div>
      </div>

      <CancelModal open={modal === 'cancel'} order={o} onClose={() => setModal(null)} />
      <RefundModal open={modal === 'refund'} order={o} onClose={() => setModal(null)} />
      <PackModal open={modal === 'pack'} order={o} onClose={() => setModal(null)} />
    </div>
  );
}

export function RefundBadge({ status }: { status: Refund['status'] }) {
  const map = { PENDING_APPROVAL: ['amber', 'Needs approval'], PROCESSING: ['blue', 'Processing'], PROCESSED: ['green', 'Processed'], REJECTED: ['red', 'Rejected'] } as const;
  const [tone, label] = map[status];
  return <Badge tone={tone} dot>{label}</Badge>;
}

function CancelModal({ open, order, onClose }: { open: boolean; order: Order; onClose: () => void }) {
  const cancel = useStore((s) => s.cancelOrder);
  const { message } = App.useApp();
  const [reason, setReason] = useState<string>();
  const [note, setNote] = useState('');
  return (
    <Modal
      open={open}
      title={`Cancel ${order.id}?`}
      onCancel={onClose}
      okText="Cancel order"
      okButtonProps={{ danger: true, disabled: !reason }}
      cancelText="Keep order"
      onOk={() => {
        cancel(order.id, reason!, note || undefined);
        message.warning(`${order.id} cancelled${order.payment.method !== 'COD' && order.payment.status === 'captured' ? ' · full refund initiated' : ''}`);
        onClose();
      }}
    >
      <p className="muted">The customer gets an SMS and push notification. {order.payment.method !== 'COD' && order.payment.status === 'captured' ? `A full refund of ${inr(order.bill.total)} goes back to ${PAY_LABEL[order.payment.method]} automatically.` : 'Nothing was charged, so no refund is needed.'}</p>
      <Select className="mt8" style={{ width: '100%' }} placeholder="Reason" value={reason} onChange={setReason} options={CANCEL_REASONS.map((r) => ({ value: r, label: r }))} />
      <Input.TextArea className="mt12" rows={2} placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
    </Modal>
  );
}

function RefundModal({ open, order, onClose }: { open: boolean; order: Order; onClose: () => void }) {
  const createRefund = useStore((s) => s.createRefund);
  const refunds = useStore((s) => s.refunds);
  const role = useRole();
  const views = useSkuViews();
  const { message } = App.useApp();
  const [type, setType] = useState<'item' | 'full'>('item');
  const [sel, setSel] = useState<Record<string, number>>({});
  const [reason, setReason] = useState<string>('Item damaged or spoiled');
  const [method, setMethod] = useState<Refund['method']>(order.payment.method === 'COD' ? 'Bagicha wallet' : 'Original payment');
  const already = refundedFor(order.id, refunds);
  const refundable = order.items.filter((i) => i.status !== 'OOS');
  const amount = useMemo(
    () => (type === 'full' ? order.bill.total - already : refundable.reduce((s, i) => s + (sel[i.skuId] ?? 0) * i.price, 0)),
    [type, sel, order, already, refundable],
  );
  const needsApproval = role === 'ops' || role === 'manager';
  return (
    <Modal
      open={open}
      title={`Refund ${order.id}`}
      onCancel={onClose}
      okText={needsApproval ? `Request ${inr(amount)} refund` : `Refund ${inr(amount)}`}
      okButtonProps={{ disabled: amount <= 0 }}
      width={560}
      onOk={() => {
        const items = type === 'item' ? Object.entries(sel).filter(([, q]) => q > 0).map(([skuId, qty]) => ({ skuId, qty })) : undefined;
        const rf = createRefund(order.id, { type, items, amount, reason, method });
        message.success(rf.status === 'PENDING_APPROVAL' ? `Refund ${rf.id} sent to finance for approval` : `Refund ${rf.id} of ${inr(amount)} initiated`);
        setSel({});
        onClose();
      }}
    >
      <Radio.Group value={type} onChange={(e) => setType(e.target.value)} optionType="button" buttonStyle="solid" options={[{ label: 'Refund items', value: 'item' }, { label: 'Full order', value: 'full' }]} />
      {type === 'item' && (
        <div className="mt12">
          {refundable.map((i) => {
            const v = views[i.skuId];
            const max = i.qty - (i.refundedQty ?? 0);
            return (
              <div key={i.skuId} className="row" style={{ padding: '6px 0', borderBottom: '1px solid var(--line2)' }}>
                <Checkbox disabled={max <= 0} checked={(sel[i.skuId] ?? 0) > 0} onChange={(e) => setSel({ ...sel, [i.skuId]: e.target.checked ? max : 0 })} />
                <Thumb src={v.image} size="sm" />
                <div className="grow small"><b>{v.name}</b> · {v.unit}<div className="muted xs">{inr(i.price)} each · {max} refundable</div></div>
                <InputNumber size="small" min={0} max={max} value={sel[i.skuId] ?? 0} onChange={(q) => setSel({ ...sel, [i.skuId]: q ?? 0 })} style={{ width: 70 }} />
              </div>
            );
          })}
        </div>
      )}
      {type === 'full' && <p className="mt12 muted">Refunds the remaining {inr(order.bill.total - already)} of this order{already ? ` (${inr(already)} already refunded)` : ''}.</p>}
      <div className="grid2 mt12" style={{ gap: 10 }}>
        <Select value={reason} onChange={setReason} options={REFUND_REASONS.map((r) => ({ value: r, label: r }))} />
        <Select<Refund['method']> value={method} onChange={setMethod} options={(order.payment.method === 'COD' ? ['Bagicha wallet', 'COD adjustment'] : ['Original payment', 'Bagicha wallet']).map((m) => ({ value: m as Refund['method'], label: `To ${m.toLowerCase()}` }))} />
      </div>
      {needsApproval && <p className="small mt12" style={{ color: 'var(--amber-ink)' }}>Refunds raised by your role need finance approval before they go to the gateway.</p>}
    </Modal>
  );
}

export function PackModal({ open, order, onClose, onDone }: { open: boolean; order: Order; onClose: () => void; onDone?: () => void }) {
  const markPacked = useStore((s) => s.markPacked);
  const customer = useStore((s) => s.customers.find((c) => c.id === order.customerId));
  const { message } = App.useApp();
  const [bags, setBags] = useState(order.items.length > 4 ? 2 : 1);
  const unpicked = order.items.filter((i) => i.status !== 'OOS' && i.picked < i.qty).length;
  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={`Pack ${order.id}`}
      width={720}
      okText={`Print ${bags} label${bags > 1 ? 's' : ''} & mark packed`}
      onOk={() => {
        markPacked(order.id, bags);
        message.success(`${order.id} packed in ${bags} bag${bags > 1 ? 's' : ''} · labels sent to printer PKG-01 · moved to dispatch`);
        onClose();
        onDone?.();
      }}
    >
      {unpicked > 0 && <p className="small" style={{ color: 'var(--amber-ink)' }}>{unpicked} item{unpicked > 1 ? 's are' : ' is'} not scanned yet. Packing will mark them as picked.</p>}
      <div className="row gap20" style={{ alignItems: 'flex-start' }}>
        <div>
          <div className="small sb mb8">Number of bags</div>
          <div className="stepper">
            <button onClick={() => setBags(Math.max(1, bags - 1))}>−</button>
            <span className="num">{bags}</span>
            <button onClick={() => setBags(Math.min(6, bags + 1))}>+</button>
          </div>
          <div className="muted xs mt8">Chilled items go in a separate insulated bag.</div>
          <Button className="mt16" onClick={() => window.print()}>Print preview</Button>
        </div>
        <div className="col gap12 print-area" style={{ maxHeight: 360, overflowY: 'auto' }}>
          {Array.from({ length: bags }, (_, i) => (
            <BagLabel key={i} order={order} customerName={customer?.name ?? ''} bag={i + 1} of={bags} />
          ))}
        </div>
      </div>
    </Modal>
  );
}

export function BagLabel({ order, customerName, bag, of }: { order: Order; customerName: string; bag: number; of: number }) {
  return (
    <div className="bag-label">
      <div>
        <div className="xs muted b" style={{ letterSpacing: 1 }}>BAGICHA · BANER</div>
        <div className="big mt4">{order.id}</div>
        <div className="b mt4">{customerName}</div>
        <div className="small">{order.address.area}</div>
        <div className="small muted">{order.address.line}</div>
        <div className="row mt8">
          <span className="badge b-lime">Bag {bag}/{of}</span>
          {order.payment.method === 'COD' && <span className="badge b-amber">COD {inr(order.bill.total)}</span>}
        </div>
      </div>
      <QRCode value={`bagicha://order/${order.id}/bag/${bag}`} size={96} bordered={false} color="#0A3A28" />
    </div>
  );
}

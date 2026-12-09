'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { App, Button, Input, Modal, Segmented, Select } from 'antd';
import { SendOutlined, PhoneOutlined, SafetyCertificateOutlined, RollbackOutlined, ProfileOutlined, SearchOutlined } from '@ant-design/icons';
import { useStore } from '@/lib/store';
import { useUi } from '@/lib/ui-store';
import { ago, inr, time } from '@/lib/format';
import type { Ticket } from '@/lib/types';
import { Avatar, Badge, PageHeader, StateBadge, Thumb, Timer, useNow, useSkuViews } from '@/components/ui';

const QUICK = [
  'Sorry about this! I am checking with the store right now.',
  'Your rider is 2 minutes away. Thank you for your patience.',
  'I have raised a refund for the item. It reaches you in 2–3 working days (instantly for the Bagicha wallet).',
  'Glad we could help. Have a fresh day!',
];

const STATUS_TONE = { open: 'red', pending: 'amber', resolved: 'green' } as const;

export default function Support() {
  const params = useSearchParams();
  const tickets = useStore((s) => s.tickets);
  const customers = useStore((s) => s.customers);
  const markRead = useStore((s) => s.markTicketRead);
  const now = useNow();
  const [f, setF] = useState<'open' | 'pending' | 'resolved' | 'all'>('open');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | undefined>(params.get('t') ?? undefined);
  const cm = useMemo(() => Object.fromEntries(customers.map((c) => [c.id, c])), [customers]);

  useEffect(() => {
    const t = params.get('t');
    if (t) {
      setSel(t);
      setF('all');
    }
  }, [params]);

  const list = tickets
    .filter((t) => f === 'all' || t.status === f)
    .filter((t) => !q || `${t.id} ${t.subject} ${t.orderId} ${cm[t.customerId]?.name}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (a.priority === 'high' ? 0 : 1) - (b.priority === 'high' ? 0 : 1) || b.updatedAt - a.updatedAt);
  const current = tickets.find((t) => t.id === sel) ?? list[0];
  useEffect(() => {
    if (current?.unread) markRead(current.id);
  }, [current, markRead]);
  const count = (s: Ticket['status']) => tickets.filter((t) => t.status === s).length;

  return (
    <div>
      <PageHeader title="Support inbox" sub="Customer chats from the app, linked to their orders." />
      <div className="inbox">
        <div className="inbox-list">
          <div style={{ padding: 12, borderBottom: '1px solid var(--line)', position: 'sticky', top: 0, background: '#fff', zIndex: 1 }}>
            <Input allowClear size="small" prefix={<SearchOutlined className="muted" />} placeholder="Search tickets" value={q} onChange={(e) => setQ(e.target.value)} />
            <Segmented size="small" block className="mt8" value={f} onChange={(v) => setF(v as typeof f)} options={[{ label: `Open ${count('open')}`, value: 'open' }, { label: `Pending ${count('pending')}`, value: 'pending' }, { label: 'Resolved', value: 'resolved' }, { label: 'All', value: 'all' }]} />
          </div>
          {list.map((t) => (
            <div key={t.id} className={`inbox-item ${current?.id === t.id ? 'on' : ''} ${t.unread ? 'unread' : ''}`} onClick={() => setSel(t.id)}>
              <div className="row-sb">
                <span className="row" style={{ gap: 6 }}>
                  {t.unread && <span style={{ width: 7, height: 7, borderRadius: 4, background: 'var(--g700)' }} />}
                  <span className="small sb">{cm[t.customerId]?.name}</span>
                </span>
                <span className="xs muted">{ago(t.updatedAt, now)}</span>
              </div>
              <div className="subj small mt4 ellipsis">{t.subject}</div>
              <div className="row mt4" style={{ gap: 6 }}>
                <Badge tone={STATUS_TONE[t.status]}>{t.status}</Badge>
                {t.priority === 'high' && <Badge tone="red">High</Badge>}
                <span className="xs muted">{t.id}{t.orderId ? ` · ${t.orderId}` : ''}</span>
              </div>
            </div>
          ))}
          {!list.length && <div className="empty">No tickets here.</div>}
        </div>
        {current ? <Conversation t={current} /> : <div className="empty">Select a ticket</div>}
        {current ? <Context t={current} /> : <div />}
      </div>
    </div>
  );
}

function Conversation({ t }: { t: Ticket }) {
  const reply = useStore((s) => s.replyTicket);
  const setStatus = useStore((s) => s.setTicketStatus);
  const customer = useStore((s) => s.customers.find((c) => c.id === t.customerId));
  const [text, setText] = useState('');
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    body.current?.scrollTo({ top: body.current.scrollHeight });
  }, [t.messages.length, t.id]);
  const send = (s: string) => {
    if (!s.trim()) return;
    reply(t.id, s.trim());
    setText('');
  };
  return (
    <div className="chat">
      <div className="row-sb" style={{ padding: '12px 18px', borderBottom: '1px solid var(--line)' }}>
        <div>
          <div className="b">{t.subject}</div>
          <div className="xs muted">{t.id} · {customer?.name} · opened {time(t.createdAt)}{t.assignee ? ` · assigned to ${t.assignee}` : ''}</div>
        </div>
        <Select size="small" value={t.status} style={{ width: 130 }} onChange={(s) => setStatus(t.id, s)} options={[{ value: 'open', label: 'Open' }, { value: 'pending', label: 'Pending' }, { value: 'resolved', label: 'Resolved' }]} />
      </div>
      <div className="chat-body" ref={body}>
        {t.messages.map((m, i) => (
          <div key={i} className={`msg ${m.from}`}>
            {m.text}
            {m.from !== 'system' && <div className="when">{m.from === 'agent' ? m.by ?? 'Agent' : customer?.name.split(' ')[0]} · {time(m.at)}</div>}
          </div>
        ))}
      </div>
      <div style={{ padding: '8px 16px 0', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {QUICK.map((q) => (
          <button key={q} className="chip" style={{ cursor: 'pointer', fontWeight: 500 }} onClick={() => setText(q)}>{q.slice(0, 34)}…</button>
        ))}
      </div>
      <div className="chat-input">
        <Input.TextArea autoSize={{ minRows: 1, maxRows: 4 }} placeholder="Reply to the customer…" value={text} onChange={(e) => setText(e.target.value)} onPressEnter={(e) => { if (!e.shiftKey) { e.preventDefault(); send(text); } }} />
        <Button type="primary" icon={<SendOutlined />} onClick={() => send(text)}>Send</Button>
      </div>
    </div>
  );
}

function Context({ t }: { t: Ticket }) {
  const order = useStore((s) => s.orders.find((o) => o.id === t.orderId));
  const customer = useStore((s) => s.customers.find((c) => c.id === t.customerId));
  const rider = useStore((s) => s.riders.find((r) => r.id === order?.riderId));
  const resendOtp = useStore((s) => s.resendOtp);
  const reply = useStore((s) => s.replyTicket);
  const logCall = useStore((s) => s.logCall);
  const createRefund = useStore((s) => s.createRefund);
  const openOrder = useUi((s) => s.openOrder);
  const openCustomer = useUi((s) => s.openCustomer);
  const views = useSkuViews();
  const now = useNow();
  const { message } = App.useApp();
  const [refundOpen, setRefundOpen] = useState(false);
  const [sku, setSku] = useState<string>();
  if (!customer) return <div />;
  const items = order?.items.filter((i) => i.status !== 'OOS') ?? [];
  return (
    <div className="ctx">
      <div className="row gap12">
        <Avatar name={customer.name} />
        <div>
          <a className="b" onClick={() => openCustomer(customer.id)}>{customer.name}</a>
          <div className="xs muted">{customer.phone}</div>
        </div>
      </div>
      {order ? (
        <div className="panel mt16" style={{ padding: 14 }}>
          <div className="row-sb">
            <a className="b" onClick={() => openOrder(order.id)}>{order.id}</a>
            <Timer order={order} now={now} compact />
          </div>
          <div className="mt8"><StateBadge state={order.state} /></div>
          <div className="small muted mt8">{items.length} items · {inr(order.bill.total)} · {order.payment.method}</div>
          {rider && <div className="small mt4">Rider: <b>{rider.name}</b></div>}
          <div className="col mt8" style={{ gap: 4 }}>
            {items.slice(0, 5).map((i) => (
              <div key={i.skuId} className="row small"><Thumb src={views[i.skuId]?.image} size="sm" /><span className="grow ellipsis">{views[i.skuId]?.name}</span><span className="muted">×{i.qty}</span></div>
            ))}
          </div>
        </div>
      ) : (
        <p className="muted small mt16">No order linked to this ticket.</p>
      )}
      <div className="small sb mt16 mb8">Quick actions</div>
      <div className="col" style={{ gap: 8 }}>
        <Button block icon={<RollbackOutlined />} disabled={!order || !items.length} onClick={() => { setSku(items[0]?.skuId); setRefundOpen(true); }}>Refund an item</Button>
        <Button block icon={<SafetyCertificateOutlined />} disabled={!order || order.state !== 'OUT_FOR_DELIVERY'} onClick={() => { resendOtp(order!.id); reply(t.id, `I have re-sent your delivery OTP by SMS. You can also see it on the order tracking screen.`); message.success('Delivery OTP re-sent by SMS'); }}>Resend delivery OTP</Button>
        <Button block icon={<PhoneOutlined />} disabled={!rider} onClick={() => { logCall(order!.id, 'rider'); message.info(`Calling ${rider!.name} via masked number…`); }}>Call rider{rider ? ` (${rider.name.split(' ')[0]})` : ''}</Button>
        <Button block icon={<ProfileOutlined />} disabled={!order} onClick={() => openOrder(order!.id)}>Open order details</Button>
      </div>
      <Modal
        open={refundOpen}
        title={`Refund an item from ${order?.id}`}
        okText="Raise refund"
        onCancel={() => setRefundOpen(false)}
        onOk={() => {
          const it = items.find((i) => i.skuId === sku)!;
          const rf = createRefund(order!.id, { type: 'item', items: [{ skuId: it.skuId, qty: 1 }], amount: it.price, reason: t.subject.toLowerCase().includes('missing') ? 'Item missing in bag' : 'Item damaged or spoiled', method: order!.payment.method === 'COD' ? 'Bagicha wallet' : 'Original payment' });
          reply(t.id, `I have raised a refund of ${inr(it.price)} for ${views[it.skuId]?.name}. ${rf.status === 'PENDING_APPROVAL' ? 'It will be processed after a quick check.' : 'It is on its way.'}`);
          message.success(`${rf.id} raised${rf.status === 'PENDING_APPROVAL' ? ' · waiting for finance approval' : ''}`);
          setRefundOpen(false);
        }}
      >
        <Select style={{ width: '100%' }} value={sku} onChange={setSku} options={items.map((i) => ({ value: i.skuId, label: `${views[i.skuId]?.name} ${views[i.skuId]?.unit} · ${inr(i.price)}` }))} />
        <p className="muted small mt8">Refunds one unit. Use the order panel for larger refunds.</p>
      </Modal>
    </div>
  );
}

'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { App, Button, Input, Modal, Progress, Radio } from 'antd';
import { BarcodeOutlined, CheckOutlined, ScanOutlined, StopOutlined, SwapOutlined, InboxOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { useStore } from '@/lib/store';
import { DEMO_PICKER_ID } from '@/mock/data';
import { clock, inr } from '@/lib/format';
import { chime } from '@/lib/sound';
import type { Order } from '@/lib/types';
import { Badge, Empty, PayBadge, Thumb, Timer, useNow, useRole, useSkuViews, useStock } from '@/components/ui';
import { PackModal } from '@/components/OrderDrawer';

export default function Packing() {
  const orders = useStore((s) => s.orders);
  const customers = useStore((s) => s.customers);
  const pickers = useStore((s) => s.pickers);
  const assignPicker = useStore((s) => s.assignPicker);
  const role = useRole();
  const now = useNow();
  const me = pickers.find((p) => p.id === DEMO_PICKER_ID)!;
  const [sel, setSel] = useState<string>();
  const { message } = App.useApp();

  const queue = useMemo(() => {
    const mine = orders.filter((o) => o.state === 'PICKING' && o.pickerId === DEMO_PICKER_ID).sort((a, b) => (a.stamps.PICKING ?? 0) - (b.stamps.PICKING ?? 0));
    const open = orders.filter((o) => o.state === 'CONFIRMED').sort((a, b) => (a.stamps.CONFIRMED ?? 0) - (b.stamps.CONFIRMED ?? 0));
    const others = role === 'picker' ? [] : orders.filter((o) => o.state === 'PICKING' && o.pickerId !== DEMO_PICKER_ID).sort((a, b) => (a.stamps.PICKING ?? 0) - (b.stamps.PICKING ?? 0));
    return { mine, open, others };
  }, [orders, role]);

  const selected = orders.find((o) => o.id === sel && (o.state === 'PICKING' || o.state === 'CONFIRMED'));
  useEffect(() => {
    if (!selected) setSel(queue.mine[0]?.id ?? queue.open[0]?.id);
  }, [selected, queue]);

  const cname = (o: Order) => customers.find((c) => c.id === o.customerId)?.name ?? '';

  const QCard = ({ o, label }: { o: Order; label: string }) => {
    const live = o.items.filter((i) => i.status !== 'OOS');
    const picked = live.filter((i) => i.picked >= i.qty).length;
    const pickT = o.stamps.PICKING ? now - o.stamps.PICKING : undefined;
    return (
      <button className={`q-card ${sel === o.id ? 'on' : ''}`} onClick={() => setSel(o.id)}>
        <div className="row-sb">
          <span className="id">{o.id}</span>
          {pickT !== undefined ? (
            <span className={`timer ${pickT > 120_000 ? 'late' : pickT > 90_000 ? 'risk' : 'ok'}`}>{clock(pickT)}</span>
          ) : (
            <span className="timer done">waiting {clock(now - (o.stamps.CONFIRMED ?? now))}</span>
          )}
        </div>
        <div className="row-sb mt8 small">
          <span className="muted">{live.reduce((s, i) => s + i.qty, 0)} units · {live.length} lines · {o.address.area}</span>
        </div>
        <div className="row-sb mt8">
          <span className="xs muted">{label}</span>
          {o.state === 'PICKING' && <span className="xs b">{picked}/{live.length} picked</span>}
          <Timer order={o} now={now} compact />
        </div>
      </button>
    );
  };

  return (
    <div>
      {role !== 'picker' && (
        <div className="page-h" style={{ marginBottom: 12 }}>
          <div>
            <h1>Packing station</h1>
            <p>Tablet view used by pickers at the station. You are viewing it as {me.station} ({me.name}).</p>
          </div>
        </div>
      )}
      <div className="pack">
        <div className="pack-queue">
          <div className="row-sb" style={{ padding: '2px 4px' }}>
            <b>My queue</b>
            <span className="muted small">{me.name} · {me.station}</span>
          </div>
          {queue.mine.map((o) => <QCard key={o.id} o={o} label="Picking now" />)}
          <div className="side-group" style={{ color: 'var(--muted)', padding: '10px 4px 2px' }}>Confirmed · oldest first ({queue.open.length})</div>
          {queue.open.map((o) => <QCard key={o.id} o={o} label="Not started" />)}
          {!queue.open.length && !queue.mine.length && <Empty>No orders waiting. New orders appear here automatically.</Empty>}
          {queue.others.length > 0 && (
            <>
              <div className="side-group" style={{ color: 'var(--muted)', padding: '10px 4px 2px' }}>Other stations ({queue.others.length})</div>
              {queue.others.map((o) => <QCard key={o.id} o={o} label={pickers.find((p) => p.id === o.pickerId)?.name ?? ''} />)}
            </>
          )}
        </div>

        {selected ? (
          selected.state === 'CONFIRMED' ? (
            <div className="pick-panel" style={{ display: 'grid', placeItems: 'center' }}>
              <div style={{ textAlign: 'center', maxWidth: 420 }}>
                <div style={{ fontFamily: 'var(--serif)', fontSize: 34, fontWeight: 600 }}>{selected.id}</div>
                <p className="muted">{selected.items.length} lines for {cname(selected).split(' ')[0]} in {selected.address.area}. Waiting {clock(now - (selected.stamps.CONFIRMED ?? now))}.</p>
                <Button
                  type="primary"
                  size="large"
                  icon={<PlayCircleOutlined />}
                  style={{ height: 56, fontSize: 17, padding: '0 28px' }}
                  onClick={() => {
                    assignPicker(selected.id, DEMO_PICKER_ID);
                    message.success(`Picking ${selected.id}. Pick timer started.`);
                  }}
                >
                  Start picking
                </Button>
              </div>
            </div>
          ) : (
            <PickPanel key={selected.id} order={selected} customerName={cname(selected)} />
          )
        ) : (
          <div className="pick-panel" style={{ display: 'grid', placeItems: 'center' }}>
            <Empty><InboxOutlined style={{ fontSize: 34 }} /><div className="mt8">Queue is clear. Nice work.</div></Empty>
          </div>
        )}
      </div>
    </div>
  );
}

function PickPanel({ order: o, customerName }: { order: Order; customerName: string }) {
  const now = useNow();
  const views = useSkuViews();
  const scan = useStore((s) => s.scan);
  const pickOne = useStore((s) => s.pickOne);
  const target = useStore((s) => s.settings.pickTargetSec) * 1000;
  const { message } = App.useApp();
  const [code, setCode] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string }>();
  const [flashSku, setFlashSku] = useState<string>();
  const [oos, setOos] = useState<string>();
  const [packing, setPacking] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const lines = [...o.items].sort((a, b) => (a.status === 'OOS' ? 1 : 0) - (b.status === 'OOS' ? 1 : 0) || views[a.skuId].shelf.localeCompare(views[b.skuId].shelf));
  const live = o.items.filter((i) => i.status !== 'OOS');
  const unitsTotal = live.reduce((s, i) => s + i.qty, 0);
  const unitsPicked = live.reduce((s, i) => s + Math.min(i.picked, i.qty), 0);
  const allPicked = unitsPicked === unitsTotal && unitsTotal > 0;
  const pickT = now - (o.stamps.PICKING ?? now);

  const doScan = (c: string) => {
    if (!c.trim()) return;
    const r = scan(o.id, c);
    setFeedback(r);
    if (r.ok) {
      chime('order');
      setFlashSku(r.skuId);
      setTimeout(() => setFlashSku(undefined), 800);
    } else chime('alert');
    setCode('');
    inputRef.current?.focus();
  };
  const next = lines.find((i) => i.status !== 'OOS' && i.picked < i.qty);

  return (
    <div className="pick-panel">
      <div className="pick-head">
        <div>
          <div className="row">
            <span style={{ fontFamily: 'var(--serif)', fontSize: 28, fontWeight: 600 }}>{o.id}</span>
            <PayBadge method={o.payment.method} />
            <Timer order={o} now={now} />
          </div>
          <div className="muted small">{customerName} · {o.address.area} · pick list sorted by shelf (aisle → rack → bin)</div>
        </div>
        <div className="grow" />
        <div style={{ textAlign: 'center' }}>
          <div className={`timer ${pickT > target ? 'late' : pickT > target * 0.75 ? 'risk' : 'ok'}`} style={{ fontSize: 22, padding: '6px 14px' }}>{clock(pickT)}</div>
          <div className="xs muted mt4">pick time · target {clock(target)}</div>
        </div>
        <div style={{ width: 120 }}>
          <Progress percent={Math.round((unitsPicked / Math.max(1, unitsTotal)) * 100)} size="small" strokeColor="#0F6B43" />
          <div className="xs muted">{unitsPicked}/{unitsTotal} units picked</div>
        </div>
        <Button type="primary" size="large" icon={<InboxOutlined />} style={{ height: 52, padding: '0 22px', fontSize: 16 }} disabled={!live.length} onClick={() => setPacking(true)}>
          Mark packed
        </Button>
      </div>

      <div className="pick-list">
        {lines.map((it, k) => {
          const v = views[it.skuId];
          const [aisle, rack, bin] = v.shelf.split('-');
          const done = it.status !== 'OOS' && it.picked >= it.qty;
          return (
            <div key={k} className={`pick-row ${done ? 'done' : ''} ${it.status === 'OOS' ? 'oos' : ''} ${flashSku === it.skuId ? 'flash' : ''}`}>
              <div className="shelf">{aisle}-{rack}-{bin}<small>SHELF</small></div>
              <Thumb src={v.image} size="lg" />
              <div style={{ minWidth: 0 }}>
                <div className="b" style={{ fontSize: 15.5, textDecoration: it.status === 'OOS' ? 'line-through' : undefined }}>{v.name}</div>
                <div className="small muted">{v.local} · <b className="ink2">{v.unit}</b></div>
                <div className="row mt4" style={{ gap: 6 }}>
                  <span className="mono muted"><BarcodeOutlined /> {v.barcode}</span>
                  {it.status === 'OOS' && <Badge tone="red">Out of stock · auto-refunded</Badge>}
                  {it.status === 'SUB' && <Badge tone="purple">Substitute for {views[it.subFor!]?.name}</Badge>}
                </div>
              </div>
              <div className="qty-big">{it.status === 'OOS' ? '–' : `${Math.min(it.picked, it.qty)}/${it.qty}`}<small>{it.status === 'OOS' ? 'removed' : 'picked'}</small></div>
              <div className="row" style={{ gap: 8 }}>
                {it.status !== 'OOS' && !done && (
                  <Button size="large" icon={<StopOutlined />} onClick={() => setOos(it.skuId)} title="Mark out of stock">OOS</Button>
                )}
                {it.status !== 'OOS' && (
                  <button className={`tick ${done ? 'on' : ''}`} onClick={() => !done && pickOne(o.id, it.skuId)} aria-label="Pick one">
                    <CheckOutlined />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="scan-bar">
        <ScanOutlined style={{ fontSize: 22, color: 'var(--g700)' }} />
        <Input
          ref={(el) => { inputRef.current = el?.input ?? null; }}
          autoFocus
          size="large"
          placeholder="Scan a barcode (or type it and press Enter)"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onPressEnter={() => doScan(code)}
          style={{ maxWidth: 380 }}
        />
        <Button size="large" disabled={!next} onClick={() => next && doScan(views[next.skuId].barcode)} icon={<BarcodeOutlined />}>
          Simulate scan: next item
        </Button>
        <div className="grow" />
        {allPicked ? (
          <span className="b" style={{ color: 'var(--g700)' }}>✓ All items picked. Tap “Mark packed”.</span>
        ) : (
          feedback && (
            <span className="b" style={{ color: feedback.ok ? 'var(--g700)' : 'var(--tomato-ink)' }}>
              {feedback.ok ? '✓ ' : '✕ '}{feedback.msg}
            </span>
          )
        )}
      </div>

      {oos && <OosModal order={o} skuId={oos} onClose={() => setOos(undefined)} onDone={(m) => { message.warning(m); setOos(undefined); }} />}
      <PackModal open={packing} order={o} onClose={() => setPacking(false)} />
    </div>
  );
}

function OosModal({ order, skuId, onClose, onDone }: { order: Order; skuId: string; onClose: () => void; onDone: (msg: string) => void }) {
  const views = useSkuViews();
  const stock = useStock();
  const markOutOfStock = useStore((s) => s.markOutOfStock);
  const it = order.items.find((i) => i.skuId === skuId && i.status !== 'OOS')!;
  const v = views[skuId];
  const subs = Object.values(views)
    .filter((x) => x.id !== skuId && x.category === v.category && x.inApp && (stock[x.id]?.available ?? 0) >= it.qty && !order.items.some((i) => i.skuId === x.id))
    .sort((a, b) => Math.abs(a.price - v.price) - Math.abs(b.price - v.price))
    .slice(0, 4);
  const [choice, setChoice] = useState<string>('refund');
  const amount = it.price * it.qty;
  const sub = subs.find((s) => s.id === choice);
  return (
    <Modal
      open
      title={`${v.name} (${v.unit}) is out of stock`}
      onCancel={onClose}
      okText={choice === 'refund' ? `Remove & refund ${inr(amount)}` : 'Use substitute'}
      okButtonProps={{ danger: choice === 'refund' }}
      onOk={() => {
        markOutOfStock(order.id, skuId, choice === 'refund' ? undefined : choice);
        onDone(choice === 'refund' ? `${v.name} removed · ${inr(amount)} auto-refund created` : `Substituted with ${sub?.name}${sub && sub.price < it.price ? ` · ${inr((it.price - sub.price) * it.qty)} difference refunded` : ''}`);
      }}
      width={560}
    >
      <p className="muted">The customer gets a push notification. Refunds for prepaid orders go back to the original payment; for COD, the amount to collect is reduced.</p>
      <Radio.Group value={choice} onChange={(e) => setChoice(e.target.value)} style={{ width: '100%' }}>
        <div className="col gap12">
          <Radio value="refund">
            <b>Remove item and refund {inr(amount)}</b>
            <div className="muted small">{it.qty} × {inr(it.price)} · {order.payment.method === 'COD' ? 'deducted from cash to collect' : `back to ${order.payment.method}`}</div>
          </Radio>
          {subs.map((s) => (
            <Radio key={s.id} value={s.id}>
              <span className="row">
                <Thumb src={s.image} size="sm" />
                <span>
                  <b><SwapOutlined /> Substitute: {s.name}</b> <span className="muted">{s.unit} · {inr(s.price)}</span>
                  <div className="muted xs">{stock[s.id]?.available} available · shelf {s.shelf}{s.price < it.price ? ` · refund ${inr((it.price - s.price) * it.qty)} difference` : s.price > it.price ? ' · price difference absorbed' : ''}</div>
                </span>
              </span>
            </Radio>
          ))}
          {!subs.length && <span className="muted small">No in-stock substitute in {v.category} for this quantity.</span>}
        </div>
      </Radio.Group>
    </Modal>
  );
}

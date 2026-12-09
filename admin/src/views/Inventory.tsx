'use client';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { App, Button, DatePicker, Form, Input, InputNumber, Modal, Popconfirm, Radio, Segmented, Select, Switch, Table, Tabs, Tooltip } from 'antd';
import { DownloadOutlined, PlusOutlined, SearchOutlined, ToolOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { useStore } from '@/lib/store';
import { can } from '@/lib/rbac';
import { dateTime, inr, time } from '@/lib/format';
import { downloadCsv } from '@/lib/csv';
import type { Batch, StockReason } from '@/lib/types';
import { Badge, Kpi, PageHeader, Thumb, useNow, useRole, useSkuViews, useStock } from '@/components/ui';

const REASON: Record<StockReason, { label: string; tone: 'green' | 'red' | 'amber' | 'gray' | 'blue' | 'purple' }> = {
  RECEIVED: { label: 'New stock received', tone: 'green' },
  DAMAGED: { label: 'Damaged', tone: 'red' },
  EXPIRED: { label: 'Expired', tone: 'amber' },
  COUNT_CORRECTION: { label: 'Count correction', tone: 'blue' },
  ORDER_PACKED: { label: 'Order packed', tone: 'gray' },
  RETURNED: { label: 'Customer return', tone: 'purple' },
};

const hrsLeft = (b: Batch, now: number) => (b.sellBy - now) / 3600_000;

export default function Inventory() {
  const params = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') ?? 'stock');
  const [adjust, setAdjust] = useState<{ skuId?: string; reason: StockReason; batchId?: string } | null>(null);
  const stock = useStock();
  const batches = useStore((s) => s.batches);
  const now = useNow();
  const views = useSkuViews();
  const role = useRole();
  const vals = Object.values(stock);
  const expiring = batches.filter((b) => b.qty > 0 && b.sellBy > now && hrsLeft(b, now) < 6);
  const expired = batches.filter((b) => b.qty > 0 && b.sellBy <= now);
  const value = Object.entries(stock).reduce((s, [id, v]) => s + v.onHand * (views[id]?.price ?? 0), 0);

  return (
    <div>
      <PageHeader
        title="Inventory"
        sub="Stock per SKU at the Baner store. Produce is perishable, so every unit belongs to a dated farm batch and is picked first-expiry-first-out."
        actions={can(role, 'editStock') && (
          <>
            <Button icon={<ToolOutlined />} onClick={() => setAdjust({ reason: 'DAMAGED' })}>Adjust stock</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setAdjust({ reason: 'RECEIVED' })}>Receive stock</Button>
          </>
        )}
      />
      <div className="grid4 mb16" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
        <Kpi label="SKUs" value={vals.length} foot={`${vals.filter((v) => v.status === 'in_stock').length} healthy`} />
        <Kpi label="Low stock" value={vals.filter((v) => v.status === 'low').length} tone={vals.some((v) => v.status === 'low') ? 'warn' : undefined} foot="At or below threshold" />
        <Kpi label="Out of stock / hidden" value={vals.filter((v) => v.status === 'out' || v.status === 'hidden').length} tone="bad" foot="Not sellable in the app" />
        <Kpi label="Sell within 6 h" value={expiring.reduce((s, b) => s + b.qty, 0)} unit="units" tone={expiring.length ? 'warn' : undefined} foot={`${expiring.length} batches · ${expired.length} expired on shelf`} />
        <Kpi label="Stock value" value={inr(value)} foot="At selling price" />
      </div>
      <div className="panel tight">
        <Tabs
          activeKey={tab}
          onChange={setTab}
          tabBarStyle={{ padding: '0 18px', marginBottom: 0 }}
          items={[
            { key: 'stock', label: 'Stock by SKU', children: <StockTab onAdjust={(skuId, reason) => setAdjust({ skuId, reason })} /> },
            { key: 'batches', label: <span>Freshness batches {expired.length + expiring.length > 0 && <Badge tone={expired.length ? 'red' : 'amber'}>{expired.length + expiring.length}</Badge>}</span>, children: <BatchTab onAdjust={(skuId, batchId) => setAdjust({ skuId, batchId, reason: 'DAMAGED' })} /> },
            { key: 'history', label: 'Adjustment history', children: <HistoryTab /> },
          ]}
        />
      </div>
      {adjust && <AdjustModal init={adjust} onClose={() => setAdjust(null)} />}
    </div>
  );
}

function StockTab({ onAdjust }: { onAdjust: (skuId: string, r: StockReason) => void }) {
  const stock = useStock();
  const views = useSkuViews();
  const categories = useStore((s) => s.categories);
  const batches = useStore((s) => s.batches);
  const setSkuInApp = useStore((s) => s.setSkuInApp);
  const setThreshold = useStore((s) => s.setThreshold);
  const now = useNow();
  const role = useRole();
  const { message } = App.useApp();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>();
  const [st, setSt] = useState('all');
  const edit = can(role, 'editStock');

  const rows = useMemo(
    () =>
      Object.values(views)
        .filter((v) => (!q || `${v.name} ${v.local} ${v.id} ${v.barcode}`.toLowerCase().includes(q.toLowerCase())) && (!cat || v.category === cat))
        .filter((v) => st === 'all' || (st === 'expiring' ? stock[v.id].expiring > 0 : st === 'out' ? ['out', 'hidden'].includes(stock[v.id].status) : stock[v.id].status === st))
        .sort((a, b) => ['out', 'hidden', 'low', 'in_stock'].indexOf(stock[a.id].status) - ['out', 'hidden', 'low', 'in_stock'].indexOf(stock[b.id].status) || a.shelf.localeCompare(b.shelf)),
    [views, stock, q, cat, st],
  );

  return (
    <div>
      <div className="row wrap" style={{ padding: 14, gap: 10 }}>
        <Input allowClear prefix={<SearchOutlined className="muted" />} placeholder="Search name, SKU, barcode" style={{ width: 260 }} value={q} onChange={(e) => setQ(e.target.value)} />
        <Select allowClear placeholder="Category" style={{ width: 190 }} value={cat} onChange={setCat} options={categories.map((c) => ({ value: c.id, label: c.name }))} />
        <Segmented value={st} onChange={(v) => setSt(String(v))} options={[{ label: 'All', value: 'all' }, { label: 'Low', value: 'low' }, { label: 'Out / hidden', value: 'out' }, { label: 'Expiring', value: 'expiring' }]} />
        <div className="grow" />
        <Button icon={<DownloadOutlined />} onClick={() => downloadCsv(`bagicha-stock-${dayjs(now).format('YYYY-MM-DD')}`, rows.map((v) => ({ sku: v.id, name: v.name, unit: v.unit, shelf: v.shelf, on_hand: stock[v.id].onHand, reserved: stock[v.id].reserved, available: stock[v.id].available, threshold: v.threshold, status: stock[v.id].status, in_app: v.inApp })))}>Export CSV</Button>
      </div>
      <Table
        rowKey="id"
        size="middle"
        dataSource={rows}
        pagination={false}
        expandable={{
          expandedRowRender: (v) => (
            <div style={{ padding: '4px 8px 4px 48px' }}>
              {batches.filter((b) => b.skuId === v.id && b.qty > 0).sort((a, b) => a.sellBy - b.sellBy).map((b) => <BatchLine key={b.id} b={b} now={now} />)}
              {!batches.some((b) => b.skuId === v.id && b.qty > 0) && <span className="muted small">No batches on hand</span>}
            </div>
          ),
        }}
        columns={[
          { title: 'Product', key: 'p', render: (_, v) => <div className="prod-cell"><Thumb src={v.image} /><div><div className="nm">{v.name} <span className="muted small">· {v.unit}</span></div><div className="sub">{v.local} · {v.id} · shelf <b>{v.shelf}</b></div></div></div> },
          { title: 'On hand', key: 'oh', align: 'right', render: (_, v) => <span className="num b">{stock[v.id].onHand}</span> },
          {
            title: 'Reserved',
            key: 'rs',
            align: 'right',
            render: (_, v) => <Tooltip title={`${v.inCarts} in customer carts · ${stock[v.id].reserved - v.inCarts} in open orders`}><span className="num muted" style={{ borderBottom: '1px dotted var(--muted)' }}>{stock[v.id].reserved}</span></Tooltip>,
          },
          {
            title: 'Available',
            key: 'av',
            render: (_, v) => {
              const s = stock[v.id];
              const pct = Math.min(100, (s.available / Math.max(1, v.threshold * 4)) * 100);
              return <div className="row"><b className="num" style={{ width: 28, textAlign: 'right' }}>{s.available}</b><div className="stock-bar"><div style={{ width: `${pct}%`, background: s.status === 'low' ? 'var(--amber)' : s.status === 'in_stock' ? 'var(--g600)' : 'var(--tomato)' }} /></div></div>;
            },
          },
          { title: 'Low at', key: 'th', render: (_, v) => edit ? <InputNumber size="small" min={0} value={v.threshold} onChange={(n) => n !== null && setThreshold(v.id, n)} style={{ width: 64 }} /> : v.threshold },
          { title: 'Expiring', key: 'ex', align: 'right', render: (_, v) => stock[v.id].expiring ? <Badge tone="amber">{stock[v.id].expiring} in 6 h</Badge> : <span className="muted">–</span> },
          { title: 'Status', key: 'st', render: (_, v) => <StockBadge status={stock[v.id].status} /> },
          {
            title: 'In app',
            key: 'app',
            render: (_, v) => (
              <Tooltip title={v.inApp ? 'Visible in the customer app. Turn off to mark out of stock.' : 'Hidden from the customer app'}>
                <Switch size="small" checked={v.inApp} disabled={!edit} onChange={(on) => { setSkuInApp(v.id, on); message.info(on ? `${v.name} is back in the app` : `${v.name} marked out of stock and hidden from the app`); }} />
              </Tooltip>
            ),
          },
          { title: '', key: 'a', render: (_, v) => edit && <Button size="small" onClick={() => onAdjust(v.id, 'RECEIVED')}>Adjust</Button> },
        ]}
      />
    </div>
  );
}

export function StockBadge({ status }: { status: 'in_stock' | 'low' | 'out' | 'hidden' }) {
  const m = { in_stock: ['green', 'In stock'], low: ['amber', 'Low stock'], out: ['red', 'Out of stock'], hidden: ['red', 'Hidden in app'] } as const;
  return <Badge tone={m[status][0]} dot>{m[status][1]}</Badge>;
}

function BatchLine({ b, now }: { b: Batch; now: number }) {
  const h = hrsLeft(b, now);
  return (
    <div className="row small" style={{ padding: '5px 0', gap: 14 }}>
      <span className="mono">{b.id}</span>
      <span style={{ width: 170 }}>{b.farm}</span>
      <span className="muted" style={{ width: 160 }}>harvested {dateTime(b.harvestedAt)}</span>
      <b className="num" style={{ width: 50 }}>{b.qty} u</b>
      <FreshTag h={h} />
    </div>
  );
}

function FreshTag({ h }: { h: number }) {
  if (h <= 0) return <Badge tone="red" dot>Expired {Math.abs(h) < 1 ? `${Math.round(-h * 60)} min` : `${Math.round(-h)} h`} ago</Badge>;
  if (h < 6) return <Badge tone="amber" dot>Sell within {h < 1 ? `${Math.round(h * 60)} min` : `${h.toFixed(1)} h`}</Badge>;
  return <Badge tone="green" dot>{h > 48 ? `${Math.round(h / 24)} days` : `${Math.round(h)} h`} left</Badge>;
}

function BatchTab({ onAdjust }: { onAdjust: (skuId: string, batchId: string) => void }) {
  const batches = useStore((s) => s.batches);
  const writeOff = useStore((s) => s.writeOffBatch);
  const views = useSkuViews();
  const now = useNow();
  const role = useRole();
  const { message } = App.useApp();
  const [only, setOnly] = useState('all');
  const rows = batches
    .filter((b) => b.qty > 0)
    .filter((b) => only === 'all' || (only === 'soon' ? hrsLeft(b, now) < 6 : hrsLeft(b, now) <= 0))
    .sort((a, b) => a.sellBy - b.sellBy);
  return (
    <div>
      <div className="row" style={{ padding: 14 }}>
        <Segmented value={only} onChange={(v) => setOnly(String(v))} options={[{ label: 'All batches', value: 'all' }, { label: 'Sell within 6 h', value: 'soon' }, { label: 'Expired', value: 'expired' }]} />
        <span className="muted small">Sorted by sell-by. Pickers are sent to the oldest batch first.</span>
      </div>
      <Table
        rowKey="id"
        size="middle"
        dataSource={rows}
        pagination={{ pageSize: 15, showSizeChanger: false }}
        rowClassName={(b) => (hrsLeft(b, now) <= 0 ? 'err-row' : '')}
        columns={[
          { title: 'Batch', dataIndex: 'id', render: (v) => <span className="mono">{v}</span> },
          { title: 'Product', key: 'p', render: (_, b) => <div className="prod-cell"><Thumb src={views[b.skuId]?.image} size="sm" /><div><div className="nm">{views[b.skuId]?.name}</div><div className="sub">{views[b.skuId]?.unit}</div></div></div> },
          { title: 'Farm', dataIndex: 'farm' },
          { title: 'Harvested', dataIndex: 'harvestedAt', render: (v) => dateTime(v) },
          { title: 'Received', dataIndex: 'receivedAt', render: (v) => time(v) },
          { title: 'Qty', dataIndex: 'qty', align: 'right', render: (v) => <b className="num">{v}</b> },
          {
            title: 'Sell by',
            key: 'sb',
            render: (_, b) => {
              const life = b.sellBy - b.harvestedAt;
              const left = Math.max(0, Math.min(1, (b.sellBy - now) / life));
              const h = hrsLeft(b, now);
              return (
                <div style={{ width: 200 }}>
                  <div className="row-sb small"><span>{dateTime(b.sellBy)}</span><FreshTag h={h} /></div>
                  <div className="fresh-bar mt4"><div style={{ width: `${left * 100}%`, background: h <= 0 ? 'var(--tomato)' : h < 6 ? 'var(--amber)' : 'var(--g600)' }} /></div>
                </div>
              );
            },
          },
          {
            title: '',
            key: 'a',
            render: (_, b) =>
              can(role, 'editStock') && (
                <div className="row" style={{ gap: 6 }}>
                  {hrsLeft(b, now) <= 0 ? (
                    <Popconfirm title={`Write off ${b.qty} units as expired?`} onConfirm={() => { writeOff(b.id, 'EXPIRED'); message.success('Batch written off as wastage'); }}>
                      <Button size="small" danger>Write off</Button>
                    </Popconfirm>
                  ) : (
                    <Button size="small" onClick={() => onAdjust(b.skuId, b.id)}>Adjust</Button>
                  )}
                </div>
              ),
          },
        ]}
      />
    </div>
  );
}

function HistoryTab() {
  const moves = useStore((s) => s.stockMoves);
  const views = useSkuViews();
  const now = useNow();
  const [reason, setReason] = useState<StockReason | undefined>();
  const rows = moves.filter((m) => !reason || m.reason === reason);
  return (
    <div>
      <div className="row" style={{ padding: 14 }}>
        <Select allowClear placeholder="Reason" style={{ width: 210 }} value={reason} onChange={setReason} options={(Object.keys(REASON) as StockReason[]).map((r) => ({ value: r, label: REASON[r].label }))} />
        <div className="grow" />
        <Button icon={<DownloadOutlined />} onClick={() => downloadCsv(`bagicha-stock-moves-${dayjs(now).format('YYYY-MM-DD')}`, rows.map((m) => ({ at: dateTime(m.at), sku: m.skuId, delta: m.delta, reason: m.reason, batch: m.batchId, by: m.by, note: m.note ?? m.orderId })))}>Export CSV</Button>
      </div>
      <Table
        rowKey="id"
        size="small"
        dataSource={rows}
        pagination={{ pageSize: 20, showSizeChanger: false }}
        columns={[
          { title: 'When', dataIndex: 'at', render: (v) => dateTime(v), width: 150 },
          { title: 'Product', key: 'p', render: (_, m) => <div className="prod-cell"><Thumb src={views[m.skuId]?.image} size="sm" /><span className="nm">{views[m.skuId]?.name} <span className="muted small">{views[m.skuId]?.unit}</span></span></div> },
          { title: 'Change', dataIndex: 'delta', align: 'right', render: (v) => <b className="num" style={{ color: v > 0 ? 'var(--g700)' : 'var(--tomato-ink)' }}>{v > 0 ? `+${v}` : v}</b> },
          { title: 'Reason', dataIndex: 'reason', render: (r: StockReason) => <Badge tone={REASON[r].tone}>{REASON[r].label}</Badge> },
          { title: 'Batch', dataIndex: 'batchId', render: (v) => <span className="mono muted">{v ?? '–'}</span> },
          { title: 'By', dataIndex: 'by' },
          { title: 'Note', key: 'n', render: (_, m) => <span className="muted">{m.note ?? (m.orderId ? `Order ${m.orderId}` : '')}</span> },
        ]}
      />
    </div>
  );
}

function AdjustModal({ init, onClose }: { init: { skuId?: string; reason: StockReason; batchId?: string }; onClose: () => void }) {
  const views = useSkuViews();
  const batches = useStore((s) => s.batches);
  const adjust = useStore((s) => s.adjustStock);
  const now = useNow();
  const { message } = App.useApp();
  const [skuId, setSkuId] = useState(init.skuId);
  const [reason, setReason] = useState<StockReason>(init.reason);
  const [qty, setQty] = useState<number | null>(init.reason === 'RECEIVED' ? 20 : 1);
  const [batchId, setBatchId] = useState(init.batchId);
  const [farm, setFarm] = useState<string>();
  const [harvest, setHarvest] = useState<Dayjs>(dayjs(now).subtract(2, 'hour'));
  const [note, setNote] = useState('');
  const v = skuId ? views[skuId] : undefined;
  const skuBatches = batches.filter((b) => b.skuId === skuId && b.qty > 0);
  const sellBy = v ? harvest.valueOf() + v.product.shelfLifeHrs * 3600_000 : 0;
  return (
    <Modal
      open
      title="Stock adjustment"
      onCancel={onClose}
      okText="Save adjustment"
      okButtonProps={{ disabled: !skuId || !qty }}
      onOk={() => {
        adjust({ skuId: skuId!, reason, qty: qty!, note: note || undefined, farm, harvestedAt: harvest.valueOf(), batchId: reason === 'RECEIVED' ? undefined : batchId });
        message.success(`${v?.name}: ${reason === 'RECEIVED' ? '+' : reason === 'COUNT_CORRECTION' && qty! > 0 ? '+' : '−'}${Math.abs(qty!)} logged as ${REASON[reason].label.toLowerCase()}`);
        onClose();
      }}
      width={560}
    >
      <Form layout="vertical" requiredMark={false}>
        <Form.Item label="SKU">
          <Select showSearch={{ optionFilterProp: 'label' }} value={skuId} onChange={(id) => { setSkuId(id); setBatchId(undefined); setFarm(views[id].farm); }} placeholder="Choose a product" options={Object.values(views).map((x) => ({ value: x.id, label: `${x.name} · ${x.unit}` }))} />
        </Form.Item>
        <Form.Item label="Reason">
          <Radio.Group value={reason} onChange={(e) => setReason(e.target.value)} optionType="button" options={(['RECEIVED', 'DAMAGED', 'EXPIRED', 'COUNT_CORRECTION'] as StockReason[]).map((r) => ({ value: r, label: REASON[r].label }))} />
        </Form.Item>
        <div className="grid2" style={{ gap: 12 }}>
          <Form.Item label={reason === 'COUNT_CORRECTION' ? 'Change (+ / −)' : 'Quantity (units)'}>
            <InputNumber style={{ width: '100%' }} value={qty} onChange={setQty} min={reason === 'COUNT_CORRECTION' ? -999 : 1} />
          </Form.Item>
          {reason === 'RECEIVED' ? (
            <Form.Item label="Source farm">
              <Input value={farm ?? v?.farm} onChange={(e) => setFarm(e.target.value)} />
            </Form.Item>
          ) : (
            <Form.Item label="Batch">
              <Select allowClear placeholder="Oldest first" value={batchId} onChange={setBatchId} options={skuBatches.map((b) => ({ value: b.id, label: `${b.id} · ${b.qty} u · sell by ${time(b.sellBy)}` }))} />
            </Form.Item>
          )}
        </div>
        {reason === 'RECEIVED' && (
          <Form.Item label="Harvested at" extra={v && `Sell-by set to ${dateTime(sellBy)} (${v.product.shelfLifeHrs} h shelf life)`}>
            <DatePicker showTime={{ format: 'h:mm a' }} format="D MMM, h:mm a" value={harvest} onChange={(d) => d && setHarvest(d)} style={{ width: '100%' }} />
          </Form.Item>
        )}
        <Form.Item label="Note">
          <Input placeholder={reason === 'RECEIVED' ? 'GRN / crate number' : 'What happened?'} value={note} onChange={(e) => setNote(e.target.value)} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

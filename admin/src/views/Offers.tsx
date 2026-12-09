'use client';
import { useState } from 'react';
import { App, Button, DatePicker, Form, Input, InputNumber, Modal, Progress, Radio, Select, Switch, Table, Tabs } from 'antd';
import { ArrowDownOutlined, ArrowUpOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useStore } from '@/lib/store';
import { date, inr } from '@/lib/format';
import type { Banner, Coupon } from '@/lib/types';
import { Badge, PageHeader, useNow } from '@/components/ui';

export default function Offers() {
  return (
    <div>
      <PageHeader title="Offers & banners" sub="Coupons and the home-screen banners in the customer app." />
      <div className="panel tight">
        <Tabs tabBarStyle={{ padding: '0 18px', marginBottom: 0 }} items={[{ key: 'c', label: 'Coupons', children: <Coupons /> }, { key: 'b', label: 'Home banners', children: <Banners /> }]} />
      </div>
    </div>
  );
}

function couponState(c: Coupon, now: number) {
  if (!c.active) return { tone: 'gray' as const, label: 'Off' };
  if (now < c.validFrom) return { tone: 'blue' as const, label: 'Scheduled' };
  if (now > c.validTo) return { tone: 'gray' as const, label: 'Expired' };
  return { tone: 'green' as const, label: 'Live' };
}

function Coupons() {
  const coupons = useStore((s) => s.coupons);
  const save = useStore((s) => s.saveCoupon);
  const now = useNow();
  const { message } = App.useApp();
  const [edit, setEdit] = useState<Coupon | 'new' | null>(null);
  return (
    <div>
      <div className="row" style={{ padding: 14 }}>
        <span className="muted small">Coupons apply at checkout in the customer app. One coupon per order.</span>
        <div className="grow" />
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setEdit('new')}>New coupon</Button>
      </div>
      <Table
        rowKey="code"
        dataSource={coupons}
        pagination={false}
        columns={[
          { title: 'Code', dataIndex: 'code', render: (v, c) => <div><span className="mono b" style={{ fontSize: 13.5, background: 'var(--g50)', border: '1px dashed var(--g300)', padding: '2px 8px', borderRadius: 6 }}>{v}</span><div className="small mt4">{c.title}</div></div> },
          { title: 'Discount', key: 'd', render: (_, c) => (c.kind === 'flat' ? `${inr(c.value)} off` : `${c.value}% off${c.maxOff ? ` up to ${inr(c.maxOff)}` : ''}`) },
          { title: 'Min order', dataIndex: 'minOrder', render: (v) => (v ? inr(v) : 'None') },
          { title: 'Validity', key: 'v', render: (_, c) => <span className="small">{date(c.validFrom)} – {date(c.validTo)}</span> },
          { title: 'Used', key: 'u', render: (_, c) => <div style={{ width: 130 }}><b className="num">{c.usageCount.toLocaleString('en-IN')}</b>{c.usageLimit ? <span className="muted"> / {c.usageLimit}</span> : <span className="muted"> times</span>}{c.usageLimit && <Progress percent={Math.round((c.usageCount / c.usageLimit) * 100)} size="small" showInfo={false} strokeColor="#0F6B43" />}</div> },
          { title: 'Who', key: 'w', render: (_, c) => (c.newUsersOnly ? <Badge tone="purple">New users</Badge> : <Badge tone="gray">Everyone</Badge>) },
          { title: 'Status', key: 's', render: (_, c) => { const s = couponState(c, now); return <Badge tone={s.tone} dot>{s.label}</Badge>; } },
          { title: 'On', key: 'on', render: (_, c) => <Switch size="small" checked={c.active} onChange={(active) => { save({ ...c, active }); message.info(`${c.code} ${active ? 'switched on' : 'switched off'}`); }} /> },
          { title: '', key: 'e', render: (_, c) => <Button size="small" icon={<EditOutlined />} onClick={() => setEdit(c)}>Edit</Button> },
        ]}
      />
      {edit && <CouponModal coupon={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function CouponModal({ coupon, onClose }: { coupon?: Coupon; onClose: () => void }) {
  const save = useStore((s) => s.saveCoupon);
  const coupons = useStore((s) => s.coupons);
  const now = useNow();
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const kind = Form.useWatch('kind', form);
  return (
    <Modal open title={coupon ? `Edit ${coupon.code}` : 'New coupon'} onCancel={onClose} okText="Save coupon" onOk={() => form.submit()} width={560}>
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={coupon ? { ...coupon, range: [dayjs(coupon.validFrom), dayjs(coupon.validTo)] } : { kind: 'flat', value: 50, minOrder: 199, newUsersOnly: false, active: true, range: [dayjs(now), dayjs(now).add(30, 'day')] }}
        onFinish={(v) => {
          const c: Coupon = { code: v.code.toUpperCase(), title: v.title, kind: v.kind, value: v.value, maxOff: v.kind === 'percent' ? v.maxOff : undefined, minOrder: v.minOrder ?? 0, validFrom: v.range[0].valueOf(), validTo: v.range[1].valueOf(), usageCount: coupon?.usageCount ?? 0, usageLimit: v.usageLimit || undefined, newUsersOnly: v.newUsersOnly, active: v.active };
          save(c);
          message.success(`Coupon ${c.code} saved`);
          onClose();
        }}
      >
        <div className="grid2" style={{ gap: 12 }}>
          <Form.Item name="code" label="Code" rules={[{ required: true }, { pattern: /^[A-Za-z0-9]{4,16}$/, message: '4–16 letters or digits' }, { validator: async (_, v) => { if (!coupon && coupons.some((c) => c.code === String(v).toUpperCase())) throw new Error('Code already exists'); } }]}>
            <Input disabled={!!coupon} style={{ textTransform: 'uppercase' }} placeholder="MONSOON40" />
          </Form.Item>
          <Form.Item name="title" label="Title shown in app" rules={[{ required: true }]}><Input placeholder="₹40 off this monsoon" /></Form.Item>
        </div>
        <Form.Item name="kind" label="Type"><Radio.Group optionType="button" options={[{ value: 'flat', label: 'Flat ₹ off' }, { value: 'percent', label: '% off' }]} /></Form.Item>
        <div className="grid2" style={{ gap: 12 }}>
          <Form.Item name="value" label={kind === 'percent' ? 'Percent' : 'Amount'} rules={[{ required: true }]}><InputNumber min={1} prefix={kind === 'percent' ? undefined : '₹'} suffix={kind === 'percent' ? '%' : undefined} style={{ width: '100%' }} /></Form.Item>
          {kind === 'percent' ? <Form.Item name="maxOff" label="Max discount"><InputNumber min={1} prefix="₹" style={{ width: '100%' }} /></Form.Item> : <div />}
          <Form.Item name="minOrder" label="Minimum order"><InputNumber min={0} prefix="₹" style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="usageLimit" label="Total usage limit"><InputNumber min={1} placeholder="Unlimited" style={{ width: '100%' }} /></Form.Item>
        </div>
        <Form.Item name="range" label="Valid" rules={[{ required: true }]}><DatePicker.RangePicker style={{ width: '100%' }} /></Form.Item>
        <div className="row gap20">
          <Form.Item name="newUsersOnly" label="New users only" valuePropName="checked"><Switch /></Form.Item>
          <Form.Item name="active" label="Switched on" valuePropName="checked"><Switch /></Form.Item>
        </div>
      </Form>
    </Modal>
  );
}

const BANNER_IMAGES = ['/banner.webp', ...['mango', 'milk', 'pomegranate', 'spinach', 'broccoli', 'honey', 'eggs'].map((n) => `/products/${n}.webp`)];

function Banners() {
  const banners = useStore((s) => s.banners);
  const save = useStore((s) => s.saveBanner);
  const move = useStore((s) => s.moveBanner);
  const { message } = App.useApp();
  const [edit, setEdit] = useState<Banner | 'new' | null>(null);
  const list = [...banners].sort((a, b) => a.order - b.order);
  return (
    <div style={{ padding: 18 }}>
      <div className="row mb12">
        <span className="muted small">Banners rotate on the customer app home screen in this order.</span>
        <div className="grow" />
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setEdit('new')}>New banner</Button>
      </div>
      {list.map((b, i) => (
        <div key={b.id} className="banner-card">
          <div className="banner-prev">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={b.image} alt="" className={b.image === '/banner.webp' ? 'full' : ''} />
            <b>{b.title}</b>
          </div>
          <div>
            <div className="row"><span className="queue-pos">{b.order}</span><b>{b.title}</b>{b.active ? <Badge tone="green" dot>Showing</Badge> : <Badge tone="gray" dot>Hidden</Badge>}</div>
            <div className="muted small mt4">{b.subtitle}</div>
            <div className="small mt4">Opens <span className="mono">{b.link}</span> · {date(b.startsAt)} – {date(b.endsAt)} · {b.clicks.toLocaleString('en-IN')} taps</div>
          </div>
          <div className="row">
            <Button size="small" icon={<ArrowUpOutlined />} disabled={i === 0} onClick={() => move(b.id, -1)} />
            <Button size="small" icon={<ArrowDownOutlined />} disabled={i === list.length - 1} onClick={() => move(b.id, 1)} />
            <Switch size="small" checked={b.active} onChange={(active) => { save({ ...b, active }); message.info(`${b.title} ${active ? 'shown' : 'hidden'}`); }} />
            <Button size="small" icon={<EditOutlined />} onClick={() => setEdit(b)}>Edit</Button>
          </div>
        </div>
      ))}
      {edit && <BannerModal banner={edit === 'new' ? undefined : edit} next={list.length + 1} onClose={() => setEdit(null)} />}
    </div>
  );
}

function BannerModal({ banner, next, onClose }: { banner?: Banner; next: number; onClose: () => void }) {
  const save = useStore((s) => s.saveBanner);
  const now = useNow();
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const image = Form.useWatch('image', form);
  const title = Form.useWatch('title', form);
  return (
    <Modal open title={banner ? 'Edit banner' : 'New banner'} onCancel={onClose} okText="Save banner" onOk={() => form.submit()} width={600}>
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={banner ? { ...banner, range: [dayjs(banner.startsAt), dayjs(banner.endsAt)] } : { image: BANNER_IMAGES[1], active: true, link: 'collection/', range: [dayjs(now), dayjs(now).add(14, 'day')] }}
        onFinish={(v) => {
          save({ id: banner?.id ?? `BN${Date.now() % 10000}`, title: v.title, subtitle: v.subtitle ?? '', image: v.image, link: v.link, order: banner?.order ?? next, active: v.active, startsAt: v.range[0].valueOf(), endsAt: v.range[1].valueOf(), clicks: banner?.clicks ?? 0 });
          message.success('Banner saved');
          onClose();
        }}
      >
        <div className="banner-prev mb12" style={{ height: 120 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="" className={image === '/banner.webp' ? 'full' : ''} style={image === '/banner.webp' ? undefined : { height: 110, width: 110 }} />
          <b style={{ fontSize: 16, maxWidth: 260 }}>{title || 'Banner title'}</b>
        </div>
        <Form.Item name="title" label="Title" rules={[{ required: true }]}><Input /></Form.Item>
        <Form.Item name="subtitle" label="Subtitle"><Input /></Form.Item>
        <div className="grid2" style={{ gap: 12 }}>
          <Form.Item name="image" label="Image"><Select options={BANNER_IMAGES.map((s) => ({ value: s, label: s.split('/').pop() }))} /></Form.Item>
          <Form.Item name="link" label="Opens (deep link)" rules={[{ required: true }]}><Input prefix="bagicha://" /></Form.Item>
        </div>
        <Form.Item name="range" label="Schedule"><DatePicker.RangePicker style={{ width: '100%' }} /></Form.Item>
        <Form.Item name="active" label="Show in app" valuePropName="checked"><Switch /></Form.Item>
      </Form>
    </Modal>
  );
}

'use client';
import { useMemo, useState } from 'react';
import { App, Button, Form, Input, InputNumber, Segmented, Slider, Switch, TimePicker } from 'antd';
import { PauseCircleFilled, PlayCircleFilled, ReloadOutlined, SaveOutlined, AimOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useStore } from '@/lib/store';
import { can } from '@/lib/rbac';
import { circlePolygon, pointInPolygon, polygonAreaKm2 } from '@/lib/geo';
import { computeBill } from '@/lib/biz';
import { ago, inr, time } from '@/lib/format';
import { STORE } from '@/mock/data';
import type { Pt, StoreSettings } from '@/lib/types';
import { PageHeader, Panel, useNow, useRole } from '@/components/ui';
import StoreMap from '@/components/StoreMap';

export default function Settings() {
  const settings = useStore((s) => s.settings);
  const setPaused = useStore((s) => s.setPaused);
  const update = useStore((s) => s.updateSettings);
  const customers = useStore((s) => s.customers);
  const riders = useStore((s) => s.riders);
  const role = useRole();
  const now = useNow();
  const { message } = App.useApp();
  const [reason, setReason] = useState('');
  const [poly, setPoly] = useState<Pt[]>(settings.polygon);
  const [radius, setRadius] = useState(settings.radiusKm);
  const [form] = Form.useForm();
  const editable = can(role, 'pause');

  const addrs = customers.flatMap((c) => c.addresses);
  const covered = useMemo(() => addrs.filter((a) => pointInPolygon(a.pos, poly)).length, [addrs, poly]);
  const dirty = JSON.stringify(poly) !== JSON.stringify(settings.polygon) || radius !== settings.radiusKm;

  const v = Form.useWatch([], form) as Partial<StoreSettings> | undefined;
  const preview = (sub: number) => computeBill([{ qty: 1, price: sub, mrp: sub }], { freeAbove: v?.freeAbove ?? settings.freeAbove, deliveryFee: v?.deliveryFee ?? settings.deliveryFee, handling: v?.handling ?? settings.handling }, sub >= 299 ? 'FRESH50' : undefined);

  return (
    <div>
      <PageHeader title="Store & delivery zone" sub={`${STORE.name} · ${STORE.address}`} />

      <div className={`pause-card ${settings.paused ? 'on' : ''}`}>
        {settings.paused ? <PauseCircleFilled style={{ fontSize: 40, color: 'var(--tomato)' }} /> : <PlayCircleFilled style={{ fontSize: 40, color: 'var(--g700)' }} />}
        <div className="grow">
          <div style={{ fontSize: 18, fontWeight: 800 }}>{settings.paused ? 'New orders are paused' : 'Store is live and taking orders'}</div>
          <div className="muted small">
            {settings.paused
              ? `Paused ${ago(settings.pausedAt ?? now, now)} at ${time(settings.pausedAt ?? now)}${settings.pauseReason ? ` · ${settings.pauseReason}` : ''}. Customers see “Store is busy, back in a few minutes”. Orders already placed keep moving.`
              : 'Pause during overload (rider shortage, rain, stock count) so the 14-minute promise is not broken. Orders already placed are not affected.'}
          </div>
          {!settings.paused && editable && <Input className="mt8" style={{ maxWidth: 380 }} placeholder="Reason (optional), e.g. Heavy rain, 6 riders short" value={reason} onChange={(e) => setReason(e.target.value)} />}
        </div>
        <div className="col" style={{ alignItems: 'flex-end', gap: 10 }}>
          <div className="row">
            <span className="small sb">Shown ETA</span>
            <Segmented disabled={!editable} value={settings.etaBoost} onChange={(x) => { update({ etaBoost: Number(x) }); message.info(`Customers now see ${settings.etaMin + Number(x)} min`); }} options={[0, 5, 10, 15].map((n) => ({ value: n, label: n ? `+${n} min` : `${settings.etaMin} min` }))} />
          </div>
          <div className="row">
            <b style={{ color: settings.paused ? 'var(--tomato-ink)' : 'var(--g700)' }}>Pause new orders</b>
            <Switch
              disabled={!editable}
              checked={settings.paused}
              style={{ background: settings.paused ? 'var(--tomato)' : undefined }}
              onChange={(p) => {
                setPaused(p, reason || undefined);
                setReason('');
                if (p) message.warning('New orders paused. The store status is now Paused.');
                else message.success('Store is live again');
              }}
            />
          </div>
        </div>
      </div>

      <div className="grid2 mt16" style={{ gridTemplateColumns: 'minmax(0, 1.45fr) minmax(0, 1fr)', alignItems: 'start' }}>
        <Panel
          title="Delivery zone"
          sub="Drag the lime points to reshape the zone. Click a + to add a point; double-click a point to remove it."
          extra={editable && (
            <div className="row">
              <Button disabled={!dirty} onClick={() => { setPoly(settings.polygon); setRadius(settings.radiusKm); }}>Discard</Button>
              <Button type="primary" icon={<SaveOutlined />} disabled={!dirty} onClick={() => { update({ polygon: poly, radiusKm: radius }); message.success(`Delivery zone saved · ${polygonAreaKm2(poly).toFixed(1)} km² · ${covered}/${addrs.length} saved addresses covered`); }}>Save zone</Button>
            </div>
          )}
        >
          <StoreMap now={now} polygon={poly} riders={riders} editable={editable} onPolygonChange={setPoly} radiusKm={radius} />
          <div className="row wrap mt12" style={{ gap: 16 }}>
            <div style={{ width: 280 }}>
              <div className="small sb">Delivery radius: {radius.toFixed(1)} km</div>
              <Slider min={1} max={4} step={0.1} value={radius} onChange={setRadius} disabled={!editable} tooltip={{ formatter: (x) => `${x} km` }} />
            </div>
            <Button icon={<AimOutlined />} disabled={!editable} onClick={() => setPoly(circlePolygon(radius))}>Redraw zone from radius</Button>
            <Button icon={<ReloadOutlined />} disabled={!editable} onClick={() => setPoly(settings.polygon)}>Undo edits</Button>
            <div className="grow" />
            <div className="small" style={{ textAlign: 'right' }}>
              <div><b>{polygonAreaKm2(poly).toFixed(1)} km²</b> · {poly.length} points</div>
              <div className="muted">{covered} of {addrs.length} saved customer addresses inside</div>
            </div>
          </div>
        </Panel>

        <Panel title="Store rules" sub="Shown in the customer app and applied at checkout">
          <Form
            form={form}
            layout="vertical"
            disabled={!editable}
            initialValues={{ ...settings, hours: [dayjs(settings.hoursOpen, 'HH:mm'), dayjs(settings.hoursClose, 'HH:mm')] }}
            onFinish={(vals) => {
              const [o, c] = vals.hours as [dayjs.Dayjs, dayjs.Dayjs];
              update({ hoursOpen: o.format('HH:mm'), hoursClose: c.format('HH:mm'), etaMin: vals.etaMin, minOrder: vals.minOrder, deliveryFee: vals.deliveryFee, freeAbove: vals.freeAbove, handling: vals.handling, acceptTimeoutSec: vals.acceptTimeoutSec, pickTargetSec: vals.pickTargetSec });
              message.success('Store rules saved. New orders use them from now.');
            }}
          >
            <Form.Item name="hours" label="Operating hours"><TimePicker.RangePicker format="h:mm a" use12Hours minuteStep={15} style={{ width: '100%' }} /></Form.Item>
            <div className="grid2" style={{ gap: 12 }}>
              <Form.Item name="etaMin" label="Promised ETA"><InputNumber min={5} max={60} suffix="min" style={{ width: '100%' }} /></Form.Item>
              <Form.Item name="minOrder" label="Minimum order value"><InputNumber min={0} prefix="₹" style={{ width: '100%' }} /></Form.Item>
              <Form.Item name="deliveryFee" label="Delivery fee"><InputNumber min={0} prefix="₹" style={{ width: '100%' }} /></Form.Item>
              <Form.Item name="freeAbove" label="Free delivery above"><InputNumber min={0} prefix="₹" style={{ width: '100%' }} /></Form.Item>
              <Form.Item name="handling" label="Handling charge"><InputNumber min={0} prefix="₹" style={{ width: '100%' }} /></Form.Item>
              <Form.Item name="acceptTimeoutSec" label="Rider accept window"><InputNumber min={10} max={120} suffix="sec" style={{ width: '100%' }} /></Form.Item>
              <Form.Item name="pickTargetSec" label="Pick & pack target"><InputNumber min={30} max={600} suffix="sec" style={{ width: '100%' }} /></Form.Item>
            </div>
            <div className="panel" style={{ background: 'var(--cream)', padding: '12px 14px' }}>
              <div className="small sb mb8">Checkout preview</div>
              {[149, 249, 349].map((sub) => {
                const b = preview(sub);
                return (
                  <div key={sub} className="row-sb small" style={{ padding: '3px 0' }}>
                    <span>Cart {inr(sub)}</span>
                    <span className="muted">delivery {b.delivery ? inr(b.delivery) : 'free'} · handling {inr(b.handling)}{b.coupon ? ` · FRESH50 −${inr(b.coupon)}` : ''}</span>
                    <b className="num">{inr(b.total)}</b>
                  </div>
                );
              })}
            </div>
            {editable && <Button type="primary" htmlType="submit" block className="mt16" icon={<SaveOutlined />}>Save store rules</Button>}
          </Form>
        </Panel>
      </div>
    </div>
  );
}

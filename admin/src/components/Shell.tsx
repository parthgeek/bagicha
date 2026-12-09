'use client';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { App, Badge as AntBadge, Button, Dropdown, Input, Popover, Segmented, Select, Switch, Tooltip } from 'antd';
import {
  AppstoreOutlined, BarChartOutlined, BellOutlined, CarOutlined, CustomerServiceOutlined, DatabaseOutlined, DownOutlined,
  ExperimentOutlined, GiftOutlined, InboxOutlined, LogoutOutlined, MenuFoldOutlined, MenuUnfoldOutlined, MutedOutlined,
  PlusOutlined, ProfileOutlined, SettingOutlined, ShopOutlined, SoundOutlined, TagsOutlined, TeamOutlined, UserOutlined,
  WalletOutlined, WarningOutlined, ClockCircleOutlined, DollarOutlined, ThunderboltOutlined,
} from '@ant-design/icons';
import { useStore } from '@/lib/store';
import { useUi } from '@/lib/ui-store';
import { ACCESS, ROLE_HOME, ROLE_LABEL, can, navKeyFor, type NavKey } from '@/lib/rbac';
import { ago, time } from '@/lib/format';
import { bus } from '@/lib/bus';
import { chime } from '@/lib/sound';
import { DEMO_USERS, STORES } from '@/mock/data';
import type { Role } from '@/lib/types';
import { BrandMark, Avatar } from './ui';
import OrderDrawer from './OrderDrawer';
import CustomerDrawer from './CustomerDrawer';

const NAV: { group: string; items: { key: NavKey; label: string; icon: ReactNode }[] }[] = [
  {
    group: 'Operations',
    items: [
      { key: 'dashboard', label: 'Live dashboard', icon: <AppstoreOutlined /> },
      { key: 'orders', label: 'Orders', icon: <ProfileOutlined /> },
      { key: 'packing', label: 'Packing station', icon: <InboxOutlined /> },
      { key: 'dispatch', label: 'Dispatch & riders', icon: <CarOutlined /> },
      { key: 'inventory', label: 'Inventory', icon: <DatabaseOutlined /> },
    ],
  },
  {
    group: 'Catalog & growth',
    items: [
      { key: 'catalog', label: 'Catalog & pricing', icon: <TagsOutlined /> },
      { key: 'offers', label: 'Offers & banners', icon: <GiftOutlined /> },
    ],
  },
  {
    group: 'Customers',
    items: [
      { key: 'customers', label: 'Customers', icon: <UserOutlined /> },
      { key: 'support', label: 'Support inbox', icon: <CustomerServiceOutlined /> },
    ],
  },
  {
    group: 'Money',
    items: [
      { key: 'payments', label: 'Payments & refunds', icon: <WalletOutlined /> },
      { key: 'reports', label: 'Reports', icon: <BarChartOutlined /> },
    ],
  },
  {
    group: 'Admin',
    items: [
      { key: 'settings', label: 'Store & zone', icon: <SettingOutlined /> },
      { key: 'team', label: 'Team & roles', icon: <TeamOutlined /> },
    ],
  },
];

export default function Shell({ children }: { children: ReactNode }) {
  const booted = useStore((s) => s.booted);
  const session = useStore((s) => s.session);
  const router = useRouter();
  const pathname = usePathname();
  const collapsed = useUi((s) => s.collapsed);

  useEffect(() => {
    if (booted && !session) router.replace('/login');
  }, [booted, session, router]);

  if (!booted || !session) {
    return (
      <div className="boot">
        <div className="mark"><BrandMark size={48} /></div>
      </div>
    );
  }
  const role = session.role;
  const key = navKeyFor(pathname);
  const allowed = !key || ACCESS[key].includes(role);
  const bare = role === 'picker';

  return (
    <div className={`shell ${collapsed ? 'collapsed' : ''} ${bare ? 'bare' : ''}`}>
      {!bare && <Sidebar role={role} active={key} />}
      <div className="main">
        <TopBar role={role} bare={bare} />
        <main className="content">
          {allowed ? children : <NoAccess role={role} />}
        </main>
      </div>
      <OrderDrawer />
      <CustomerDrawer />
      <BusListener role={role} />
      <SimFab />
    </div>
  );
}

function NoAccess({ role }: { role: Role }) {
  return (
    <div className="panel" style={{ maxWidth: 520, margin: '60px auto', textAlign: 'center', padding: 36 }}>
      <WarningOutlined style={{ fontSize: 30, color: 'var(--amber)' }} />
      <h2 style={{ fontFamily: 'var(--serif)', margin: '12px 0 6px' }}>Not available for {ROLE_LABEL[role]}</h2>
      <p className="muted">This screen is hidden for your role. Switch role from the top bar to demo it.</p>
      <Link href={ROLE_HOME[role]}><Button type="primary">Go to my home screen</Button></Link>
    </div>
  );
}

function Sidebar({ role, active }: { role: Role; active?: NavKey }) {
  const collapsed = useUi((s) => s.collapsed);
  const setCollapsed = useUi((s) => s.setCollapsed);
  const orders = useStore((s) => s.orders);
  const tickets = useStore((s) => s.tickets);
  const refunds = useStore((s) => s.refunds);
  const paused = useStore((s) => s.settings.paused);
  const counts = useMemo(() => {
    const act = orders.filter((o) => ['CONFIRMED', 'PICKING', 'PACKED', 'OUT_FOR_DELIVERY', 'PAYMENT_PENDING'].includes(o.state));
    return {
      orders: { n: act.length, hot: act.some((o) => o.flags.late) },
      packing: { n: orders.filter((o) => o.state === 'CONFIRMED' || o.state === 'PICKING').length, hot: false },
      dispatch: { n: orders.filter((o) => o.state === 'PACKED').length, hot: orders.some((o) => o.state === 'PACKED' && !o.offer) },
      support: { n: tickets.filter((t) => t.status === 'open').length, hot: tickets.some((t) => t.status === 'open' && t.priority === 'high') },
      payments: { n: refunds.filter((r) => r.status === 'PENDING_APPROVAL').length, hot: refunds.some((r) => r.status === 'PENDING_APPROVAL') },
    } as Partial<Record<NavKey, { n: number; hot: boolean }>>;
  }, [orders, tickets, refunds]);

  return (
    <aside className="sidebar">
      <div className="brand">
        <BrandMark />
        <div className="brand-text">
          <div className="brand-name">Bagicha</div>
          <div className="brand-sub">Store Ops</div>
        </div>
      </div>
      <div className="side-store">
        <div className="row-sb">
          <span style={{ color: '#fff', fontWeight: 600 }}>Baner dark store</span>
          <span className="badge" style={{ background: paused ? 'var(--tomato)' : 'rgba(214,243,107,0.18)', color: paused ? '#fff' : 'var(--lime)', fontSize: 10.5 }}>
            {paused ? 'PAUSED' : 'LIVE'}
          </span>
        </div>
        <div style={{ opacity: 0.6, marginTop: 2 }}>06:00 – 23:00 · 2–3 km zone</div>
      </div>
      <nav className="side-nav">
        {NAV.map((g) => {
          const items = g.items.filter((i) => ACCESS[i.key].includes(role));
          if (!items.length) return null;
          return (
            <div key={g.group}>
              <div className="side-group">{g.group}</div>
              {items.map((i) => {
                const c = counts[i.key];
                const link = (
                  <Link key={i.key} href={`/${i.key}`} className={`side-item ${active === i.key ? 'on' : ''}`}>
                    <span className="ic">{i.icon}</span>
                    <span className="side-label">{i.label}</span>
                    {c && c.n > 0 && <span className={`count ${c.hot ? 'hot' : ''}`}>{c.n}</span>}
                  </Link>
                );
                return collapsed ? <Tooltip key={i.key} title={i.label} placement="right">{link}</Tooltip> : link;
              })}
            </div>
          );
        })}
      </nav>
      <div className="side-foot">
        <button className="side-collapse" onClick={() => setCollapsed(!collapsed)} aria-label="Collapse sidebar">
          {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
        </button>
        {!collapsed && <span style={{ fontSize: 11.5, opacity: 0.55 }}>Prototype · mock data</span>}
      </div>
    </aside>
  );
}

function TopBar({ role, bare }: { role: Role; bare: boolean }) {
  const now = useStore((s) => s.now);
  const session = useStore((s) => s.session)!;
  const login = useStore((s) => s.login);
  const logout = useStore((s) => s.logout);
  const sim = useStore((s) => s.sim);
  const setSim = useStore((s) => s.setSim);
  const router = useRouter();
  const pathname = usePathname();
  const { message } = App.useApp();

  const switchRole = (r: Role) => {
    login(r);
    const key = navKeyFor(pathname);
    if (!key || !ACCESS[key].includes(r)) router.push(ROLE_HOME[r]);
    message.success(`Now viewing as ${DEMO_USERS[r].name} (${ROLE_LABEL[r]})`);
  };

  return (
    <header className="topbar">
      {bare && (
        <div className="brand" style={{ marginRight: 8 }}>
          <BrandMark size={32} />
          <div>
            <div className="brand-name" style={{ fontSize: 18 }}>Bagicha</div>
            <div className="brand-sub">Packing station</div>
          </div>
        </div>
      )}
      <Select
        value={STORES[0].id}
        style={{ width: 250 }}
        options={STORES.map((s) => ({ value: s.id, label: <span><ShopOutlined style={{ color: 'var(--g700)', marginRight: 8 }} />{s.name}, {s.area}</span> }))}
        popupRender={(menu) => (
          <>
            {menu}
            <div style={{ borderTop: '1px solid var(--line)', padding: 8 }}>
              <Button type="text" block icon={<PlusOutlined />} style={{ justifyContent: 'flex-start' }} onClick={() => message.info('Multi-store onboarding is on the roadmap. All data is already keyed by store ID.')}>
                Add another store
              </Button>
            </div>
          </>
        )}
      />
      <StatusPill role={role} />
      <div className="grow" />
      <div className="clock">
        {time(now, true)}
        <small>{sim.speed > 1 ? `Simulated ×${sim.speed}` : new Date(now).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</small>
      </div>
      <div className="sep" />
      <Tooltip title={sim.sound ? 'New-order sound on' : 'New-order sound off'}>
        <button className="icon-btn" onClick={() => setSim({ sound: !sim.sound })}>{sim.sound ? <SoundOutlined /> : <MutedOutlined />}</button>
      </Tooltip>
      <Bell role={role} />
      <div className="sep" />
      <Tooltip title="Prototype only: switch role to demo each view">
        <Select<Role>
          value={role}
          onChange={switchRole}
          style={{ width: 186 }}
          prefix={<span className="xs muted sb">View as</span>}
          options={(Object.keys(ROLE_LABEL) as Role[]).map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
        />
      </Tooltip>
      <Dropdown
        trigger={['click']}
        menu={{
          items: [
            { key: 'who', label: <div><b>{session.name}</b><div className="muted small">{session.email}</div></div>, disabled: true },
            { type: 'divider' },
            { key: 'logout', icon: <LogoutOutlined />, label: 'Log out', danger: true },
          ],
          onClick: ({ key }) => {
            if (key === 'logout') {
              logout();
              router.replace('/login');
            }
          },
        }}
      >
        <div className="user-btn">
          <Avatar name={session.name} />
          <div style={{ lineHeight: 1.2 }}>
            <div className="sb" style={{ fontSize: 13 }}>{session.name}</div>
            <div className="muted xs">{ROLE_LABEL[role]}</div>
          </div>
          <DownOutlined style={{ fontSize: 10, color: 'var(--muted)' }} />
        </div>
      </Dropdown>
    </header>
  );
}

function StatusPill({ role }: { role: Role }) {
  const settings = useStore((s) => s.settings);
  const setPaused = useStore((s) => s.setPaused);
  const updateSettings = useStore((s) => s.updateSettings);
  const now = useStore((s) => s.now);
  const [reason, setReason] = useState('');
  const [open, setOpen] = useState(false);
  const allowed = can(role, 'pause');
  const eta = settings.etaMin + settings.etaBoost;

  const content = (
    <div style={{ width: 300 }}>
      {settings.paused ? (
        <>
          <div className="b" style={{ color: 'var(--tomato-ink)' }}>New orders are paused</div>
          <div className="muted small mt4">Since {time(settings.pausedAt ?? now)} ({ago(settings.pausedAt ?? now, now)}){settings.pauseReason ? ` · ${settings.pauseReason}` : ''}. The customer app shows “Store is busy, back soon”.</div>
          {allowed && <Button type="primary" block className="mt12" onClick={() => { setPaused(false); setOpen(false); }}>Resume taking orders</Button>}
        </>
      ) : (
        <>
          <div className="b" style={{ color: 'var(--g700)' }}>Accepting orders</div>
          <div className="muted small mt4">Promised ETA shown in app: <b>{eta} min</b>{settings.etaBoost ? ` (raised by ${settings.etaBoost})` : ''}</div>
          {allowed && (
            <>
              <div className="small sb mt12 mb8">Raise shown ETA</div>
              <Segmented block value={settings.etaBoost} onChange={(v) => updateSettings({ etaBoost: Number(v) })} options={[{ label: '+0', value: 0 }, { label: '+5', value: 5 }, { label: '+10', value: 10 }, { label: '+15', value: 15 }]} />
              <Input className="mt12" placeholder="Reason (optional), e.g. rider shortage" value={reason} onChange={(e) => setReason(e.target.value)} />
              <Button danger type="primary" block className="mt8" onClick={() => { setPaused(true, reason || undefined); setReason(''); setOpen(false); }}>Pause new orders</Button>
            </>
          )}
        </>
      )}
    </div>
  );
  return (
    <Popover content={content} trigger="click" open={open} onOpenChange={setOpen} placement="bottomLeft">
      <span className={`status-pill ${settings.paused ? 'paused' : 'live'}`}>
        <span className="dot" />
        {settings.paused ? 'Paused' : 'Store live'}
        <span style={{ fontWeight: 600, opacity: 0.75 }}>· ETA {eta}m</span>
      </span>
    </Popover>
  );
}

const NOTIF_ICON = {
  delay: { icon: <ClockCircleOutlined />, cls: 'red' },
  stock: { icon: <DatabaseOutlined />, cls: 'amber' },
  ticket: { icon: <CustomerServiceOutlined />, cls: 'gray' },
  payment: { icon: <DollarOutlined />, cls: 'red' },
  order: { icon: <ThunderboltOutlined />, cls: 'gray' },
  rider: { icon: <CarOutlined />, cls: 'amber' },
  refund: { icon: <WalletOutlined />, cls: 'amber' },
} as const;

function Bell({ role }: { role: Role }) {
  const all = useStore((s) => s.notifications);
  const now = useStore((s) => s.now);
  const markRead = useStore((s) => s.markRead);
  const markAllRead = useStore((s) => s.markAllRead);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const list = all.filter((n) => n.roles.includes(role));
  const unread = list.filter((n) => !n.read).length;
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger="click"
      placement="bottomRight"
      content={
        <div style={{ width: 360 }}>
          <div className="row-sb mb8">
            <b>Notifications</b>
            <Button size="small" type="link" onClick={markAllRead} disabled={!unread}>Mark all read</Button>
          </div>
          <div style={{ maxHeight: 420, overflowY: 'auto' }}>
            {list.length === 0 && <div className="empty">You are all caught up.</div>}
            {list.slice(0, 30).map((n) => {
              const ic = NOTIF_ICON[n.kind];
              return (
                <div
                  key={n.id}
                  className={`alert-row ${ic.cls}`}
                  style={{ background: n.read ? '#fff' : '#fbfdf0', marginBottom: 6 }}
                  onClick={() => {
                    markRead(n.id);
                    setOpen(false);
                    router.push(n.href);
                  }}
                >
                  <span className="ic">{ic.icon}</span>
                  <div className="grow">
                    <b>{n.title}</b>
                    <div className="muted small">{n.body}</div>
                    <div className="muted xs mt4">{ago(n.at, now)}</div>
                  </div>
                  {!n.read && <span style={{ width: 8, height: 8, borderRadius: 4, background: 'var(--g700)', flex: 'none', marginTop: 6 }} />}
                </div>
              );
            })}
          </div>
        </div>
      }
    >
      <button className="icon-btn" aria-label="Notifications">
        <AntBadge count={unread} size="small" offset={[4, -4]} color="#E4572E">
          <BellOutlined style={{ fontSize: 16 }} />
        </AntBadge>
      </button>
    </Popover>
  );
}

function BusListener({ role }: { role: Role }) {
  const { notification } = App.useApp();
  const openOrder = useUi((s) => s.openOrder);
  const router = useRouter();
  useEffect(
    () =>
      bus.on((e) => {
        const sound = useStore.getState().sim.sound;
        if (e.type === 'order:new' && role !== 'finance') {
          if (sound) chime('order');
          notification.open({
            key: e.orderId,
            title: <span className="b">New order {e.orderId}</span>,
            description: `${e.items} items · ₹${e.total} · ${e.area}`,
            duration: 5,
            icon: <span className="brand-mark" style={{ width: 28, height: 28, borderRadius: 8 }}><ThunderboltOutlined style={{ color: 'var(--g900)' }} /></span>,
            actions: role === 'picker' ? undefined : (
              <Button size="small" type="primary" onClick={() => { openOrder(e.orderId); notification.destroy(e.orderId); }}>Open order</Button>
            ),
          });
        }
        if (e.type === 'ticket:new' && (role === 'admin' || role === 'ops')) {
          if (sound) chime('alert');
          notification.info({
            title: `New support ticket ${e.ticketId}`,
            description: e.subject,
            actions: <Button size="small" onClick={() => router.push(`/support?t=${e.ticketId}`)}>Open inbox</Button>,
          });
        }
        if (e.type === 'toast') notification[e.level]({ title: e.text });
      }),
    [notification, role, openOrder, router],
  );
  return null;
}

function SimFab() {
  const sim = useStore((s) => s.sim);
  const setSim = useStore((s) => s.setSim);
  const spawn = useStore((s) => s.spawnOrder);
  const paused = useStore((s) => s.settings.paused);
  const freq = sim.orderEvery ? `${sim.orderEvery[0]}-${sim.orderEvery[1]}` : 'off';
  const content = (
    <div className="sim-card">
      <div className="row-sb">
        <b>Live simulator</b>
        <Switch size="small" checked={sim.running} onChange={(running) => setSim({ running })} />
      </div>
      <div className="muted small mt4">Drives the demo: new orders, ticking timers, background pickers and riders.</div>
      <div className="small sb mt12 mb8">Clock speed</div>
      <Segmented block value={sim.speed} onChange={(v) => setSim({ speed: Number(v) })} options={[1, 2, 5, 10].map((v) => ({ label: `×${v}`, value: v }))} />
      <div className="small sb mt12 mb8">New order every</div>
      <Segmented
        block
        value={freq}
        onChange={(v) => setSim({ orderEvery: v === 'off' ? null : (String(v).split('-').map(Number) as [number, number]) })}
        options={[{ label: '20–30s', value: '20-30' }, { label: '45–60s', value: '45-60' }, { label: '2m', value: '110-130' }, { label: 'Off', value: 'off' }]}
      />
      {paused && <div className="small mt8" style={{ color: 'var(--tomato-ink)' }}>Store is paused, so no new orders arrive.</div>}
      <div className="row-sb mt12">
        <div>
          <div className="small sb">Background staff</div>
          <div className="muted xs">Auto-pick and deliver orders you haven’t touched</div>
        </div>
        <Switch size="small" checked={sim.autoOps} onChange={(autoOps) => setSim({ autoOps })} />
      </div>
      <Button type="primary" block className="mt16" icon={<PlusOutlined />} onClick={() => spawn()}>Create a new order now</Button>
      <Button block className="mt8" onClick={() => useStore.getState().resetDemo()}>Reset demo data</Button>
    </div>
  );
  return (
    <div className="sim-fab">
      <Popover content={content} trigger="click" placement="topRight">
        <Button shape="round" size="large" icon={<ExperimentOutlined />} style={{ boxShadow: '0 10px 30px -10px rgba(10,58,40,.35)', background: 'var(--g900)', color: '#fff', borderColor: 'var(--g900)' }}>
          Simulator {sim.running ? '' : '(paused)'}
        </Button>
      </Popover>
    </div>
  );
}

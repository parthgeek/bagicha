'use client';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { App, Badge as AntBadge, Button, Dropdown, Input, Popover, Segmented, Switch, Tooltip, Tour, type TourProps } from 'antd';
import {
  BellOutlined, CarOutlined, ClockCircleOutlined, CustomerServiceOutlined, DatabaseOutlined, DollarOutlined, DownOutlined,
  LogoutOutlined, MenuFoldOutlined, MenuUnfoldOutlined, MutedOutlined, PlusOutlined, QuestionCircleOutlined, SearchOutlined,
  SoundOutlined, ThunderboltOutlined, WalletOutlined, WarningOutlined, ExperimentOutlined, EyeOutlined, ReloadOutlined,
} from '@ant-design/icons';
import { useStore } from '@/lib/store';
import { useUi } from '@/lib/ui-store';
import { ACCESS, ROLE_HOME, ROLE_LABEL, can, navKeyFor, type NavKey } from '@/lib/rbac';
import { NAV_GROUPS, NAV_META } from '@/lib/nav';
import { ago, time } from '@/lib/format';
import { bus } from '@/lib/bus';
import { chime } from '@/lib/sound';
import { DEMO_USERS, STORES } from '@/mock/data';
import type { Role } from '@/lib/types';
import { Art, Avatar, BrandMark } from './ui';
import OrderDrawer from './OrderDrawer';
import CustomerDrawer from './CustomerDrawer';
import CommandPalette from './CommandPalette';
import GuideDrawer from './GuideDrawer';

const TOUR_KEY = 'bagicha-tour-v2';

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
        <div className="mark"><BrandMark size={52} /></div>
      </div>
    );
  }
  const role = session.role;
  const key = navKeyFor(pathname);
  const allowed = !key || ACCESS[key].includes(role);
  const bare = role === 'picker';

  return (
    <div className={`shell ${collapsed ? 'collapsed' : ''} ${bare ? 'bare' : ''}`}>
      <a href="#content" className="skip-link">Skip to content</a>
      {!bare && <Sidebar role={role} active={key} />}
      <div className="main">
        <TopBar role={role} bare={bare} active={key} />
        <motion.main
          id="content"
          key={pathname}
          className="content"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          {allowed ? children : <NoAccess role={role} />}
        </motion.main>
      </div>
      <OrderDrawer />
      <CustomerDrawer />
      <CommandPalette role={role} />
      <GuideDrawer role={role} />
      <WelcomeTour role={role} bare={bare} />
      <BusListener role={role} />
      <SimFab />
    </div>
  );
}

function NoAccess({ role }: { role: Role }) {
  return (
    <div className="panel" style={{ maxWidth: 520, margin: '60px auto', textAlign: 'center', padding: 40 }}>
      <WarningOutlined style={{ fontSize: 30, color: 'var(--amber)' }} />
      <h2 style={{ fontFamily: 'var(--serif)', margin: '12px 0 6px', fontWeight: 600 }}>Not available for {ROLE_LABEL[role]}</h2>
      <p className="muted">Your role doesn’t include this screen. In the demo you can switch role from the top bar.</p>
      <Link href={ROLE_HOME[role]}><Button type="primary">Go to my home screen</Button></Link>
    </div>
  );
}

function useNavCounts() {
  const orders = useStore((s) => s.orders);
  const tickets = useStore((s) => s.tickets);
  const refunds = useStore((s) => s.refunds);
  return useMemo(() => {
    const act = orders.filter((o) => ['CONFIRMED', 'PICKING', 'PACKED', 'OUT_FOR_DELIVERY', 'PAYMENT_PENDING'].includes(o.state));
    return {
      orders: { n: act.length, hot: act.some((o) => o.flags.late) },
      packing: { n: orders.filter((o) => o.state === 'CONFIRMED' || o.state === 'PICKING').length, hot: false },
      dispatch: { n: orders.filter((o) => o.state === 'PACKED').length, hot: orders.some((o) => o.state === 'PACKED' && !o.offer) },
      support: { n: tickets.filter((t) => t.status === 'open').length, hot: tickets.some((t) => t.status === 'open' && t.priority === 'high') },
      payments: { n: refunds.filter((r) => r.status === 'PENDING_APPROVAL').length, hot: refunds.some((r) => r.status === 'PENDING_APPROVAL') },
    } as Partial<Record<NavKey, { n: number; hot: boolean }>>;
  }, [orders, tickets, refunds]);
}

function Sidebar({ role, active }: { role: Role; active?: NavKey }) {
  const collapsed = useUi((s) => s.collapsed);
  const setCollapsed = useUi((s) => s.setCollapsed);
  const setGuide = useUi((s) => s.setGuide);
  const settings = useStore((s) => s.settings);
  const counts = useNavCounts();

  return (
    <aside className="sidebar" aria-label="Main navigation">
      <div className="brand">
        <BrandMark />
        <div className="brand-text">
          <div className="brand-name">Bagicha</div>
          <div className="brand-sub">Store Ops 2.0</div>
        </div>
      </div>
      <Tooltip title={collapsed ? `Baner store · ${settings.paused ? 'paused' : 'live'}` : ''} placement="right">
        <div className={`side-store ${settings.paused ? 'paused' : ''}`}>
          <span className="pulse" />
          <div className="side-label grow">
            <div style={{ color: '#fff', fontWeight: 600, fontSize: 12.5 }}>Baner dark store</div>
            <div style={{ opacity: 0.55, marginTop: 1 }}>
              {settings.paused ? 'Paused · not taking orders' : `Live · ${settings.etaMin + settings.etaBoost} min ETA`}
            </div>
          </div>
        </div>
      </Tooltip>
      <nav className="side-nav">
        {NAV_GROUPS.map((g) => {
          const items = g.items.filter((k) => ACCESS[k].includes(role));
          if (!items.length) return null;
          return (
            <div key={g.group}>
              <div className="side-group">{g.group}</div>
              {items.map((k) => {
                const m = NAV_META[k];
                const c = counts[k];
                const on = active === k;
                const link = (
                  <Link key={k} href={`/${k}`} className={`side-item ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined}>
                    {on && <motion.span layoutId="nav-on" className="on-bg" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                    <Art name={m.art} size={32} />
                    <span className="side-label">{m.label}</span>
                    {c && c.n > 0 && <span className={`count ${c.hot ? 'hot' : ''}`}>{c.n}</span>}
                  </Link>
                );
                return collapsed ? <Tooltip key={k} title={m.label} placement="right">{link}</Tooltip> : link;
              })}
            </div>
          );
        })}
      </nav>
      <div className="side-foot">
        <button className="side-help" onClick={() => setGuide(true)} data-tour="help">
          <QuestionCircleOutlined style={{ color: 'var(--lime)', fontSize: 15 }} />
          <span>Help for this page</span>
        </button>
        <button className="side-collapse" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
        </button>
      </div>
    </aside>
  );
}

function TopBar({ role, bare, active }: { role: Role; bare: boolean; active?: NavKey }) {
  const now = useStore((s) => s.now);
  const session = useStore((s) => s.session)!;
  const login = useStore((s) => s.login);
  const logout = useStore((s) => s.logout);
  const sim = useStore((s) => s.sim);
  const setSim = useStore((s) => s.setSim);
  const setPalette = useUi((s) => s.setPalette);
  const setTour = useUi((s) => s.setTour);
  const router = useRouter();
  const pathname = usePathname();
  const { message } = App.useApp();
  const meta = active ? NAV_META[active] : undefined;
  const [mac, setMac] = useState(true);
  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform)), []);

  const switchRole = (r: Role) => {
    login(r);
    const key = navKeyFor(pathname);
    if (!key || !ACCESS[key].includes(r)) router.push(ROLE_HOME[r]);
    message.success(`Now viewing as ${DEMO_USERS[r].name} (${ROLE_LABEL[r]})`);
  };

  return (
    <header className="topbar">
      {bare ? (
        <div className="brand" style={{ marginRight: 6 }}>
          <BrandMark size={34} />
          <div>
            <div className="brand-name" style={{ fontSize: 18 }}>Bagicha</div>
            <div className="brand-sub">Packing station</div>
          </div>
        </div>
      ) : (
        meta && (
          <div className="crumb">
            <Art name={meta.art} size={30} />
            <div style={{ minWidth: 0 }}>
              <b>{meta.title}</b>
              <small>{STORES[0].name}</small>
            </div>
          </div>
        )
      )}
      <div className="sep" />
      <button className="search-pill" onClick={() => setPalette(true)} data-tour="search" aria-label="Search and commands">
        <SearchOutlined />
        <span>Search orders, customers, pages…</span>
        <kbd>{mac ? '⌘' : 'Ctrl'} K</kbd>
      </button>
      <div className="grow" />
      <StatusPill role={role} />
      <div className="clock">
        {time(now, true)}
        <small>{sim.speed > 1 ? `Simulated ×${sim.speed}` : new Date(now).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</small>
      </div>
      <div className="sep" />
      <Tooltip title={sim.sound ? 'New-order sound on' : 'New-order sound off'}>
        <button className="icon-btn" onClick={() => setSim({ sound: !sim.sound })} aria-label="Toggle sound">{sim.sound ? <SoundOutlined /> : <MutedOutlined />}</button>
      </Tooltip>
      <Bell role={role} />
      <Dropdown
        trigger={['click']}
        menu={{
          items: [
            { key: 'h', type: 'group', label: 'Prototype: view the panel as…', children: (Object.keys(ROLE_LABEL) as Role[]).map((r) => ({ key: r, label: <span>{ROLE_LABEL[r]} <span className="muted xs">· {DEMO_USERS[r].name}</span></span>, disabled: r === role })) },
          ],
          onClick: ({ key }) => switchRole(key as Role),
        }}
      >
        <button className="role-pill" data-tour="role"><EyeOutlined /> {ROLE_LABEL[role]} <DownOutlined style={{ fontSize: 9 }} /></button>
      </Dropdown>
      <Dropdown
        trigger={['click']}
        menu={{
          items: [
            { key: 'who', label: <div style={{ padding: '2px 0' }}><b>{session.name}</b><div className="muted small">{session.email}</div></div>, disabled: true },
            { type: 'divider' },
            { key: 'tour', icon: <QuestionCircleOutlined />, label: 'Take the tour again' },
            { key: 'logout', icon: <LogoutOutlined />, label: 'Log out', danger: true },
          ],
          onClick: ({ key }) => {
            if (key === 'tour') setTour(true);
            if (key === 'logout') {
              logout();
              router.replace('/login');
            }
          },
        }}
      >
        <div className="user-btn" role="button" tabIndex={0} aria-label="Account menu">
          <Avatar name={session.name} />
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
    <div style={{ width: 310, padding: 4 }}>
      {settings.paused ? (
        <>
          <div className="b" style={{ color: 'var(--tomato-ink)', fontSize: 15 }}>New orders are paused</div>
          <div className="muted small mt4">Since {time(settings.pausedAt ?? now)} ({ago(settings.pausedAt ?? now, now)}){settings.pauseReason ? ` · ${settings.pauseReason}` : ''}. The customer app shows “Store is busy, back soon”.</div>
          {allowed && <Button type="primary" block size="large" className="mt16" onClick={() => { setPaused(false); setOpen(false); }}>Resume taking orders</Button>}
        </>
      ) : (
        <>
          <div className="b" style={{ color: 'var(--g700)', fontSize: 15 }}>Taking orders</div>
          <div className="muted small mt4">Customers see <b>{eta} min</b> delivery{settings.etaBoost ? ` (raised by ${settings.etaBoost})` : ''}.</div>
          {allowed && (
            <>
              <div className="small sb mt16 mb8">Busy? Raise the ETA customers see</div>
              <Segmented block value={settings.etaBoost} onChange={(v) => updateSettings({ etaBoost: Number(v) })} options={[{ label: '+0', value: 0 }, { label: '+5', value: 5 }, { label: '+10', value: 10 }, { label: '+15', value: 15 }]} />
              <div className="small sb mt16 mb8">Overloaded? Stop new orders</div>
              <Input placeholder="Reason (optional), e.g. rider shortage" value={reason} onChange={(e) => setReason(e.target.value)} />
              <Button danger type="primary" block className="mt8" onClick={() => { setPaused(true, reason || undefined); setReason(''); setOpen(false); }}>Pause new orders</Button>
            </>
          )}
        </>
      )}
    </div>
  );
  return (
    <Popover content={content} trigger="click" open={open} onOpenChange={setOpen} placement="bottomRight">
      <span className={`status-pill ${settings.paused ? 'paused' : 'live'}`} data-tour="status" role="button" tabIndex={0}>
        <span className="dot" />
        {settings.paused ? 'Paused' : 'Store live'}
        <span style={{ fontWeight: 500, opacity: 0.75 }}>· {eta} min</span>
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
        <div style={{ width: 380 }}>
          <div className="row-sb mb12">
            <b style={{ fontSize: 15 }}>Notifications</b>
            <Button size="small" type="link" onClick={markAllRead} disabled={!unread}>Mark all read</Button>
          </div>
          <div style={{ maxHeight: 440, overflowY: 'auto' }}>
            {list.length === 0 && <div className="empty">You’re all caught up.</div>}
            {list.slice(0, 30).map((n) => {
              const ic = NOTIF_ICON[n.kind];
              return (
                <div
                  key={n.id}
                  className={`alert-row ${ic.cls}`}
                  style={{ background: n.read ? '#fff' : '#fbfdf0' }}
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
                  {!n.read && <span style={{ width: 8, height: 8, borderRadius: 4, background: 'var(--g600)', flex: 'none', marginTop: 6 }} />}
                </div>
              );
            })}
          </div>
        </div>
      }
    >
      <button className="icon-btn" aria-label={`Notifications, ${unread} unread`}>
        <AntBadge count={unread} size="small" offset={[4, -4]} color="#E4572E">
          <BellOutlined style={{ fontSize: 17 }} />
        </AntBadge>
      </button>
    </Popover>
  );
}

/** First visit: a short guided tour of the shell. Re-run it from the account menu. */
function WelcomeTour({ role, bare }: { role: Role; bare: boolean }) {
  const open = useUi((s) => s.tour);
  const setTour = useUi((s) => s.setTour);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!localStorage.getItem(TOUR_KEY)) {
      const t = setTimeout(() => setTour(true), 900);
      return () => clearTimeout(t);
    }
  }, [setTour]);
  const close = () => {
    localStorage.setItem(TOUR_KEY, '1');
    setTour(false);
  };
  const q = (sel: string) => () => document.querySelector(sel) as HTMLElement;
  const steps: TourProps['steps'] = [
    {
      title: `Welcome to Store Ops 2.0, ${DEMO_USERS[role].name}`,
      description: 'Everything you need to run the Baner store in one place. This 30-second tour shows you where things are.',
      cover: (
        <div className="welcome-art">
          {(['orders', 'packing', 'dispatch', 'inventory'] as const).map((a) => <Art key={a} name={a} size={64} />)}
        </div>
      ),
    },
    ...(!bare ? [{ title: 'Your screens', description: 'You only see the screens your role needs, grouped by job. Red numbers mean something is waiting.', target: q('.sidebar'), placement: 'right' as const }] : []),
    { title: 'Find anything fast', description: 'Type an order ID, a customer’s name or what you want to do. Press ⌘K (Ctrl K) from anywhere.', target: q('[data-tour="search"]') },
    ...(can(role, 'pause') ? [{ title: 'The store switch', description: 'Too busy? Raise the delivery time customers see, or pause new orders. One click.', target: q('[data-tour="status"]') }] : []),
    { title: 'Stuck? Ask the page', description: 'Every page has “How this page works” under its title with simple steps.', target: q(bare ? '[data-tour="search"]' : '[data-tour="help"]') },
    { title: 'Demo controls', description: 'The simulator creates orders and moves riders so the demo feels live. Speed it up or add an order here.', target: q('[data-tour="sim"]'), placement: 'topRight' as const },
  ];
  return <Tour open={open} onClose={close} onFinish={close} steps={steps} indicatorsRender={(cur, total) => <span className="xs muted">{cur + 1} / {total}</span>} />;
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
            icon: <Art name="orders" size={34} />,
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
            icon: <Art name="support" size={34} />,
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
        <b style={{ fontSize: 15 }}>Live simulator</b>
        <Switch checked={sim.running} onChange={(running) => setSim({ running })} />
      </div>
      <div className="muted small mt4">Drives the demo: new orders, ticking timers, background pickers and riders.</div>
      <div className="small sb mt16 mb8">Clock speed</div>
      <Segmented block value={sim.speed} onChange={(v) => setSim({ speed: Number(v) })} options={[1, 2, 5, 10].map((v) => ({ label: `×${v}`, value: v }))} />
      <div className="small sb mt16 mb8">New order every</div>
      <Segmented
        block
        value={freq}
        onChange={(v) => setSim({ orderEvery: v === 'off' ? null : (String(v).split('-').map(Number) as [number, number]) })}
        options={[{ label: '20–30s', value: '20-30' }, { label: '45–60s', value: '45-60' }, { label: '2m', value: '110-130' }, { label: 'Off', value: 'off' }]}
      />
      {paused && <div className="small mt8" style={{ color: 'var(--tomato-ink)' }}>Store is paused, so no new orders arrive.</div>}
      <div className="row-sb mt16">
        <div>
          <div className="small sb">Background staff</div>
          <div className="muted xs">Auto-pick and deliver orders you haven’t touched</div>
        </div>
        <Switch size="small" checked={sim.autoOps} onChange={(autoOps) => setSim({ autoOps })} />
      </div>
      <Button type="primary" block size="large" className="mt16" icon={<PlusOutlined />} onClick={() => spawn()}>Create a new order now</Button>
      <Button block className="mt8" icon={<ReloadOutlined />} onClick={() => useStore.getState().resetDemo()}>Reset demo data</Button>
    </div>
  );
  return (
    <div className="sim-fab">
      <Popover content={content} trigger="click" placement="topRight">
        <button className="sim-btn" data-tour="sim" aria-label="Demo simulator">
          <span className={`orb ${sim.running ? '' : 'off'}`}><span className={sim.running ? 'spin' : ''}><ExperimentOutlined /></span></span>
          <span className="sim-label">Simulator{sim.running ? (sim.speed > 1 ? ` ×${sim.speed}` : '') : ' · paused'}</span>
        </button>
      </Popover>
    </div>
  );
}

'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import { AnimatePresence, motion } from 'motion/react';
import { App } from 'antd';
import {
  SearchOutlined, PauseCircleOutlined, PlayCircleOutlined, PlusOutlined, SoundOutlined, QuestionCircleOutlined, EyeOutlined,
  LogoutOutlined, UserOutlined, CompassOutlined, ArrowRightOutlined,
} from '@ant-design/icons';
import { useStore } from '@/lib/store';
import { useUi } from '@/lib/ui-store';
import { ACCESS, ROLE_HOME, ROLE_LABEL, can, navKeyFor } from '@/lib/rbac';
import { NAV_GROUPS, NAV_META } from '@/lib/nav';
import { STATE_LABEL, inr } from '@/lib/format';
import { DEMO_USERS } from '@/mock/data';
import type { Role } from '@/lib/types';
import { Art } from './ui';

/** ⌘K / Ctrl K / "/" from anywhere: jump to a page, find an order or customer, or run an action. */
export default function CommandPalette({ role }: { role: Role }) {
  const open = useUi((s) => s.palette);
  const setOpen = useUi((s) => s.setPalette);
  const [q, setQ] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.closest('input, textarea, [contenteditable="true"]'));
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen(!useUi.getState().palette);
      } else if (e.key === '/' && !typing && !useUi.getState().palette) {
        e.preventDefault();
        setOpen(true);
      } else if (e.key === 'Escape' && useUi.getState().palette) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  useEffect(() => {
    if (!open) setQ('');
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="cmdk-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} onMouseDown={() => setOpen(false)}>
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 520, damping: 38 }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <Command className="cmdk" label="Search and commands" loop>
              <div className="cmdk-head">
                <SearchOutlined />
                <Command.Input autoFocus value={q} onValueChange={setQ} placeholder="Type an order ID, a customer, a page or an action…" />
              </div>
              <Results role={role} q={q} close={() => setOpen(false)} />
              <div className="cmdk-foot">
                <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
                <span><kbd>↵</kbd> open</span>
                <span><kbd>esc</kbd> close</span>
                <span style={{ marginLeft: 'auto' }}>Tip: press <kbd>/</kbd> anywhere</span>
              </div>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Results({ role, q, close }: { role: Role; q: string; close: () => void }) {
  const router = useRouter();
  const { message } = App.useApp();
  const orders = useStore((s) => s.orders);
  const customers = useStore((s) => s.customers);
  const settings = useStore((s) => s.settings);
  const sim = useStore((s) => s.sim);
  const openOrder = useUi((s) => s.openOrder);
  const openCustomer = useUi((s) => s.openCustomer);
  const setGuide = useUi((s) => s.setGuide);
  const setTour = useUi((s) => s.setTour);
  const cm = useMemo(() => Object.fromEntries(customers.map((c) => [c.id, c])), [customers]);
  const searching = q.trim().length > 0;

  // Without a query show the 6 most recent live orders; with one, the whole day (cmdk filters).
  const orderList = useMemo(() => {
    const list = [...orders].sort((a, b) => b.createdAt - a.createdAt);
    return searching ? list.slice(0, 250) : list.filter((o) => !['DELIVERED', 'CANCELLED', 'REFUNDED'].includes(o.state)).slice(0, 6);
  }, [orders, searching]);

  const run = (fn: () => void) => {
    close();
    fn();
  };
  const go = (href: string) => run(() => router.push(href));
  const pages = NAV_GROUPS.flatMap((g) => g.items).filter((k) => ACCESS[k].includes(role));

  return (
    <Command.List>
      <Command.Empty>Nothing matches “{q}”. Try an order ID like BG-20512.</Command.Empty>

      <Command.Group heading="Go to">
        {pages.map((k) => {
          const m = NAV_META[k];
          return (
            <Command.Item key={k} value={`page ${m.label} ${m.title}`} keywords={[m.keywords, m.blurb]} onSelect={() => go(`/${k}`)}>
              <Art name={m.art} size={30} />
              <span><b className="sb">{m.title}</b><div className="xs muted">{m.blurb}</div></span>
              <ArrowRightOutlined className="hint" />
            </Command.Item>
          );
        })}
      </Command.Group>

      {(ACCESS.orders.includes(role) || ACCESS.packing.includes(role)) && orderList.length > 0 && (
        <Command.Group heading={searching ? 'Orders' : 'Live orders'}>
          {orderList.map((o) => {
            const c = cm[o.customerId];
            return (
              <Command.Item key={o.id} value={`order ${o.id} ${c?.name ?? ''} ${o.address.area}`} keywords={[c?.phone ?? '']} onSelect={() => run(() => openOrder(o.id))}>
                <span className="ic"><Art name="orders" size={22} /></span>
                <span><b className="mono">{o.id}</b> <span className="muted small">· {c?.name} · {o.address.area}</span></span>
                <span className="hint">{STATE_LABEL[o.state]} · {inr(o.bill.total)}</span>
              </Command.Item>
            );
          })}
        </Command.Group>
      )}

      {searching && ACCESS.customers.includes(role) && (
        <Command.Group heading="Customers">
          {customers.slice(0, 200).map((c) => (
            <Command.Item key={c.id} value={`customer ${c.name} ${c.email}`} keywords={[c.phone, c.addresses.map((a) => a.area).join(' ')]} onSelect={() => run(() => openCustomer(c.id))}>
              <span className="ic"><UserOutlined /></span>
              <span><b className="sb">{c.name}</b> <span className="muted small">· {c.phone}</span></span>
              {c.blocked && <span className="hint">Blocked</span>}
            </Command.Item>
          ))}
        </Command.Group>
      )}

      <Command.Group heading="Actions">
        {can(role, 'pause') && (
          <Command.Item
            value={settings.paused ? 'resume store taking orders' : 'pause store stop new orders busy'}
            onSelect={() => run(() => { useStore.getState().setPaused(!settings.paused); message.info(settings.paused ? 'Taking orders again' : 'New orders paused'); })}
          >
            <span className="ic">{settings.paused ? <PlayCircleOutlined /> : <PauseCircleOutlined />}</span>
            {settings.paused ? 'Resume taking orders' : 'Pause new orders'}
          </Command.Item>
        )}
        <Command.Item value="create test order simulator new" onSelect={() => run(() => useStore.getState().spawnOrder())}>
          <span className="ic"><PlusOutlined /></span>Create a demo order now
          <span className="hint">Simulator</span>
        </Command.Item>
        <Command.Item value="sound chime mute" onSelect={() => run(() => useStore.getState().setSim({ sound: !sim.sound }))}>
          <span className="ic"><SoundOutlined /></span>Turn new-order sound {sim.sound ? 'off' : 'on'}
        </Command.Item>
        <Command.Item value="help guide how this page works" onSelect={() => run(() => setGuide(true))}>
          <span className="ic"><QuestionCircleOutlined /></span>How this page works
        </Command.Item>
        <Command.Item value="tour onboarding welcome" onSelect={() => run(() => setTour(true))}>
          <span className="ic"><CompassOutlined /></span>Take the 30-second tour
        </Command.Item>
        {(Object.keys(ROLE_LABEL) as Role[]).filter((r) => r !== role).map((r) => (
          <Command.Item
            key={r}
            value={`view as switch role ${ROLE_LABEL[r]}`}
            onSelect={() => run(() => {
              useStore.getState().login(r);
              const key = navKeyFor(window.location.pathname);
              if (!key || !ACCESS[key].includes(r)) router.push(ROLE_HOME[r]);
              message.success(`Now viewing as ${DEMO_USERS[r].name} (${ROLE_LABEL[r]})`);
            })}
          >
            <span className="ic"><EyeOutlined /></span>View as {ROLE_LABEL[r]}
            <span className="hint">Demo</span>
          </Command.Item>
        ))}
        <Command.Item value="log out sign out" onSelect={() => run(() => { useStore.getState().logout(); router.replace('/login'); })}>
          <span className="ic"><LogoutOutlined /></span>Log out
        </Command.Item>
      </Command.Group>
    </Command.List>
  );
}

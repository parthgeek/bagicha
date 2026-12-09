'use client';
import { usePathname } from 'next/navigation';
import { Button, Drawer } from 'antd';
import { CompassOutlined } from '@ant-design/icons';
import { useUi } from '@/lib/ui-store';
import { ROLE_LABEL, navKeyFor } from '@/lib/rbac';
import { NAV_META } from '@/lib/nav';
import type { Role } from '@/lib/types';
import { Art } from './ui';

/** "How this page works": plain steps for the current screen, written for someone on day one. */
export default function GuideDrawer({ role }: { role: Role }) {
  const open = useUi((s) => s.guide);
  const setGuide = useUi((s) => s.setGuide);
  const setTour = useUi((s) => s.setTour);
  const key = navKeyFor(usePathname());
  const m = key ? NAV_META[key] : undefined;
  const timers = key === 'orders' || key === 'dashboard' || key === 'packing' || key === 'dispatch';

  return (
    <Drawer open={open} onClose={() => setGuide(false)} size={440} title="How this page works">
      {m && (
        <>
          <div className="guide-hero">
            <Art name={m.art} size={64} />
            <div>
              <div style={{ fontFamily: 'var(--serif)', fontSize: 22, fontWeight: 600, letterSpacing: -0.4 }}>{m.title}</div>
              <div className="muted">{m.blurb}</div>
            </div>
          </div>
          <div className="mt16">
            {m.steps.map((s, i) => (
              <div key={s.title} className="guide-step">
                <span className="n">{i + 1}</span>
                <div>
                  <b>{s.title}</b>
                  <p>{s.body}</p>
                </div>
              </div>
            ))}
          </div>
          {timers && (
            <div className="panel mt16" style={{ background: 'var(--cream)', boxShadow: 'none' }}>
              <div className="small sb mb8">Timer colours</div>
              <div className="col gap12">
                <span className="legend-swatch"><span className="timer ok">9:12</span> On time: more than 5 minutes left of the 14-minute promise</span>
                <span className="legend-swatch"><span className="timer risk">4:05</span> At risk: under 5 minutes left</span>
                <span className="legend-swatch"><span className="timer late">1:30</span> Late or about to be: under 2 minutes</span>
              </div>
            </div>
          )}
        </>
      )}
      <div className="panel mt16" style={{ boxShadow: 'none' }}>
        <div className="small sb mb8">Shortcuts</div>
        <div className="col gap12 small">
          <span className="row-sb"><span>Search orders, customers, pages and actions</span><span><kbd>⌘</kbd> <kbd>K</kbd></span></span>
          <span className="row-sb"><span>Open search from anywhere</span><kbd>/</kbd></span>
          <span className="row-sb"><span>Close a panel</span><kbd>esc</kbd></span>
        </div>
      </div>
      <p className="muted small mt16">You are signed in as <b>{ROLE_LABEL[role]}</b>, so you only see the screens that role needs.</p>
      <Button block size="large" icon={<CompassOutlined />} onClick={() => { setGuide(false); setTour(true); }}>Take the 30-second tour</Button>
    </Drawer>
  );
}

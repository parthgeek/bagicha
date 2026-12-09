'use client';
import { useEffect } from 'react';
import { App, ConfigProvider } from 'antd';
import enGB from 'antd/locale/en_GB';
import { useStore } from '@/lib/store';

const theme = {
  token: {
    colorPrimary: '#0F6B43',
    colorSuccess: '#1F9D55',
    colorWarning: '#F2A93B',
    colorError: '#E4572E',
    colorInfo: '#0F6B43',
    colorLink: '#0F6B43',
    colorText: '#12201A',
    colorTextSecondary: '#74827A',
    colorTextTertiary: '#8f9a93',
    colorBorder: '#DDE2D9',
    colorBorderSecondary: '#EEF0EA',
    colorBgLayout: '#F7F5EE',
    colorFillAlter: '#FAFAF6',
    borderRadius: 10,
    borderRadiusLG: 14,
    borderRadiusSM: 8,
    fontFamily: "var(--font-jakarta), 'Plus Jakarta Sans', system-ui, sans-serif",
    fontSize: 13.5,
    controlHeight: 36,
    boxShadow: '0 10px 30px -12px rgba(10,58,40,0.22)',
    boxShadowSecondary: '0 12px 34px -14px rgba(10,58,40,0.28)',
  },
  components: {
    Button: { primaryShadow: 'none', defaultShadow: 'none', fontWeight: 600 },
    Table: { headerBg: '#FAFAF6', headerColor: '#5b665f', rowHoverBg: '#F1F9F3', borderColor: '#EEF0EA', cellPaddingBlock: 11, headerSplitColor: 'transparent' },
    Tabs: { itemSelectedColor: '#0F6B43', inkBarColor: '#0F6B43', titleFontSize: 14 },
    Segmented: { itemSelectedBg: '#FFFFFF', trackBg: '#ECEAE1' },
    Drawer: { footerPaddingBlock: 12 },
    Switch: { colorPrimary: '#0F6B43' },
    Tag: { defaultBg: '#F0F1ED' },
  },
};

function SimLoop() {
  const boot = useStore((s) => s.boot);
  const tick = useStore((s) => s.tick);
  useEffect(() => {
    boot();
    if (process.env.NODE_ENV !== 'production') (window as unknown as { __store: typeof useStore }).__store = useStore;
    const t = setInterval(tick, 1000);
    // Keep the demo across a browser refresh: snapshot on hide/unload and every 15 s as a fallback.
    const save = () => useStore.getState().saveSnapshot();
    const onHide = () => document.visibilityState === 'hidden' && save();
    const backup = setInterval(save, 15_000);
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      clearInterval(t);
      clearInterval(backup);
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [boot, tick]);
  return null;
}

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ConfigProvider theme={theme} locale={enGB}>
      <App notification={{ placement: 'bottomRight', bottom: 84, stack: { threshold: 2 } }}>
        <SimLoop />
        {children}
      </App>
    </ConfigProvider>
  );
}

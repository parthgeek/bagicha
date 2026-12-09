'use client';
import { useEffect } from 'react';
import { App, ConfigProvider } from 'antd';
import enGB from 'antd/locale/en_GB';
import { useStore } from '@/lib/store';

const FONT = "var(--font-geist), 'Geist', system-ui, -apple-system, sans-serif";

const theme = {
  token: {
    colorPrimary: '#0F6B43',
    colorSuccess: '#1F9D55',
    colorWarning: '#E8971E',
    colorError: '#E4572E',
    colorInfo: '#0F6B43',
    colorLink: '#0F6B43',
    colorText: '#11201A',
    colorTextSecondary: '#66736C',
    colorTextTertiary: '#8D978F',
    colorBorder: '#E2E4DC',
    colorBorderSecondary: '#EDEEE8',
    colorBgLayout: '#F4F2EA',
    colorBgContainer: '#FFFFFF',
    colorFillAlter: '#F8F7F2',
    colorFillSecondary: '#F1F0EA',
    borderRadius: 12,
    borderRadiusLG: 18,
    borderRadiusSM: 9,
    borderRadiusXS: 6,
    fontFamily: FONT,
    fontFamilyCode: "var(--font-geist-mono), ui-monospace, monospace",
    fontSize: 13.5,
    controlHeight: 38,
    controlHeightLG: 46,
    controlHeightSM: 30,
    lineWidthFocus: 3,
    controlOutline: 'rgba(15,107,67,0.14)',
    boxShadow: '0 18px 48px -18px rgba(10,48,32,0.28), 0 2px 6px -2px rgba(10,48,32,0.08)',
    boxShadowSecondary: '0 24px 60px -20px rgba(10,48,32,0.32), 0 4px 10px -4px rgba(10,48,32,0.1)',
    motionDurationMid: '0.22s',
    motionEaseInOut: 'cubic-bezier(0.22, 1, 0.36, 1)',
  },
  components: {
    Button: { primaryShadow: '0 6px 16px -8px rgba(15,107,67,0.7)', defaultShadow: 'none', dangerShadow: 'none', fontWeight: 600, paddingInline: 16 },
    Table: {
      headerBg: 'transparent', headerColor: '#7A857E', headerSplitColor: 'transparent', rowHoverBg: '#F4FAF5',
      borderColor: '#EFEFEA', cellPaddingBlock: 13, cellPaddingBlockMD: 12, cellPaddingBlockSM: 9, headerBorderRadius: 0,
    },
    Tabs: { itemSelectedColor: '#0A3A28', inkBarColor: '#0F6B43', titleFontSize: 14, itemColor: '#66736C', itemHoverColor: '#0A3A28', horizontalItemGutter: 26 },
    Segmented: { itemSelectedBg: '#FFFFFF', trackBg: '#ECEBE3', trackPadding: 3, itemColor: '#5A665F', borderRadius: 11, borderRadiusSM: 9 },
    Drawer: { footerPaddingBlock: 14 },
    Modal: { borderRadiusLG: 22, titleFontSize: 18, contentPadding: '22px 26px' },
    Switch: { colorPrimary: '#0F6B43', colorPrimaryHover: '#0A3A28' },
    Tag: { defaultBg: '#F1F0EA' },
    Select: { optionSelectedBg: '#E9F5EC', optionActiveBg: '#F4FAF5' },
    Input: { activeShadow: '0 0 0 3px rgba(15,107,67,0.12)' },
    Popover: { borderRadiusLG: 18 },
    Dropdown: { borderRadiusLG: 14, paddingBlock: 8 },
    Tooltip: { colorBgSpotlight: '#0A3A28', borderRadius: 9 },
    Notification: { borderRadiusLG: 18 },
    Progress: { defaultColor: '#0F6B43', remainingColor: '#EDEEE8' },
    Tour: { borderRadius: 18 },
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
      <App notification={{ placement: 'bottomRight', bottom: 88, stack: { threshold: 2 } }}>
        <SimLoop />
        {children}
      </App>
    </ConfigProvider>
  );
}

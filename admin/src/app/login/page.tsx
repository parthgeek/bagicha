'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { App, Button, Form, Input, Segmented } from 'antd';
import { ArrowRightOutlined, LockOutlined, MailOutlined, MobileOutlined } from '@ant-design/icons';
import { useStore } from '@/lib/store';
import { ROLE_HOME, ROLE_LABEL } from '@/lib/rbac';
import { DEMO_USERS } from '@/mock/data';
import { Art, BrandMark } from '@/components/ui';
import type { ArtName } from '@/lib/nav';
import type { Role } from '@/lib/types';

const ROLE_HINT: Record<Role, string> = {
  admin: 'Everything',
  manager: 'Orders, riders, stock',
  picker: 'Packing station only',
  ops: 'Orders, customers, support',
  finance: 'Payments, cash, reports',
};
const ROLE_ART: Record<Role, ArtName> = { admin: 'settings', manager: 'dashboard', picker: 'packing', ops: 'support', finance: 'payments' };
const FLOAT: ArtName[] = ['orders', 'packing', 'dispatch', 'inventory', 'payments', 'reports'];
const EASE = [0.22, 1, 0.36, 1] as const;

export default function LoginPage() {
  const router = useRouter();
  const booted = useStore((s) => s.booted);
  const session = useStore((s) => s.session);
  const login = useStore((s) => s.login);
  const { message } = App.useApp();
  const [mode, setMode] = useState<'email' | 'otp'>('email');
  const [role, setRole] = useState<Role>('manager');
  const [email, setEmail] = useState(DEMO_USERS.manager.email);
  const [password, setPassword] = useState('bagicha@123');
  const [phone, setPhone] = useState(DEMO_USERS.manager.phone);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (booted && session) router.replace(ROLE_HOME[session.role]);
  }, [booted, session, router]);

  const pick = (r: Role) => {
    setRole(r);
    setEmail(DEMO_USERS[r].email);
    setPhone(DEMO_USERS[r].phone);
    setOtpSent(false);
    setOtp('');
  };

  const finish = (r: Role) => {
    setLoading(true);
    setTimeout(() => {
      login(r);
      message.success(`Welcome, ${DEMO_USERS[r].name.split(' ')[0]}`);
      router.replace(ROLE_HOME[r]);
    }, 450);
  };

  const submitEmail = () => {
    const r = (Object.keys(DEMO_USERS) as Role[]).find((k) => DEMO_USERS[k].email === email.trim().toLowerCase());
    if (!r) return message.error('No team member with that email. Use one of the demo accounts.');
    if (password.length < 6) return message.error('Wrong password');
    finish(r);
  };

  const submitOtp = () => {
    const digits = (s: string) => s.replace(/\D/g, '').slice(-10);
    const r = (Object.keys(DEMO_USERS) as Role[]).find((k) => digits(DEMO_USERS[k].phone) === digits(phone));
    if (!r) return message.error('This mobile number is not registered with the store team.');
    if (!otpSent) {
      setOtpSent(true);
      message.info('OTP sent by SMS (demo OTP: 123456)');
      return;
    }
    if (otp.length !== 6) return message.error('Enter the 6-digit OTP');
    finish(r);
  };

  return (
    <div className="login">
      <motion.div className="login-art" initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, ease: EASE }}>
        <div className="brand" style={{ zIndex: 1 }}>
          <BrandMark size={44} />
          <div>
            <div className="brand-name" style={{ fontSize: 26 }}>Bagicha</div>
            <div className="brand-sub">Store Ops 2.0</div>
          </div>
        </div>
        <div className="login-float" aria-hidden>
          {FLOAT.map((a, i) => (
            <motion.div key={a} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: [0, -6, 0] }} transition={{ opacity: { delay: 0.2 + i * 0.08, duration: 0.6 }, y: { delay: 0.2 + i * 0.08, duration: 5 + i * 0.4, repeat: Infinity, ease: 'easeInOut' } }}>
              <Art name={a} size={92} tile={false} />
            </motion.div>
          ))}
        </div>
        <div style={{ marginTop: 'auto', zIndex: 1 }}>
          <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.7, ease: EASE }}>
            From farm crate to doorstep in <em>14 minutes</em>.
          </motion.h1>
          <p className="mt16">Live orders, the packing line, riders, fresh stock and the money. One calm screen for the whole Baner store.</p>
          <div className="login-stats">
            <div><b>14 min</b><span>delivery promise</span></div>
            <div><b>&lt; 2 min</b><span>pick &amp; pack</span></div>
            <div><b>2–3 km</b><span>delivery zone</span></div>
          </div>
        </div>
        <div className="login-thumbs" style={{ marginTop: 36 }}>
          {['spinach', 'tomato', 'mango', 'milk', 'broccoli', 'eggs', 'coriander'].map((p) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p} src={`/products/${p}.webp`} alt={p} />
          ))}
        </div>
      </motion.div>

      <div className="login-form-wrap">
        <motion.div className="login-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.6, ease: EASE }}>
          <h2>Welcome back</h2>
          <p className="muted" style={{ marginTop: 0, fontSize: 14 }}>Sign in to Bagicha Farm Store · Baner, Pune</p>

          <div className="small sb mt24 mb8">Choose a demo account</div>
          <div className="role-chips">
            {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
              <button key={r} type="button" className={`role-chip ${role === r ? 'on' : ''}`} onClick={() => pick(r)}>
                <Art name={ROLE_ART[r]} size={34} />
                <span style={{ minWidth: 0 }}>
                  <b>{ROLE_LABEL[r]}</b>
                  <span>{DEMO_USERS[r].name} · {ROLE_HINT[r]}</span>
                </span>
              </button>
            ))}
          </div>

          <Segmented
            className="mt20"
            block
            value={mode}
            onChange={(v) => setMode(v as 'email' | 'otp')}
            options={[{ label: 'Email & password', value: 'email' }, { label: 'Mobile OTP', value: 'otp' }]}
          />

          {mode === 'email' ? (
            <Form layout="vertical" className="mt16" onFinish={submitEmail} requiredMark={false}>
              <Form.Item label="Work email">
                <Input size="large" prefix={<MailOutlined className="muted" />} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
              </Form.Item>
              <Form.Item label="Password">
                <Input.Password size="large" prefix={<LockOutlined className="muted" />} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
              </Form.Item>
              <Button type="primary" size="large" block htmlType="submit" loading={loading} icon={<ArrowRightOutlined />} iconPlacement="end">Sign in</Button>
            </Form>
          ) : (
            <Form layout="vertical" className="mt16" onFinish={submitOtp} requiredMark={false}>
              <Form.Item label="Mobile number">
                <Input size="large" prefix={<MobileOutlined className="muted" />} value={phone} onChange={(e) => { setPhone(e.target.value); setOtpSent(false); }} />
              </Form.Item>
              {otpSent && (
                <Form.Item label="6-digit OTP" extra="Demo: any 6 digits work, e.g. 123456">
                  <Input.OTP size="large" length={6} value={otp} onChange={setOtp} />
                </Form.Item>
              )}
              <Button type="primary" size="large" block htmlType="submit" loading={loading}>{otpSent ? 'Verify & sign in' : 'Send OTP'}</Button>
            </Form>
          )}
          <p className="muted xs mt16">Prototype: no real authentication. You land on the home screen for the chosen role, and can switch roles later from the top bar.</p>
        </motion.div>
      </div>
    </div>
  );
}

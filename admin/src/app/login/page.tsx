'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { App, Button, Form, Input, Segmented } from 'antd';
import { LockOutlined, MailOutlined, MobileOutlined } from '@ant-design/icons';
import { useStore } from '@/lib/store';
import { ROLE_HOME, ROLE_LABEL } from '@/lib/rbac';
import { DEMO_USERS } from '@/mock/data';
import { BrandMark } from '@/components/ui';
import type { Role } from '@/lib/types';

const ROLE_HINT: Record<Role, string> = {
  admin: 'Everything',
  manager: 'Orders, dispatch, stock',
  picker: 'Packing station only',
  ops: 'Orders, customers, support',
  finance: 'Payments, COD, reports',
};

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
      <div className="login-art">
        <div className="brand" style={{ zIndex: 1 }}>
          <BrandMark size={44} />
          <div>
            <div className="brand-name" style={{ fontSize: 26 }}>Bagicha</div>
            <div className="brand-sub">Store Ops</div>
          </div>
        </div>
        <div style={{ marginTop: 'auto', zIndex: 1 }}>
          <h1>From farm crate to doorstep in <em>14 minutes</em>.</h1>
          <p className="mt16">Run the Baner dark store: live orders, the packing line, riders, fresh stock and the money, all in one place.</p>
          <div className="login-stats">
            <div><b>14 min</b><span>delivery promise</span></div>
            <div><b>&lt; 2 min</b><span>pick & pack target</span></div>
            <div><b>2–3 km</b><span>delivery zone</span></div>
          </div>
        </div>
        <div className="login-thumbs" style={{ marginTop: 40 }}>
          {['spinach', 'tomato', 'mango', 'milk', 'broccoli', 'eggs', 'coriander'].map((p) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p} src={`/products/${p}.webp`} alt="" />
          ))}
        </div>
      </div>

      <div className="login-form-wrap">
        <div className="login-card">
          <h2>Sign in to your store</h2>
          <p className="muted" style={{ marginTop: 0 }}>Bagicha Farm Store · Baner, Pune</p>

          <div className="small sb mt20 mb8">Demo account</div>
          <div className="role-chips">
            {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
              <button key={r} type="button" className={`role-chip ${role === r ? 'on' : ''}`} onClick={() => pick(r)}>
                <b>{ROLE_LABEL[r]}</b>
                <span>{DEMO_USERS[r].name} · {ROLE_HINT[r]}</span>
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
                <Input size="large" prefix={<MailOutlined className="muted" />} value={email} onChange={(e) => setEmail(e.target.value)} />
              </Form.Item>
              <Form.Item label="Password">
                <Input.Password size="large" prefix={<LockOutlined className="muted" />} value={password} onChange={(e) => setPassword(e.target.value)} />
              </Form.Item>
              <Button type="primary" size="large" block htmlType="submit" loading={loading}>Sign in</Button>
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
          <p className="muted xs mt16">Prototype: no real authentication. You land on the home screen for the selected role and can switch roles from the top bar.</p>
        </div>
      </div>
    </div>
  );
}

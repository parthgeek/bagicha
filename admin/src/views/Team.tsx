'use client';
import { useState } from 'react';
import { App, Button, Form, Input, Modal, Select, Switch, Table } from 'antd';
import { MailOutlined, UserAddOutlined } from '@ant-design/icons';
import { useStore } from '@/lib/store';
import { ROLE_LABEL } from '@/lib/rbac';
import { ago, date } from '@/lib/format';
import type { Role } from '@/lib/types';
import { Avatar, Badge, PageHeader, useNow } from '@/components/ui';

const ROLE_SCOPE: Record<Role, string> = {
  admin: 'Everything, including team and catalog',
  manager: 'Orders, packing, dispatch, inventory, store settings',
  picker: 'Packing station only (tablet)',
  ops: 'Orders, customers, support tickets, refund requests',
  finance: 'Payments, refund approval, COD, reports',
};

export default function Team() {
  const team = useStore((s) => s.team);
  const invite = useStore((s) => s.inviteMember);
  const setStatus = useStore((s) => s.setMemberStatus);
  const setRole = useStore((s) => s.setMemberRole);
  const session = useStore((s) => s.session);
  const now = useNow();
  const { message } = App.useApp();
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();

  return (
    <div>
      <PageHeader title="Team & roles" sub="People who can sign in to Store Ops, and what each role can see." actions={<Button type="primary" icon={<UserAddOutlined />} onClick={() => setOpen(true)}>Invite member</Button>} />
      <div className="grid3 mb16" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
        {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
          <div key={r} className="kpi">
            <div className="lbl">{ROLE_LABEL[r]}</div>
            <div className="val">{team.filter((m) => m.role === r && m.status === 'active').length}</div>
            <div className="foot">{ROLE_SCOPE[r]}</div>
          </div>
        ))}
      </div>
      <div className="panel tight">
        <Table
          rowKey="id"
          dataSource={team}
          pagination={false}
          columns={[
            { title: 'Member', key: 'n', render: (_, m) => <div className="row"><Avatar name={m.name} size="sm" /><div><div className="sb">{m.name}{m.email === session?.email && <span className="muted xs"> (you)</span>}</div><div className="xs muted">{m.email}</div></div></div> },
            { title: 'Role', key: 'r', render: (_, m) => <Select size="small" style={{ width: 170 }} value={m.role} disabled={m.email === session?.email} onChange={(r: Role) => { setRole(m.id, r); message.success(`${m.name} is now ${ROLE_LABEL[r]}`); }} options={(Object.keys(ROLE_LABEL) as Role[]).map((r) => ({ value: r, label: ROLE_LABEL[r] }))} /> },
            { title: 'Status', key: 's', render: (_, m) => m.status === 'active' ? <Badge tone="green" dot>Active</Badge> : m.status === 'invited' ? <Badge tone="blue" dot>Invite sent</Badge> : <Badge tone="gray" dot>Deactivated</Badge> },
            { title: 'Last active', key: 'l', render: (_, m) => (m.lastActive ? (now - m.lastActive < 90_000 ? <span style={{ color: 'var(--g700)' }} className="sb">Online</span> : ago(m.lastActive, now)) : <span className="muted">Never</span>) },
            { title: 'Added', dataIndex: 'invitedAt', render: (v) => date(v) },
            {
              title: 'Active',
              key: 'a',
              render: (_, m) =>
                m.status === 'invited' ? (
                  <Button size="small" icon={<MailOutlined />} onClick={() => message.success(`Invite re-sent to ${m.email}`)}>Resend</Button>
                ) : (
                  <Switch size="small" checked={m.status === 'active'} disabled={m.email === session?.email} onChange={(on) => { setStatus(m.id, on ? 'active' : 'deactivated'); message.info(`${m.name} ${on ? 'reactivated' : 'deactivated and signed out'}`); }} />
                ),
            },
          ]}
        />
      </div>
      <Modal
        open={open}
        title="Invite a team member"
        okText="Send invite"
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
      >
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          initialValues={{ role: 'picker' }}
          onFinish={(v) => {
            invite({ name: v.name, email: v.email, role: v.role });
            message.success(`Invite sent to ${v.email}`);
            form.resetFields();
            setOpen(false);
          }}
        >
          <Form.Item name="name" label="Full name" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="email" label="Work email" rules={[{ required: true, type: 'email' }]}><Input placeholder="name@bagicha.farm" /></Form.Item>
          <Form.Item name="role" label="Role" extra="Pickers sign in on the packing tablet with a mobile OTP.">
            <Select options={(Object.keys(ROLE_LABEL) as Role[]).map((r) => ({ value: r, label: <span>{ROLE_LABEL[r]} <span className="muted xs">· {ROLE_SCOPE[r]}</span></span> }))} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

'use client';
import { useMemo, useState } from 'react';
import { Input, Segmented, Table } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { useStore } from '@/lib/store';
import { useUi } from '@/lib/ui-store';
import { date, inr } from '@/lib/format';
import { Avatar, Badge, Kpi, PageHeader, useNow } from '@/components/ui';

export default function Customers() {
  const customers = useStore((s) => s.customers);
  const orders = useStore((s) => s.orders);
  const refunds = useStore((s) => s.refunds);
  const openCustomer = useUi((s) => s.openCustomer);
  const now = useNow();
  const [q, setQ] = useState('');
  const [f, setF] = useState('all');

  const rows = useMemo(() => {
    return customers
      .map((c) => {
        const live = orders.filter((o) => o.customerId === c.id);
        const ids = new Set(live.map((o) => o.id));
        const hist = c.history.filter((h) => !ids.has(h.id));
        const all = [...live.map((o) => ({ at: o.createdAt, total: o.bill.total, ok: o.state === 'DELIVERED' })), ...hist.map((h) => ({ at: h.at, total: h.total, ok: h.status === 'DELIVERED' }))];
        return {
          ...c,
          orders: all.length,
          spend: all.filter((x) => x.ok).reduce((s, x) => s + x.total, 0),
          last: Math.max(...all.map((x) => x.at), 0),
          refunds: refunds.filter((r) => r.customerId === c.id && r.status !== 'REJECTED').reduce((s, r) => s + r.amount, 0),
          area: c.addresses[0].area,
        };
      })
      .filter((c) => !q || `${c.name} ${c.phone} ${c.email} ${c.area}`.toLowerCase().replace(/\s/g, '').includes(q.toLowerCase().replace(/\s/g, '')))
      .filter((c) => f === 'all' || (f === 'blocked' ? c.blocked : f === 'new' ? now - c.joinedAt < 30 * 86400_000 : c.orders >= 8));
  }, [customers, orders, refunds, q, f, now]);

  const newM = customers.filter((c) => now - c.joinedAt < 30 * 86400_000).length;
  const repeat = rows.filter((c) => c.orders > 1).length;

  return (
    <div>
      <PageHeader title="Customers" sub="Everyone who has ordered from the Baner store." />
      <div className="grid4 mb16">
        <Kpi label="Customers" value={customers.length} foot="With at least one order" />
        <Kpi label="New in 30 days" value={newM} />
        <Kpi label="Repeat customers" value={`${Math.round((repeat / Math.max(1, rows.length)) * 100)}%`} foot="2+ orders" />
        <Kpi label="Blocked" value={customers.filter((c) => c.blocked).length} tone={customers.some((c) => c.blocked) ? 'warn' : undefined} />
      </div>
      <div className="panel tight">
        <div className="row wrap" style={{ padding: 14, gap: 10 }}>
          <Input allowClear prefix={<SearchOutlined className="muted" />} placeholder="Name, phone, email or area" style={{ width: 300 }} value={q} onChange={(e) => setQ(e.target.value)} />
          <Segmented value={f} onChange={(v) => setF(String(v))} options={[{ label: 'All', value: 'all' }, { label: 'Loyal (8+ orders)', value: 'loyal' }, { label: 'New', value: 'new' }, { label: 'Blocked', value: 'blocked' }]} />
        </div>
        <Table
          rowKey="id"
          dataSource={rows}
          pagination={{ pageSize: 15, showSizeChanger: false }}
          onRow={(c) => ({ className: 'clickable', onClick: () => openCustomer(c.id) })}
          columns={[
            { title: 'Customer', key: 'n', render: (_, c) => <div className="row"><Avatar name={c.name} size="sm" /><div><div className="sb">{c.name}</div><div className="xs muted">{c.email}</div></div></div> },
            { title: 'Phone', dataIndex: 'phone', render: (v) => <span className="num" style={{ whiteSpace: 'nowrap' }}>{v}</span> },
            { title: 'Area', dataIndex: 'area' },
            { title: 'Orders', dataIndex: 'orders', align: 'right', sorter: (a, b) => a.orders - b.orders },
            { title: 'Total spend', dataIndex: 'spend', align: 'right', render: (v) => <b className="num">{inr(v)}</b>, sorter: (a, b) => a.spend - b.spend, defaultSortOrder: 'descend' },
            { title: 'Refunds', dataIndex: 'refunds', align: 'right', render: (v) => (v ? <span className="num">{inr(v)}</span> : <span className="muted">–</span>) },
            { title: 'Last order', dataIndex: 'last', render: (v) => (v ? date(v) : '–'), sorter: (a, b) => a.last - b.last },
            { title: 'Since', dataIndex: 'joinedAt', render: (v) => date(v) },
            { title: 'Status', key: 's', render: (_, c) => (c.blocked ? <Badge tone="red" dot>Blocked</Badge> : <Badge tone="green" dot>Active</Badge>) },
          ]}
        />
      </div>
    </div>
  );
}

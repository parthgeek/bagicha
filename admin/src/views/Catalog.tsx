'use client';
import { useMemo, useState } from 'react';
import { App, Button, Drawer, Form, Input, InputNumber, Select, Switch, Table, Tabs, Upload } from 'antd';
import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, DownloadOutlined, EditOutlined, InboxOutlined, PlusOutlined, SearchOutlined, FileTextOutlined } from '@ant-design/icons';
import { useStore, type VariantInput } from '@/lib/store';
import { downloadCsv, parseCsv } from '@/lib/csv';
import { inr } from '@/lib/format';
import { ean13 } from '@/lib/biz';
import type { Category, CategoryId, Product, Sku } from '@/lib/types';
import { Badge, PageHeader, Thumb } from '@/components/ui';

const IMAGES = ['spinach', 'microgreens', 'tomato', 'cucumber', 'capsicum', 'cauliflower', 'okra', 'brinjal', 'lauki', 'carrot', 'potato', 'onion', 'broccoli', 'corn', 'coriander', 'ginger', 'garlic', 'chilli', 'lemon', 'banana', 'apple', 'mango', 'pomegranate', 'paneer', 'milk', 'eggs', 'honey'].map((n) => `/products/${n}.webp`);
const disc = (mrp: number, price: number) => (mrp > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0);

export default function Catalog() {
  const [edit, setEdit] = useState<{ product?: Product } | null>(null);
  return (
    <div>
      <PageHeader
        title="Catalog & pricing"
        sub="Products shown in the customer app, their pack sizes, prices and farm source."
        actions={<Button type="primary" icon={<PlusOutlined />} onClick={() => setEdit({})}>Add product</Button>}
      />
      <div className="panel tight">
        <Tabs
          tabBarStyle={{ padding: '0 18px', marginBottom: 0 }}
          items={[
            { key: 'products', label: 'Products', children: <ProductsTab onEdit={(p) => setEdit({ product: p })} /> },
            { key: 'categories', label: 'Categories', children: <CategoriesTab /> },
            { key: 'bulk', label: 'Bulk upload (CSV)', children: <BulkTab /> },
          ]}
        />
      </div>
      {edit && <ProductForm product={edit.product} onClose={() => setEdit(null)} />}
    </div>
  );
}

function ProductsTab({ onEdit }: { onEdit: (p: Product) => void }) {
  const products = useStore((s) => s.products);
  const skus = useStore((s) => s.skus);
  const categories = useStore((s) => s.categories);
  const setPublished = useStore((s) => s.setPublished);
  const { message } = App.useApp();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>();
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const rows = useMemo(
    () => products.filter((p) => (!q || `${p.name} ${p.local} ${p.farm}`.toLowerCase().includes(q.toLowerCase())) && (!cat || p.category === cat)).sort((a, b) => (categories.find((c) => c.id === a.category)?.order ?? 0) - (categories.find((c) => c.id === b.category)?.order ?? 0)),
    [products, q, cat, categories],
  );
  return (
    <div>
      <div className="row wrap" style={{ padding: 14, gap: 10 }}>
        <Input allowClear prefix={<SearchOutlined className="muted" />} placeholder="Search products or farms" style={{ width: 260 }} value={q} onChange={(e) => setQ(e.target.value)} />
        <Select allowClear placeholder="Category" style={{ width: 200 }} value={cat} onChange={setCat} options={categories.map((c) => ({ value: c.id, label: c.name }))} />
        <div className="grow" />
        <span className="muted small">{rows.length} products · {skus.length} SKUs</span>
        <Button icon={<DownloadOutlined />} onClick={() => downloadCsv('bagicha-catalog', skus.map((s) => { const p = products.find((x) => x.id === s.productId)!; return { sku: s.id, name: p.name, hindi_name: p.local, category: p.category, unit: s.unit, mrp: s.mrp, price: s.price, discount_pct: disc(s.mrp, s.price), farm: p.farm, published: p.published }; }))}>Export CSV</Button>
      </div>
      <Table
        rowKey="id"
        dataSource={rows}
        pagination={false}
        columns={[
          { title: 'Product', key: 'p', render: (_, p) => <div className="prod-cell"><Thumb src={p.image} size="lg" /><div><div className="nm">{p.name}</div><div className="sub">{p.local}</div></div></div> },
          { title: 'Category', dataIndex: 'category', render: (c: CategoryId) => <Badge tone="gray">{catName[c]}</Badge> },
          {
            title: 'Pack sizes · MRP → price',
            key: 'v',
            render: (_, p) => (
              <div className="col" style={{ gap: 4 }}>
                {skus.filter((s) => s.productId === p.id).map((s) => (
                  <div key={s.id} className="row small" style={{ gap: 8 }}>
                    <span style={{ width: 130 }} className="sb">{s.unit}</span>
                    <span className="muted num" style={{ textDecoration: 'line-through', width: 44, textAlign: 'right' }}>{inr(s.mrp)}</span>
                    <b className="num" style={{ width: 44, textAlign: 'right' }}>{inr(s.price)}</b>
                    <Badge tone="green">{disc(s.mrp, s.price)}% off</Badge>
                    {!s.inApp && <Badge tone="red">OOS</Badge>}
                  </div>
                ))}
              </div>
            ),
          },
          { title: 'Farm source', key: 'f', render: (_, p) => <div><div className="small sb">{p.farm}</div><div className="xs muted">{p.harvest}</div></div> },
          { title: 'Published', key: 'pub', render: (_, p) => <Switch checked={p.published} onChange={(v) => { setPublished(p.id, v); message.info(`${p.name} ${v ? 'published' : 'hidden from the app'}`); }} /> },
          { title: '', key: 'e', render: (_, p) => <Button size="small" icon={<EditOutlined />} onClick={() => onEdit(p)}>Edit</Button> },
        ]}
      />
    </div>
  );
}

interface FormValues {
  name: string;
  local: string;
  category: CategoryId;
  farm: string;
  harvest: string;
  shelfLifeHrs: number;
  description: string;
  image: string;
  published: boolean;
  variants: (VariantInput & { id?: string })[];
}

function ProductForm({ product, onClose }: { product?: Product; onClose: () => void }) {
  const skus = useStore((s) => s.skus);
  const categories = useStore((s) => s.categories);
  const save = useStore((s) => s.saveProduct);
  const { message } = App.useApp();
  const [form] = Form.useForm<FormValues>();
  const image = Form.useWatch('image', form);
  const variants = Form.useWatch('variants', form);
  const initial: Partial<FormValues> = product
    ? { ...product, variants: skus.filter((s) => s.productId === product.id).map((s) => ({ id: s.id, unit: s.unit, mrp: s.mrp, price: s.price, threshold: s.threshold, inApp: s.inApp })) }
    : { category: 'daily', published: true, shelfLifeHrs: 72, image: IMAGES[2], harvest: 'Today', farm: 'Bagicha Home Farm', variants: [{ id: '', unit: '500 g', mrp: 0, price: 0, threshold: 8, inApp: true }, { id: '', unit: '1 kg', mrp: 0, price: 0, threshold: 6, inApp: true }] };

  const submit = (v: FormValues) => {
    const id = product?.id ?? v.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const p: Product = { id, name: v.name, local: v.local, category: v.category, image: v.image, farm: v.farm, harvest: v.harvest, shelfLifeHrs: v.shelfLifeHrs, published: v.published, description: v.description ?? '' };
    const vs = v.variants.map((x, i) => ({ ...x, id: x.id || `${id}-${x.unit.replace(/[^a-z0-9]/gi, '').toLowerCase() || i}` }));
    save(p, vs as VariantInput[]);
    message.success(`${p.name} saved with ${vs.length} pack size${vs.length > 1 ? 's' : ''}`);
    onClose();
  };

  return (
    <Drawer
      open
      onClose={onClose}
      size={640}
      title={product ? `Edit ${product.name}` : 'Add product'}
      footer={<div className="row" style={{ justifyContent: 'flex-end' }}><Button onClick={onClose}>Cancel</Button><Button type="primary" onClick={() => form.submit()}>Save product</Button></div>}
    >
      <Form form={form} layout="vertical" initialValues={initial} onFinish={submit} requiredMark="optional">
        <div className="row gap16" style={{ alignItems: 'flex-start' }}>
          <div>
            <Thumb src={image ?? IMAGES[0]} size="xl" />
          </div>
          <Form.Item name="image" label="Product image" className="grow">
            <div className="row wrap" style={{ gap: 6 }}>
              {IMAGES.map((src) => (
                <button key={src} type="button" onClick={() => form.setFieldValue('image', src)} style={{ border: image === src ? '2px solid var(--g700)' : '1px solid var(--line)', borderRadius: 10, padding: 0, background: 'none', cursor: 'pointer' }}>
                  <Thumb src={src} size="sm" />
                </button>
              ))}
              <Upload beforeUpload={() => { message.info('Image upload goes to object storage once the API exists.'); return false; }} showUploadList={false}>
                <Button size="small" icon={<PlusOutlined />}>Upload</Button>
              </Upload>
            </div>
          </Form.Item>
        </div>
        <div className="grid2" style={{ gap: 12 }}>
          <Form.Item name="name" label="Name" rules={[{ required: true }]}><Input placeholder="Desi Tomato" /></Form.Item>
          <Form.Item name="local" label="Hindi name" rules={[{ required: true }]}><Input placeholder="टमाटर · Tamatar" /></Form.Item>
          <Form.Item name="category" label="Category" rules={[{ required: true }]}><Select options={categories.map((c) => ({ value: c.id, label: c.name }))} /></Form.Item>
          <Form.Item name="farm" label="Source farm" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="harvest" label="Harvest note (shown in app)"><Input placeholder="5:40 AM today" /></Form.Item>
          <Form.Item name="shelfLifeHrs" label="Shelf life (hours)" extra="Sets sell-by for new batches"><InputNumber min={1} style={{ width: '100%' }} /></Form.Item>
        </div>
        <Form.Item name="description" label="Description"><Input.TextArea rows={2} /></Form.Item>

        <div className="row-sb mb8"><b>Pack sizes</b><span className="muted xs">Each pack size is its own SKU with its own stock</span></div>
        <Form.List name="variants" rules={[{ validator: async (_, v) => { if (!v?.length) throw new Error('Add at least one pack size'); } }]}>
          {(fields, { add, remove }, { errors }) => (
            <>
              {fields.map((f, i) => {
                const v = variants?.[i];
                return (
                  <div key={f.key} className="panel" style={{ padding: '12px 14px', marginBottom: 8 }}>
                    <div className="row" style={{ alignItems: 'flex-end', gap: 10 }}>
                      <Form.Item name={[f.name, 'unit']} label="Pack size" rules={[{ required: true }]} style={{ marginBottom: 0, width: 150 }}><Input placeholder="500 g" /></Form.Item>
                      <Form.Item name={[f.name, 'mrp']} label="MRP ₹" rules={[{ required: true }]} style={{ marginBottom: 0, width: 90 }}><InputNumber min={0} style={{ width: '100%' }} /></Form.Item>
                      <Form.Item name={[f.name, 'price']} label="Selling ₹" rules={[{ required: true }, { validator: async (_, val) => { if (v && val > v.mrp) throw new Error('Above MRP'); } }]} style={{ marginBottom: 0, width: 90 }}><InputNumber min={0} style={{ width: '100%' }} /></Form.Item>
                      <Form.Item name={[f.name, 'threshold']} label="Low at" style={{ marginBottom: 0, width: 70 }}><InputNumber min={0} style={{ width: '100%' }} /></Form.Item>
                      <Form.Item name={[f.name, 'inApp']} label="In app" valuePropName="checked" style={{ marginBottom: 0 }}><Switch size="small" /></Form.Item>
                      <div className="grow" style={{ paddingBottom: 6 }}>{v && v.mrp > 0 && <Badge tone="green">{disc(v.mrp, v.price ?? 0)}% off</Badge>}</div>
                      <Button type="text" danger icon={<DeleteOutlined />} onClick={() => remove(f.name)} disabled={fields.length === 1} />
                    </div>
                  </div>
                );
              })}
              <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add({ id: '', unit: '', mrp: 0, price: 0, threshold: 5, inApp: true })}>Add pack size</Button>
              <Form.ErrorList errors={errors} />
            </>
          )}
        </Form.List>
        <Form.Item name="published" label="Published in the customer app" valuePropName="checked" className="mt16"><Switch /></Form.Item>
      </Form>
    </Drawer>
  );
}

function CategoriesTab() {
  const categories = useStore((s) => s.categories);
  const products = useStore((s) => s.products);
  const save = useStore((s) => s.saveCategories);
  const { message } = App.useApp();
  const list = [...categories].sort((a, b) => a.order - b.order);
  const move = (i: number, d: number) => {
    const next = [...list];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    save(next.map((c, k) => ({ ...c, order: k + 1 })));
  };
  const patch = (id: string, p: Partial<Category>) => save(categories.map((c) => (c.id === id ? { ...c, ...p } : c)));
  return (
    <div style={{ padding: 18 }}>
      <p className="muted small" style={{ marginTop: 0 }}>Display order is the order of the category rail on the customer app home screen.</p>
      <div className="col" style={{ gap: 8, maxWidth: 820 }}>
        {list.map((c, i) => (
          <div key={c.id} className="cat-card">
            <span className="queue-pos">{c.order}</span>
            <Thumb src={c.image} size="lg" />
            <Input value={c.name} onChange={(e) => patch(c.id, { name: e.target.value })} style={{ width: 240 }} />
            <Select value={c.image} style={{ width: 150 }} onChange={(image) => patch(c.id, { image })} options={IMAGES.map((src) => ({ value: src, label: <span className="row"><Thumb src={src} size="sm" />{src.split('/').pop()?.replace('.webp', '')}</span> }))} />
            <span className="muted small grow">{products.filter((p) => p.category === c.id).length} products</span>
            <span className="row small">Visible <Switch size="small" checked={c.visible} onChange={(visible) => { patch(c.id, { visible }); message.info(`${c.name} ${visible ? 'shown' : 'hidden'} in the app`); }} /></span>
            <Button size="small" icon={<ArrowUpOutlined />} disabled={i === 0} onClick={() => move(i, -1)} />
            <Button size="small" icon={<ArrowDownOutlined />} disabled={i === list.length - 1} onClick={() => move(i, 1)} />
          </div>
        ))}
      </div>
    </div>
  );
}

const TEMPLATE = 'name,hindi_name,category,unit,mrp,price,farm\n';
const SAMPLE = `${TEMPLATE}Red Amaranth,लाल चौलाई · Lal Chaulai,leafy,1 bunch (200 g),35,28,Bagicha Home Farm
Methi Leaves,मेथी · Methi,leafy,1 bunch (150 g),25,20,Bagicha Home Farm
Cherry Tomato,चेरी टमाटर · Cherry Tamatar,exotic,200 g box,89,69,Bagicha Polyhouse
Zucchini,ज़ुकीनी · Zucchini,exotic,500 g,120,140,Bagicha Polyhouse
Purple Cabbage,,veggies,1 pc,60,49,Shinde Organics
Sweet Potato,शकरकंद · Shakarkand,roots,500 g,45,38,Pawar Farms
Desi Tomato,टमाटर · Tamatar,daily,2 kg,150,112,Kale Farms
`;

interface Row { line: number; name: string; local: string; category: string; unit: string; mrp: number; price: number; farm: string; errors: string[] }

function BulkTab() {
  const categories = useStore((s) => s.categories);
  const products = useStore((s) => s.products);
  const importProducts = useStore((s) => s.importProducts);
  const { message } = App.useApp();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [file, setFile] = useState<string>();

  const load = (text: string, name: string) => {
    const grid = parseCsv(text);
    const [head, ...body] = grid;
    const idx = (k: string) => head.map((h) => h.toLowerCase()).indexOf(k);
    const need = ['name', 'hindi_name', 'category', 'unit', 'mrp', 'price', 'farm'];
    const missing = need.filter((k) => idx(k) < 0);
    if (missing.length) return message.error(`Missing columns: ${missing.join(', ')}`);
    const cats = new Set(categories.map((c) => c.id as string));
    setFile(name);
    setRows(
      body.map((r, i) => {
        const get = (k: string) => r[idx(k)] ?? '';
        const mrp = Number(get('mrp'));
        const price = Number(get('price'));
        const errors: string[] = [];
        if (!get('name')) errors.push('Name is required');
        if (!get('hindi_name')) errors.push('Hindi name is required');
        if (!cats.has(get('category'))) errors.push(`Unknown category “${get('category')}”`);
        if (!get('unit')) errors.push('Unit is required');
        if (!Number.isFinite(mrp) || mrp <= 0) errors.push('MRP must be a number');
        if (!Number.isFinite(price) || price <= 0) errors.push('Price must be a number');
        else if (price > mrp) errors.push('Price is above MRP');
        return { line: i + 2, name: get('name'), local: get('hindi_name'), category: get('category'), unit: get('unit'), mrp, price, farm: get('farm'), errors };
      }),
    );
  };

  const valid = rows?.filter((r) => !r.errors.length) ?? [];
  const doImport = () => {
    const out = valid.map((r, i) => {
      const pid = products.find((p) => p.name.toLowerCase() === r.name.toLowerCase())?.id ?? r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const product: Product = { id: pid, name: r.name, local: r.local, category: r.category as CategoryId, image: `/products/${r.category === 'exotic' ? 'microgreens' : r.category === 'leafy' ? 'spinach' : r.category === 'roots' ? 'carrot' : 'tomato'}.webp`, farm: r.farm, harvest: 'Today', shelfLifeHrs: 72, published: false, description: '' };
      const sku: Sku = { id: `${pid}-${r.unit.replace(/[^a-z0-9]/gi, '').toLowerCase()}`, productId: pid, unit: r.unit, mrp: r.mrp, price: r.price, barcode: ean13(`8906019${String(100 + i).padStart(5, '0')}`), shelf: `F-${1 + Math.floor(i / 6)}-${String((i % 6) + 1).padStart(2, '0')}`, inApp: true, threshold: 5, inCarts: 0 };
      return { product, sku };
    });
    const n = importProducts(out);
    message.success(`Imported ${n} rows. New products are saved unpublished so you can add photos first.`);
    setRows(null);
  };

  return (
    <div style={{ padding: 18 }}>
      <div className="row mb12">
        <Button icon={<DownloadOutlined />} onClick={() => downloadCsv('bagicha-catalog-template', [{ name: '', hindi_name: '', category: 'leafy | daily | roots | exotic | herbs | fruits | dairy', unit: '', mrp: '', price: '', farm: '' }])}>Download template</Button>
        <Button icon={<FileTextOutlined />} onClick={() => load(SAMPLE, 'sample-new-arrivals.csv')}>Load a sample file</Button>
      </div>
      {!rows ? (
        <Upload.Dragger
          accept=".csv"
          showUploadList={false}
          beforeUpload={(f) => {
            f.text().then((t) => load(t, f.name));
            return false;
          }}
        >
          <p style={{ fontSize: 34, color: 'var(--g700)', margin: 0 }}><InboxOutlined /></p>
          <p className="b">Drop a CSV here or click to choose</p>
          <p className="muted small">Columns: name, hindi_name, category, unit, mrp, price, farm. Each row is one pack size.</p>
        </Upload.Dragger>
      ) : (
        <>
          <div className="row-sb mb12">
            <span><b>{file}</b> · {rows.length} rows · <span style={{ color: 'var(--g700)' }}>{valid.length} valid</span> · <span style={{ color: 'var(--tomato-ink)' }}>{rows.length - valid.length} with errors</span></span>
            <span className="row"><Button onClick={() => setRows(null)}>Discard</Button><Button type="primary" disabled={!valid.length} onClick={doImport}>Import {valid.length} valid rows</Button></span>
          </div>
          <Table
            size="small"
            rowKey="line"
            dataSource={rows}
            pagination={false}
            rowClassName={(r) => (r.errors.length ? 'err-row' : '')}
            columns={[
              { title: 'Line', dataIndex: 'line', width: 60 },
              { title: 'Name', dataIndex: 'name', render: (v, r) => <div><b>{v}</b><div className="xs muted">{r.local}</div></div> },
              { title: 'Category', dataIndex: 'category' },
              { title: 'Unit', dataIndex: 'unit' },
              { title: 'MRP', dataIndex: 'mrp', align: 'right', render: (v) => (Number.isFinite(v) ? inr(v) : '–') },
              { title: 'Price', dataIndex: 'price', align: 'right', render: (v) => (Number.isFinite(v) ? inr(v) : '–') },
              { title: 'Farm', dataIndex: 'farm' },
              { title: 'Check', key: 'e', render: (_, r) => (r.errors.length ? <div className="col" style={{ gap: 2 }}>{r.errors.map((e) => <span key={e} className="small" style={{ color: 'var(--tomato-ink)' }}>✕ {e}</span>)}</div> : <Badge tone="green">Ready</Badge>) },
            ]}
          />
        </>
      )}
    </div>
  );
}

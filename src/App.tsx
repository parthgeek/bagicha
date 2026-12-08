import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight, BadgePercent, Banknote, Bell, Bike, Check, ChevronDown, ChevronLeft, ChevronRight,
  Clock, CreditCard, Heart, HelpCircle, History, Home, LayoutGrid, Leaf, LogOut, MapPin, MessageCircle,
  Mic, Minus, Package, Phone, Plus, Search, Send, Share2, ShieldCheck, ShoppingBag, SlidersHorizontal,
  Sprout, Star, Store, Tag, Timer, TrendingUp, User, Wallet, Zap, Smartphone, Gift, Signal, Wifi, BatteryFull,
} from 'lucide-react';
import MapArt from './MapArt';
import { ADDRESS, STORE, byId, categories, pastOrders, products, rails } from './data';
import type { CategoryId, Product } from './data';

/* ------------------------------------------------------------------ */
/* Types & helpers                                                     */
/* ------------------------------------------------------------------ */
type Tab = 'home' | 'categories' | 'orders' | 'account';
type Screen =
  | { k: 'splash' } | { k: 'login' } | { k: 'otp' } | { k: 'location' } | { k: 'main' }
  | { k: 'search' } | { k: 'product'; id: string } | { k: 'cart' } | { k: 'payment' }
  | { k: 'success' } | { k: 'tracking' } | { k: 'support' };

type Cart = Record<string, number>;
const rs = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const pct = (p: Product) => Math.round(((p.mrp - p.price) / p.mrp) * 100);

const LeafMark = ({ size = 28, color = '#0a3a28' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <path d="M6 26c0-11 7-19 20-20-1 13-9 20-20 20z" fill={color} />
    <path d="M6 26C12 20 16 16 21 11" stroke="#d6f36b" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

/* ------------------------------------------------------------------ */
/* Demo captions (only shown in ?demo mode around the phone)           */
/* ------------------------------------------------------------------ */
export const DEMO_STEPS = [
  { t: 'Fresh from our farm to your door', s: 'A quick-commerce app for one dark store, built around homegrown, organic produce.' },
  { t: 'OTP login in seconds', s: 'Phone number + one-time password. No passwords to remember.' },
  { t: 'Serviceability check', s: 'Your pin is matched to the Bagicha dark store and its delivery zone before you shop.' },
  { t: 'A home feed that feels like a farm market', s: 'Live ETA, curated rails, harvest times and offers, all from the one store’s live stock.' },
  { t: 'Browse by category', s: 'Leafy greens, daily veggies, roots, exotics, herbs, fruits and farm dairy.' },
  { t: 'Search that finds it fast', s: 'Type a few letters, English or Hindi names, and add straight from results.' },
  { t: 'Farm-traceable product pages', s: 'Every item shows the farm, harvest time and storage, so customers trust the freshness.' },
  { t: 'Cart, coupons and a clear bill', s: 'Free-delivery nudge, one-tap coupons, rider tip and transparent charges.' },
  { t: 'UPI, cards, wallets or cash', s: 'Every Indian payment option, plus cash on delivery.' },
  { t: 'Live order tracking', s: 'Packing → out for delivery → at your door, with rider location, ETA and delivery OTP.' },
  { t: 'Orders and help, always one tap away', s: 'Order history with one-tap reorder, and in-app support chat.' },
];

/* ------------------------------------------------------------------ */
/* Small shared pieces                                                 */
/* ------------------------------------------------------------------ */
function StatusBar({ light }: { light?: boolean }) {
  return (
    <div className={`statusbar ${light ? 'light' : ''}`}>
      <span>9:41</span>
      <span className="icons">
        <Signal size={16} strokeWidth={2.6} />
        <Wifi size={16} strokeWidth={2.6} />
        <BatteryFull size={22} strokeWidth={2} />
      </span>
    </div>
  );
}

function AddControl({ id, cart, setQty, lg }: { id: string; cart: Cart; setQty: (id: string, q: number) => void; lg?: boolean }) {
  const q = cart[id] || 0;
  if (!q)
    return (
      <motion.button whileTap={{ scale: 0.92 }} className={lg ? 'btn' : 'add'} data-d={`add-${id}`} onClick={(e) => { e.stopPropagation(); setQty(id, 1); }}>
        {lg ? <>Add to cart <ShoppingBag size={18} /></> : 'ADD'}
      </motion.button>
    );
  return (
    <div className={`stepper ${lg ? 'lg' : ''}`} onClick={(e) => e.stopPropagation()}>
      <button data-d={`minus-${id}`} onClick={() => setQty(id, q - 1)}><Minus size={lg ? 18 : 14} strokeWidth={3} /></button>
      <motion.span key={q} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>{q}</motion.span>
      <button data-d={`plus-${id}`} onClick={() => setQty(id, q + 1)}><Plus size={lg ? 18 : 14} strokeWidth={3} /></button>
    </div>
  );
}

function ProductCard({ p, cart, setQty, open }: { p: Product; cart: Cart; setQty: (id: string, q: number) => void; open: (id: string) => void }) {
  return (
    <div className="card" data-d={`card-${p.id}`} onClick={() => open(p.id)}>
      <div className="pic">
        <img src={p.image} alt={p.name} />
        {p.tag && <span className="badge">{p.tag}</span>}
        <span className="off">{pct(p)}%<br />OFF</span>
      </div>
      <span className="eta"><Timer size={11} strokeWidth={2.6} /> {STORE.eta} MINS</span>
      <div className="nm">{p.name}</div>
      <div className="un">{p.unit}</div>
      <div className="bot">
        <div className="price"><b>{rs(p.price)}</b><s>{rs(p.mrp)}</s></div>
        <AddControl id={p.id} cart={cart} setQty={setQty} />
      </div>
    </div>
  );
}

function CartBar({ cart, onOpen, nonav }: { cart: Cart; onOpen: () => void; nonav?: boolean }) {
  const ids = Object.keys(cart).filter((k) => cart[k] > 0);
  const count = ids.reduce((s, k) => s + cart[k], 0);
  const total = ids.reduce((s, k) => s + cart[k] * byId[k].price, 0);
  return (
    <AnimatePresence>
      {count > 0 && (
        <motion.button
          className={`cartbar ${nonav ? 'nonav' : ''}`} data-d="cartbar" onClick={onOpen}
          initial={{ y: 120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 120, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
        >
          <div className="thumbs">{ids.slice(-3).map((k) => <img key={k} src={byId[k].image} />)}</div>
          <div className="info" style={{ textAlign: 'left' }}>
            <b>{count} item{count > 1 ? 's' : ''} · {rs(total)}</b>
            <span>{total >= 199 ? 'Free delivery unlocked 🎉' : `Add ${rs(199 - total)} for free delivery`}</span>
          </div>
          <span className="go">View cart <ChevronRight size={18} strokeWidth={3} /></span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ */
/* Screens                                                             */
/* ------------------------------------------------------------------ */
function Splash() {
  return (
    <div className="splash">
      <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 16 }}>
        <div className="logo"><LeafMark size={56} /></div>
        <motion.h1 initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.35 }}>bagicha</motion.h1>
        <motion.p initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.55 }}>Homegrown. Organic. In {STORE.eta} minutes.</motion.p>
      </motion.div>
      <div className="foot">From our farm · {STORE.area}</div>
    </div>
  );
}

function Login({ onNext }: { onNext: () => void }) {
  const [num, setNum] = useState('');
  const [focus, setFocus] = useState(false);
  const pics = ['tomato', 'spinach', 'carrot', 'mango', 'broccoli', 'milk', 'capsicum', 'eggs', 'lemon', 'okra', 'corn', 'onion'];
  const fmt = num.replace(/(\d{5})(\d{1,5})/, '$1 $2');
  return (
    <div className="view">
      <div className="auth-hero">
        <div className="collage">{pics.map((p) => <div key={p}><img src={`/products/${p}.webp`} /></div>)}</div>
      </div>
      <div className="auth-body">
        <h2>Farm-fresh veggies,<br />delivered in {STORE.eta} mins</h2>
        <p className="sub">Log in or sign up with your mobile number. We’ll send you a one-time password.</p>
        <label className={`phone-input ${focus ? 'focus' : ''}`}>
          <span className="cc">🇮🇳 +91</span>
          <input data-d="phone" inputMode="numeric" placeholder="Enter mobile number" value={fmt}
            onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
            onChange={(e) => setNum(e.target.value.replace(/\D/g, '').slice(0, 10))} />
        </label>
        <div style={{ flex: 1 }} />
        <button className={`btn ${num.length < 10 ? 'disabled' : ''}`} data-d="get-otp" onClick={() => num.length === 10 && onNext()}>
          Get OTP <ArrowRight size={18} />
        </button>
        <p className="terms">By continuing you agree to our Terms of Service & Privacy Policy</p>
        <div style={{ height: 22 }} />
      </div>
    </div>
  );
}

function Otp({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const [code, setCode] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  const [sec, setSec] = useState(28);
  useEffect(() => { const t = setInterval(() => setSec((s) => Math.max(0, s - 1)), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { ref.current?.focus(); }, []);
  useEffect(() => { if (code.length === 4) { const t = setTimeout(onDone, 700); return () => clearTimeout(t); } }, [code, onDone]);
  return (
    <div className="view pt-status" onClick={() => ref.current?.focus()}>
      <div style={{ padding: '10px 24px 0' }}><button className="back" data-d="back" onClick={onBack}><ChevronLeft size={20} /></button></div>
      <div className="auth-body" style={{ paddingTop: 26 }}>
        <h2>Enter the 4-digit code</h2>
        <p className="sub">Sent via SMS to <b style={{ color: 'var(--ink)' }}>+91 98765 43210</b></p>
        <input ref={ref} data-d="otp" value={code} inputMode="numeric" onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
          style={{ position: 'absolute', opacity: 0, pointerEvents: 'none' }} />
        <div className="otp-row">
          {[0, 1, 2, 3].map((i) => (
            <motion.div key={i} className={`otp-box ${code[i] ? 'fill' : ''} ${i === code.length ? 'cur' : ''}`} animate={code[i] ? { scale: [1, 1.08, 1] } : {}}>
              {code[i] || ''}
            </motion.div>
          ))}
        </div>
        <p className="resend">{code.length === 4 ? <b><Check size={14} style={{ verticalAlign: -2 }} /> Verified! Setting things up…</b> : <>Resend code in <b>00:{String(sec).padStart(2, '0')}</b></>}</p>
      </div>
    </div>
  );
}

function Location({ onConfirm }: { onConfirm: () => void }) {
  const [checking, setChecking] = useState(true);
  useEffect(() => { const t = setTimeout(() => setChecking(false), 1500); return () => clearTimeout(t); }, []);
  return (
    <div className="view">
      <div className="loc-map"><MapArt height={470} pinPulse showRoute={!checking} /></div>
      <div className="loc-sheet">
        <AnimatePresence mode="wait">
          {checking ? (
            <motion.div key="c" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ padding: '30px 0', textAlign: 'center' }}>
              <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }} style={{ width: 36, height: 36, margin: '0 auto 14px', borderRadius: '50%', border: '3px solid var(--g100)', borderTopColor: 'var(--g600)' }} />
              <b>Checking delivery at your location…</b>
              <p style={{ color: 'var(--muted)', fontSize: 13, marginTop: 4 }}>Matching your pin to our dark store zone</p>
            </motion.div>
          ) : (
            <motion.div key="ok" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <span className="pill-ok"><Check size={14} strokeWidth={3} /> We deliver here!</span>
              <h3><MapPin size={18} style={{ verticalAlign: -3, color: 'var(--tomato)' }} /> {ADDRESS.line}</h3>
              <p className="addr">{ADDRESS.city}</p>
              <div className="store-card">
                <div className="ic"><Store size={20} /></div>
                <div><b>{STORE.name}</b><span>{STORE.distanceKm} km away · delivers in ~{STORE.eta} mins</span></div>
              </div>
              <button className="btn" data-d="confirm-loc" onClick={onConfirm}>Confirm & start shopping <ArrowRight size={18} /></button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Banners() {
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % 3), 3200); return () => clearInterval(t); }, []);
  const slides: ReactNode[] = [
    <div className="banner" key="a">
      <img src="/banner.webp" />
      <div className="ov" />
      <div className="txt"><span className="tag">Harvested today</span><h4>Picked at sunrise, on your plate by lunch</h4><p>100% organic · no cold storage</p></div>
    </div>,
    <div className="banner" key="b" style={{ background: 'linear-gradient(120deg,#0f6b43,#1f9d55)' }}>
      <img src="/products/milk.webp" style={{ left: 'auto', right: -6, width: 150, height: 150, top: 10, mixBlendMode: 'multiply', borderRadius: 20, background: '#fff' }} />
      <div className="txt"><span className="tag">Morning slot</span><h4>A2 milk & paneer by 7 AM</h4><p>From the Bagicha dairy, 18 km away</p></div>
    </div>,
    <div className="banner" key="c" style={{ background: 'linear-gradient(120deg,#f2a93b,#e4572e)' }}>
      <img src="/products/tomato.webp" style={{ left: 'auto', right: -10, width: 160, height: 160, top: 6, mixBlendMode: 'multiply', background: '#fff', borderRadius: 24 }} />
      <div className="txt"><span className="tag" style={{ background: '#fff' }}>Code FRESH50</span><h4>Flat ₹50 off on your first basket</h4><p>On orders above ₹299</p></div>
    </div>,
  ];
  return (
    <div>
      <div style={{ position: 'relative', height: 184 }}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={i} initial={{ x: 380, opacity: 0.4 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -380, opacity: 0.4 }} transition={{ type: 'spring', stiffness: 260, damping: 30 }} style={{ position: 'absolute', inset: 0 }}>
            {slides[i]}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="dots">{[0, 1, 2].map((d) => <i key={d} className={d === i ? 'on' : ''} />)}</div>
    </div>
  );
}

interface CommonProps { cart: Cart; setQty: (id: string, q: number) => void; open: (id: string) => void }

function HomeTab({ cart, setQty, open, goSearch, goCat }: CommonProps & { goSearch: () => void; goCat: (c: CategoryId) => void }) {
  const [ph, setPh] = useState(0);
  const hints = ['“palak”', '“tomatoes”', '“A2 milk”', '“mangoes”'];
  useEffect(() => { const t = setInterval(() => setPh((x) => (x + 1) % hints.length), 1800); return () => clearInterval(t); }, [hints.length]);
  return (
    <div className="scroll" data-d="home-scroll">
      <div className="home-head">
        <div className="row">
          <div>
            <div className="eta-label">Bagicha in</div>
            <div className="eta-big"><span className="bolt"><Zap size={16} fill="currentColor" /></span>{STORE.eta} minutes</div>
            <div className="addr-line"><b>{ADDRESS.label}</b> – {ADDRESS.line.split(',')[0]}, Baner <ChevronDown size={16} /></div>
          </div>
          <div className="avatar"><User size={20} /></div>
        </div>
        <button className="search" data-d="search" onClick={goSearch} style={{ width: '100%' }}>
          <Search size={19} color="var(--g700)" />
          <span>Search for <AnimatePresence mode="wait"><motion.span key={ph} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }} style={{ display: 'inline-block', color: 'var(--ink2)', fontWeight: 600 }}>{hints[ph]}</motion.span></AnimatePresence></span>
          <span className="mic"><Mic size={19} /></span>
        </button>
        <div className="chips">
          <span className="chip"><Sprout size={14} /> 100% Organic</span>
          <span className="chip"><Leaf size={14} /> Harvested today</span>
          <span className="chip"><ShieldCheck size={14} /> Pesticide-tested</span>
        </div>
      </div>

      <Banners />

      <div className="promise">
        <div><Sprout size={20} />Grown on<br />our own farms</div>
        <div><Clock size={20} />Delivered in<br />{STORE.eta} minutes</div>
        <div><ShieldCheck size={20} />No-questions<br />freshness return</div>
      </div>

      <div className="sec">
        <div className="sec-head"><div><h3>Shop by category</h3></div></div>
        <div className="cat-grid">
          {categories.concat([{ id: 'leafy', name: 'All Organic', image: '/products/microgreens.webp', tint: '#E7F0E2' }]).map((c, i) => (
            <button className="cat" key={i} data-d={`cat-${c.id}`} onClick={() => goCat(c.id)}>
              <div className="tile" style={{ background: c.tint }}><img src={c.image} /></div>
              <span>{c.name}</span>
            </button>
          ))}
        </div>
      </div>

      {rails.slice(0, 1).map((r) => (
        <div className="sec" key={r.title}>
          <div className="sec-head"><div><h3>{r.title}</h3><p>{r.sub}</p></div><button>See all <ChevronRight size={16} /></button></div>
          <div className="rail">{r.ids.map((id) => <ProductCard key={id} p={byId[id]} cart={cart} setQty={setQty} open={open} />)}</div>
        </div>
      ))}

      <div className="farm-strip">
        <div>
          <h4>Know your farmer</h4>
          <p>Every Bagicha veggie is traceable to the farm and the hour it was harvested.</p>
        </div>
        <div className="stat"><div><b>14</b><span>partner<br />farms</span></div></div>
      </div>

      {rails.slice(1).map((r) => (
        <div className="sec" key={r.title}>
          <div className="sec-head"><div><h3>{r.title}</h3><p>{r.sub}</p></div><button>See all <ChevronRight size={16} /></button></div>
          <div className="rail">{r.ids.map((id) => <ProductCard key={id} p={byId[id]} cart={cart} setQty={setQty} open={open} />)}</div>
        </div>
      ))}

      <div style={{ padding: '30px 20px 150px', color: '#a4b0a8' }}>
        <div style={{ fontFamily: 'var(--serif)', fontSize: 30, lineHeight: 1.1, color: '#c3cdc6' }}>Grown with care,<br />delivered with love.</div>
        <div style={{ marginTop: 10, fontSize: 12.5 }}>Bagicha · {STORE.name}, {STORE.area}</div>
      </div>
    </div>
  );
}

function CategoriesTab({ cart, setQty, open, cat, setCat }: CommonProps & { cat: CategoryId; setCat: (c: CategoryId) => void }) {
  const list = products.filter((p) => p.category === cat);
  const c = categories.find((x) => x.id === cat)!;
  const mainRef = useRef<HTMLDivElement>(null);
  useEffect(() => { mainRef.current?.scrollTo({ top: 0 }); }, [cat]);
  return (
    <>
      <div className="topbar">
        <div><h2>{c.name}</h2><div className="s">{list.length} items · from {STORE.name}</div></div>
        <div className="right"><button className="round" data-d="cat-search"><Search size={19} /></button></div>
      </div>
      <div className="catpage">
        <div className="side" data-d="side">
          {categories.map((x) => (
            <button key={x.id} className={x.id === cat ? 'on' : ''} data-d={`side-${x.id}`} onClick={() => setCat(x.id)}>
              <span className="ti" style={{ background: x.tint }}><img src={x.image} /></span>{x.name}
            </button>
          ))}
        </div>
        <div className="catmain" ref={mainRef}>
          <div className="filters">
            <span><SlidersHorizontal size={13} /> Filter</span>
            <span className="on">Organic</span><span>Harvested today</span><span>Under ₹50</span>
          </div>
          <motion.div className="grid2" key={cat} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            {list.map((p) => <ProductCard key={p.id} p={p} cart={cart} setQty={setQty} open={open} />)}
          </motion.div>
        </div>
      </div>
    </>
  );
}

function SearchScreen({ cart, setQty, open, onBack }: CommonProps & { onBack: () => void }) {
  const [q, setQ] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { setTimeout(() => ref.current?.focus(), 350); }, []);
  const res = q.trim()
    ? products.filter((p) => (p.name + ' ' + p.local).toLowerCase().includes(q.toLowerCase()))
    : [];
  const hl = (t: string) => {
    const i = t.toLowerCase().indexOf(q.toLowerCase());
    if (!q || i < 0) return t;
    return <>{t.slice(0, i)}<mark>{t.slice(i, i + q.length)}</mark>{t.slice(i + q.length)}</>;
  };
  return (
    <div className="view">
      <div className="topbar">
        <button className="back" data-d="back" onClick={onBack}><ChevronLeft size={20} /></button>
        <div className="search-input">
          <Search size={18} color="var(--g700)" />
          <input ref={ref} data-d="search-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search veggies, fruits, dairy…" />
        </div>
      </div>
      <div className="scroll" style={{ padding: '6px 16px 140px' }}>
        {!q ? (
          <>
            <div className="sec-head"><h3 style={{ fontSize: 15 }}><History size={15} style={{ verticalAlign: -2 }} /> Recent searches</h3></div>
            <div className="trend" style={{ marginBottom: 22 }}><span>palak</span><span>paneer</span><span>bhindi</span></div>
            <div className="sec-head"><h3 style={{ fontSize: 15 }}><TrendingUp size={15} style={{ verticalAlign: -2 }} /> Trending near you</h3></div>
            <div className="trend">
              {['mango', 'tomato', 'coriander', 'milk', 'broccoli', 'eggs'].map((id) => (
                <span key={id}><img src={byId[id].image} width={22} height={22} style={{ objectFit: 'contain' }} />{byId[id].name}</span>
              ))}
            </div>
          </>
        ) : (
          <>
            <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '4px 0 12px' }}>{res.length} results for “{q}” · in stock at {STORE.name}</p>
            {res.map((p) => (
              <motion.div className="res" key={p.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} onClick={() => open(p.id)} data-d={`res-${p.id}`}>
                <img src={p.image} />
                <div className="mid">
                  <b>{hl(p.name)}</b><span>{hl(p.local)} · {p.unit}</span>
                  <div className="pr">{rs(p.price)}<s>{rs(p.mrp)}</s></div>
                </div>
                <AddControl id={p.id} cart={cart} setQty={setQty} />
              </motion.div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

function ProductScreen({ id, cart, setQty, onBack }: { id: string; cart: Cart; setQty: (id: string, q: number) => void; onBack: () => void }) {
  const p = byId[id];
  const [v, setV] = useState(0);
  const [liked, setLiked] = useState(false);
  return (
    <div className="view">
      <div className="scroll">
        <div className="pd-hero">
          <div className="pd-top">
            <button className="round" data-d="back" onClick={onBack}><ChevronLeft size={20} /></button>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="round" data-d="like" onClick={() => setLiked(!liked)}><Heart size={19} color={liked ? '#e4572e' : 'currentColor'} fill={liked ? '#e4572e' : 'none'} /></button>
              <button className="round"><Share2 size={18} /></button>
            </div>
          </div>
          <motion.img src={p.image} initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 20 }} />
        </div>
        <div className="pd-body">
          <span className="trace"><Sprout size={13} /> Harvested {p.harvested}</span>
          <h1>{p.name}</h1>
          <div className="lc">{p.local} · {p.unit}</div>
          <div className="rating"><Star size={14} /> {p.rating} <span style={{ color: 'var(--muted)', fontWeight: 500 }}>(1.2k ratings)</span></div>

          <div className="variants">
            {[{ u: p.unit, pr: p.price, m: p.mrp }, { u: '2 × ' + p.unit, pr: Math.round(p.price * 1.85), m: p.mrp * 2 }].map((x, i) => (
              <button key={i} className={`variant ${v === i ? 'on' : ''}`} data-d={`variant-${i}`} onClick={() => setV(i)} style={{ textAlign: 'left' }}>
                <b>{x.u}</b><span>{rs(x.pr)}</span><s>{rs(x.m)}</s>
              </button>
            ))}
          </div>

          <div className="farm-card">
            <div className="r"><div className="ic"><Sprout size={19} /></div><div><b>{p.farm}</b><span>Certified organic partner farm</span></div></div>
            <div className="r"><div className="ic"><Clock size={19} /></div><div><b>Harvested {p.harvested}</b><span>Straight to the {STORE.area} dark store, no cold chain</span></div></div>
            <div className="r"><div className="ic"><ShieldCheck size={19} /></div><div><b>Lab-tested, residue-free</b><span>Batch report available on request</span></div></div>
          </div>

          <div className="box" style={{ margin: '16px 0 0' }}>
            <h4>About this product</h4>
            <p style={{ fontSize: 13, color: 'var(--ink2)', lineHeight: 1.55 }}>
              Grown without synthetic pesticides or fertilisers. Washed lightly, never waxed. Store in a cool, dry place or refrigerate in a cloth bag to keep it fresh for 3–4 days.
            </p>
          </div>
        </div>
      </div>
      <div className="pd-cta">
        <div className="p"><b>{rs(p.price)}</b><s>{rs(p.mrp)}</s><span>{pct(p)}% off · inclusive of taxes</span></div>
        <AddControl id={p.id} cart={cart} setQty={setQty} lg />
      </div>
    </div>
  );
}

function bill(cart: Cart, coupon: boolean, tip: number) {
  const ids = Object.keys(cart).filter((k) => cart[k] > 0);
  const items = ids.reduce((s, k) => s + cart[k] * byId[k].price, 0);
  const mrp = ids.reduce((s, k) => s + cart[k] * byId[k].mrp, 0);
  const delivery = items >= 199 ? 0 : 25;
  const handling = 4;
  const disc = coupon && items >= 299 ? 50 : 0;
  return { ids, items, mrp, delivery, handling, disc, tip, total: items + delivery + handling - disc + tip };
}

function CartScreen({ cart, setQty, onBack, onPay, coupon, setCoupon, tip, setTip }: {
  cart: Cart; setQty: (id: string, q: number) => void; onBack: () => void; onPay: () => void;
  coupon: boolean; setCoupon: (b: boolean) => void; tip: number; setTip: (n: number) => void;
}) {
  const b = bill(cart, coupon, tip);
  const [toast, setToast] = useState(false);
  const apply = () => { setCoupon(true); setToast(true); setTimeout(() => setToast(false), 2200); };
  return (
    <div className="view">
      <AnimatePresence>{toast && (
        <motion.div className="toast" initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -80, opacity: 0 }}>
          <div className="ic"><BadgePercent size={18} /></div><div><b>FRESH50 applied!</b><span>You saved ₹50 on this order</span></div>
        </motion.div>)}
      </AnimatePresence>
      <div className="topbar">
        <button className="back" data-d="back" onClick={onBack}><ChevronLeft size={20} /></button>
        <div><h2>My Cart</h2><div className="s">{b.ids.length} items · {STORE.name}</div></div>
      </div>
      <div className="scroll" data-d="cart-scroll" style={{ paddingBottom: 20 }}>
        <div className="box">
          <div className="eta-box">
            <div className="ic"><Zap size={20} fill="currentColor" /></div>
            <div><b>Delivery in {STORE.eta} minutes</b><span>Shipment of {b.ids.length} items · packed fresh</span></div>
          </div>
          <div style={{ marginTop: 8 }}>
            {b.ids.map((k) => (
              <motion.div layout className="line-item" key={k}>
                <img src={byId[k].image} />
                <div className="mid"><b>{byId[k].name}</b><span>{byId[k].unit}</span></div>
                <AddControl id={k} cart={cart} setQty={setQty} />
                <div className="amt">{rs(byId[k].price * cart[k])}<s>{rs(byId[k].mrp * cart[k])}</s></div>
              </motion.div>
            ))}
          </div>
          <div className="free-bar">
            {b.items >= 199 ? '🎉 Yay! You’ve unlocked FREE delivery' : `Add items worth ${rs(199 - b.items)} more for FREE delivery`}
            <div className="track"><i style={{ width: `${Math.min(100, (b.items / 199) * 100)}%` }} /></div>
          </div>
        </div>

        <div className="box">
          <div className={`coupon ${coupon ? 'applied' : ''}`}>
            <div className="ic">{coupon ? <Check size={20} strokeWidth={3} /> : <Tag size={19} />}</div>
            <div><b>{coupon ? 'FRESH50 applied' : 'Apply coupon FRESH50'}</b><span>{coupon ? 'You saved ₹50 🎉' : 'Flat ₹50 off on orders above ₹299'}</span></div>
            <button className="apply" data-d="apply-coupon" onClick={() => (coupon ? setCoupon(false) : apply())}>{coupon ? 'REMOVE' : 'APPLY'}</button>
          </div>
        </div>

        <div className="box">
          <h4>Tip your delivery partner</h4>
          <p style={{ fontSize: 12, color: 'var(--muted)' }}>100% of the tip goes to the rider who brings your order.</p>
          <div className="tips">
            {[10, 20, 30, 50].map((t) => (
              <span key={t} className={tip === t ? 'on' : ''} data-d={`tip-${t}`} onClick={() => setTip(tip === t ? 0 : t)}>{rs(t)}</span>
            ))}
          </div>
        </div>

        <div className="box bill">
          <h4>Bill details</h4>
          <div className="r"><span>Items total</span><span><s style={{ color: 'var(--muted)', marginRight: 6 }}>{rs(b.mrp)}</s>{rs(b.items)}</span></div>
          <div className="r"><span>Delivery fee</span><span>{b.delivery ? rs(b.delivery) : <b style={{ color: 'var(--g700)' }}>FREE</b>}</span></div>
          <div className="r"><span>Handling charge</span><span>{rs(b.handling)}</span></div>
          {b.disc > 0 && <div className="r g"><span>Coupon FRESH50</span><span>−{rs(b.disc)}</span></div>}
          {b.tip > 0 && <div className="r"><span>Rider tip</span><span>{rs(b.tip)}</span></div>}
          <div className="r t"><span>To pay</span><span>{rs(b.total)}</span></div>
          <div style={{ marginTop: 10, background: 'var(--g50)', color: 'var(--g700)', borderRadius: 10, padding: '8px 10px', fontSize: 12.5, fontWeight: 700 }}>
            You’re saving {rs(b.mrp - b.items + b.disc)} on this order 🌱
          </div>
        </div>
        <div className="box" style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.5 }}>
          <b style={{ color: 'var(--ink)', fontSize: 13 }}>Freshness promise</b><br />Not happy with any item? Report it within 24 hours for an instant refund.
        </div>
      </div>
      <div className="checkout">
        <div className="addr">
          <div className="ic"><Home size={17} /></div>
          <div><b>Delivering to {ADDRESS.label}</b><span>{ADDRESS.line}</span></div>
          <em>Change</em>
        </div>
        <button className="btn split" data-d="to-pay" onClick={onPay}>
          <span className="l">{rs(b.total)}<small>TOTAL</small></span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Proceed to pay <ChevronRight size={18} /></span>
        </button>
      </div>
    </div>
  );
}

function PaymentScreen({ total, onBack, onPaid }: { total: number; onBack: () => void; onPaid: () => void }) {
  const [sel, setSel] = useState('gpay');
  const [busy, setBusy] = useState(false);
  const opts: { group: string; items: { k: string; t: string; s: string; lg: ReactNode }[] }[] = [
    { group: 'UPI', items: [
      { k: 'gpay', t: 'Google Pay', s: 'parth@okaxis', lg: <span style={{ color: '#4285F4' }}>G Pay</span> },
      { k: 'phonepe', t: 'PhonePe', s: 'Pay via PhonePe UPI', lg: <span style={{ color: '#5f259f' }}>Pe</span> },
      { k: 'upi', t: 'Add new UPI ID', s: 'Any UPI app', lg: <Smartphone size={16} /> },
    ] },
    { group: 'Cards & wallets', items: [
      { k: 'card', t: 'Credit / Debit card', s: 'Visa, Mastercard, RuPay', lg: <CreditCard size={16} /> },
      { k: 'wallet', t: 'Wallets', s: 'Paytm, Amazon Pay, Mobikwik', lg: <Wallet size={16} /> },
    ] },
    { group: 'Pay later', items: [{ k: 'cod', t: 'Cash on delivery', s: 'Pay with cash or UPI at your door', lg: <Banknote size={16} /> }] },
  ];
  return (
    <div className="view">
      <div className="topbar">
        <button className="back" data-d="back" onClick={onBack}><ChevronLeft size={20} /></button>
        <div><h2>Payment</h2><div className="s">To pay {rs(total)} · secured by Razorpay</div></div>
      </div>
      <div className="scroll" style={{ paddingBottom: 20 }}>
        {opts.map((g) => (
          <div key={g.group}>
            <div className="sec-label">{g.group}</div>
            <div className="box">
              {g.items.map((o) => (
                <div className="pay-opt" key={o.k} data-d={`pay-${o.k}`} onClick={() => setSel(o.k)}>
                  <div className="lg">{o.lg}</div>
                  <div><b>{o.t}</b><span>{o.s}</span></div>
                  <span className={`radio ${sel === o.k ? 'on' : ''}`} />
                </div>
              ))}
            </div>
          </div>
        ))}
        <p style={{ textAlign: 'center', color: 'var(--muted)', fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><ShieldCheck size={14} /> 100% secure payments · PCI-DSS compliant</p>
      </div>
      <div className="checkout">
        <button className="btn" data-d="pay-now" onClick={() => { setBusy(true); setTimeout(onPaid, 1400); }}>
          {busy ? <motion.span animate={{ opacity: [1, 0.4, 1] }} transition={{ repeat: Infinity, duration: 1 }}>Processing payment…</motion.span>
            : <>{sel === 'cod' ? 'Place order' : `Pay ${rs(total)}`} <ArrowRight size={18} /></>}
        </button>
      </div>
    </div>
  );
}

function Success() {
  return (
    <div className="success">
      <div>
        <motion.div className="ring" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 14 }}>
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2, type: 'spring', stiffness: 260, damping: 12 }}>
            <Check size={48} strokeWidth={3.2} />
          </motion.div>
        </motion.div>
        <motion.h2 initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.35 }}>Order placed!</motion.h2>
        <motion.p initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 }}>Our pickers are already packing your veggies.<br />Arriving in about {STORE.eta} minutes.</motion.p>
      </div>
    </div>
  );
}

function Tracking({ onBack, onSupport, start }: { onBack: () => void; onSupport: () => void; start: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(t); }, []);
  const el = (now - start) / 1000;
  const stage = el < 3 ? 0 : el < 7 ? 1 : el < 20 ? 2 : 3;
  const prog = Math.max(0, Math.min(1, (el - 7) / 13));
  const mins = Math.max(1, Math.round(STORE.eta - el * 0.6));
  const titles = ['Order confirmed', 'Packing your order', 'Out for delivery', 'Arriving now'];
  const subs = [
    'The store has received your order',
    'Picker Rohit is hand-picking the freshest items',
    'Sandeep is on the way on his e-bike',
    'Sandeep is at your gate. Share the OTP',
  ];
  const [notif, setNotif] = useState<string | null>(null);
  const shown = useRef<number>(-1);
  useEffect(() => {
    if (stage === 2 && shown.current < 2) { shown.current = 2; setNotif('Your Bagicha order is out for delivery 🛵'); setTimeout(() => setNotif(null), 2600); }
  }, [stage]);
  return (
    <div className="view">
      <AnimatePresence>{notif && (
        <motion.div className="toast" initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -80, opacity: 0 }}>
          <div className="ic"><Bell size={17} /></div><div><b>bagicha · now</b><span>{notif}</span></div>
        </motion.div>)}
      </AnimatePresence>
      <div className="track-map">
        <MapArt height={430} progress={stage >= 2 ? prog : 0} showRoute pinPulse />
        <div className="track-top">
          <button className="round" data-d="back" onClick={onBack}><ChevronLeft size={20} /></button>
          <div className="eta-pill"><b>{stage === 3 ? 'Now' : `${mins} min`}</b><span>{stage === 3 ? 'arriving' : 'estimated'}</span></div>
          <button className="round" data-d="help-track" onClick={onSupport}><HelpCircle size={19} /></button>
        </div>
      </div>
      <div className="track-sheet">
        <div className="grab" />
        <div className="status-h">
          <AnimatePresence mode="wait">
            <motion.div key={stage} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
              <h3>{titles[stage]}</h3><p>{subs[stage]}</p>
            </motion.div>
          </AnimatePresence>
          <div className="steps">{[0, 1, 2, 3].map((i) => <div key={i}><i style={{ width: i < stage ? '100%' : i === stage ? (i === 2 ? `${Math.max(10, prog * 100)}%` : '60%') : 0 }} /></div>)}</div>
          <div className="steps-l">{['Confirmed', 'Packing', 'On the way', 'Delivered'].map((s, i) => <span key={s} className={i <= stage ? 'on' : ''}>{s}</span>)}</div>
        </div>
        <div className="box rider">
          <div className="ph">SK</div>
          <div><b>Sandeep Kumar</b><span><Bike size={12} style={{ verticalAlign: -2 }} /> E-bike · ★ 4.9 · 1,240 trips</span></div>
          <div className="acts"><button><Phone size={18} /></button><button onClick={onSupport}><MessageCircle size={18} /></button></div>
        </div>
        <div className="box otp-card">
          <div><span>Share this OTP with the rider at delivery</span><div style={{ fontSize: 12, opacity: .6, marginTop: 2 }}>Keeps your order safe</div></div>
          <b>4827</b>
        </div>
        <div className="box">
          <h4>Order #BG-20512</h4>
          <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>{['spinach', 'tomato', 'coriander', 'milk'].map((k) => <img key={k} src={byId[k].image} width={44} height={44} style={{ objectFit: 'contain', border: '1px solid var(--line)', borderRadius: 10 }} />)}</div>
        </div>
        <div style={{ height: 30 }} />
      </div>
    </div>
  );
}

function OrdersTab({ hasLive, onTrack, onReorder }: { hasLive: boolean; onTrack: () => void; onReorder: (ids: string[]) => void }) {
  return (
    <div className="scroll">
      <div className="topbar"><div><h2>My Orders</h2><div className="s">Fresh baskets, delivered fast</div></div></div>
      {hasLive && (
        <button className="live-order" data-d="live-order" onClick={onTrack} style={{ width: 'calc(100% - 32px)', textAlign: 'left' }}>
          <span className="pulse" />
          <div><b>Order #BG-20512 is on the way</b><span>Arriving in a few minutes · track live</span></div>
          <ChevronRight size={20} style={{ marginLeft: 'auto' }} />
        </button>
      )}
      {pastOrders.map((o) => (
        <div className="order-card" key={o.id}>
          <div className="h"><b>#{o.id}</b><span>{o.date}</span></div>
          <span className="st"><Check size={13} strokeWidth={3} /> {o.status}</span>
          <div className="th">{o.items.map((k) => <img key={k} src={byId[k].image} />)}</div>
          <div className="f"><b>{rs(o.total)}</b><button data-d={`reorder-${o.id}`} onClick={() => onReorder(o.items)}>Reorder</button></div>
        </div>
      ))}
      <div style={{ height: 120 }} />
    </div>
  );
}

function AccountTab({ onSupport }: { onSupport: () => void }) {
  const rows: [ReactNode, string, string?][] = [
    [<MapPin size={18} />, 'Saved addresses'],
    [<CreditCard size={18} />, 'Payment methods'],
    [<Gift size={18} />, 'Coupons & offers'],
    [<Bell size={18} />, 'Notifications'],
    [<HelpCircle size={18} />, 'Help & support', 'help'],
    [<LogOut size={18} />, 'Log out'],
  ];
  return (
    <div className="scroll">
      <div className="topbar"><div><h2>Account</h2></div></div>
      <div className="acc-head">
        <div className="av">P</div>
        <div><b>Parth</b><span>+91 98765 43210 · Member since Dec 2026</span></div>
      </div>
      <div className="promise" style={{ marginTop: 0, marginBottom: 14 }}>
        <div><Package size={20} />Orders<br /><b style={{ fontSize: 15 }}>12</b></div>
        <div><Leaf size={20} />Saved<br /><b style={{ fontSize: 15 }}>₹1,240</b></div>
        <div><Sprout size={20} />Plastic saved<br /><b style={{ fontSize: 15 }}>2.1 kg</b></div>
      </div>
      <div className="box">
        {rows.map(([ic, t, d]) => (
          <div className="menu-row" key={t} data-d={d} onClick={d === 'help' ? onSupport : undefined}>
            <div className="ic">{ic}</div>{t}<ChevronRight size={18} className="chev" />
          </div>
        ))}
      </div>
      <p style={{ textAlign: 'center', color: 'var(--muted)', fontSize: 11.5, padding: '6px 0 120px' }}>bagicha v1.0 · prototype</p>
    </div>
  );
}

function Support({ onBack }: { onBack: () => void }) {
  const [msgs, setMsgs] = useState<{ me?: boolean; t: string }[]>([
    { t: 'Hi Parth 👋 I’m Tulsi from Bagicha support. How can I help you today?' },
  ]);
  const [typing, setTyping] = useState(false);
  const [quick, setQuick] = useState(true);
  const send = (t: string) => {
    setQuick(false);
    setMsgs((m) => [...m, { me: true, t }]);
    setTimeout(() => setTyping(true), 400);
    setTimeout(() => {
      setTyping(false);
      setMsgs((m) => [...m, { t: 'Your order #BG-20512 is out for delivery with Sandeep and will reach you in about 4 minutes 🛵. Anything else I can help with?' }]);
    }, 1900);
  };
  return (
    <div className="view">
      <div className="topbar">
        <button className="back" data-d="back" onClick={onBack}><ChevronLeft size={20} /></button>
        <div className="rider" style={{ gap: 10 }}>
          <div className="ph" style={{ width: 40, height: 40, fontSize: 14 }}><LeafMark size={20} color="#fff" /></div>
          <div><h2 style={{ fontSize: 16 }}>Bagicha Support</h2><div className="s" style={{ color: 'var(--g600)' }}>● Online · replies in &lt;1 min</div></div>
        </div>
      </div>
      <div className="chat">
        {msgs.map((m, i) => (
          <motion.div key={i} className={`msg ${m.me ? 'me' : 'bot'}`} initial={{ opacity: 0, y: 10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }}>{m.t}</motion.div>
        ))}
        {typing && <div className="msg bot typing"><i /><i /><i /></div>}
        {quick && (
          <div className="quick">
            {['Where is my order?', 'Item missing or damaged', 'Refund status', 'Change delivery address'].map((q, i) => (
              <span key={q} data-d={`qr-${i}`} onClick={() => send(q)}>{q}</span>
            ))}
          </div>
        )}
      </div>
      <div className="chat-input"><div>Type a message…</div><button><Send size={18} /></button></div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* App shell                                                           */
/* ------------------------------------------------------------------ */
function PhoneApp() {
  const [stack, setStack] = useState<Screen[]>([{ k: 'splash' }]);
  const [tab, setTab] = useState<Tab>('home');
  const [cat, setCat] = useState<CategoryId>('leafy');
  const [cart, setCart] = useState<Cart>({});
  const [coupon, setCoupon] = useState(false);
  const [tip, setTip] = useState(0);
  const [orderAt, setOrderAt] = useState<number | null>(null);
  const top = stack[stack.length - 1];

  const push = (s: Screen) => setStack((st) => [...st, s]);
  const pop = () => setStack((st) => (st.length > 1 ? st.slice(0, -1) : st));
  const reset = (s: Screen) => setStack([s]);
  const setQty = (id: string, q: number) => setCart((c) => { const n = { ...c }; if (q <= 0) delete n[id]; else n[id] = q; return n; });
  const open = (id: string) => push({ k: 'product', id });

  useEffect(() => {
    if (top.k === 'splash' && !new URLSearchParams(location.search).has('record')) { const t = setTimeout(() => reset({ k: 'login' }), 2400); return () => clearTimeout(t); }
    if (top.k === 'success') { const t = setTimeout(() => { setStack([{ k: 'main' }, { k: 'tracking' }]); }, 2400); return () => clearTimeout(t); }
  }, [top.k]);

  const total = useMemo(() => bill(cart, coupon, tip).total, [cart, coupon, tip]);

  // expose a tiny hook for the recorded walkthrough
  useEffect(() => {
    (window as unknown as { __bagicha: object }).__bagicha = { setTab, reset };
  }, []);

  const lightStatus = top.k === 'splash' || top.k === 'success' || top.k === 'login' || (top.k === 'main' && tab === 'home');

  const render = (s: Screen) => {
    switch (s.k) {
      case 'splash': return <Splash />;
      case 'login': return <Login onNext={() => push({ k: 'otp' })} />;
      case 'otp': return <Otp onBack={pop} onDone={() => reset({ k: 'location' })} />;
      case 'location': return <Location onConfirm={() => reset({ k: 'main' })} />;
      case 'search': return <SearchScreen cart={cart} setQty={setQty} open={open} onBack={pop} />;
      case 'product': return <ProductScreen id={s.id} cart={cart} setQty={setQty} onBack={pop} />;
      case 'cart': return <CartScreen cart={cart} setQty={setQty} onBack={pop} onPay={() => push({ k: 'payment' })} coupon={coupon} setCoupon={setCoupon} tip={tip} setTip={setTip} />;
      case 'payment': return <PaymentScreen total={total} onBack={pop} onPaid={() => { setOrderAt(Date.now()); setCart({}); setCoupon(false); setTip(0); reset({ k: 'success' }); }} />;
      case 'success': return <Success />;
      case 'tracking': return <Tracking start={orderAt ?? Date.now()} onBack={() => { setTab('orders'); reset({ k: 'main' }); }} onSupport={() => push({ k: 'support' })} />;
      case 'support': return <Support onBack={pop} />;
      case 'main':
        return (
          <div className="view">
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative' }}>
              {tab === 'home' && <div className="status-bg" />}
              {tab === 'home' && <HomeTab cart={cart} setQty={setQty} open={open} goSearch={() => push({ k: 'search' })} goCat={(c) => { setCat(c); setTab('categories'); }} />}
              {tab === 'categories' && <CategoriesTab cart={cart} setQty={setQty} open={open} cat={cat} setCat={setCat} />}
              {tab === 'orders' && <OrdersTab hasLive={!!orderAt} onTrack={() => push({ k: 'tracking' })} onReorder={(ids) => { ids.forEach((k) => setQty(k, 1)); push({ k: 'cart' }); }} />}
              {tab === 'account' && <AccountTab onSupport={() => push({ k: 'support' })} />}
            </div>
            <CartBar cart={cart} onOpen={() => push({ k: 'cart' })} />
            <nav className="bottom-nav">
              {([['home', 'Home', Home], ['categories', 'Categories', LayoutGrid], ['orders', 'Orders', ShoppingBag], ['account', 'Account', User]] as const).map(([k, l, I]) => (
                <button key={k} className={tab === k ? 'on' : ''} data-d={`tab-${k}`} onClick={() => setTab(k)}><I size={22} />{l}</button>
              ))}
            </nav>
          </div>
        );
    }
  };

  const pushK = (k: Screen['k']) => !['splash', 'login', 'location', 'main', 'success'].includes(k);
  return (
    <div className="screen" data-d="screen">
      <div className="island" />
      <StatusBar light={lightStatus} />
      {/* every screen in the stack stays mounted; pushed screens slide over the one below */}
      <AnimatePresence initial={false}>
        {stack.map((s, i) => {
          const push = pushK(s.k);
          const isTop = i === stack.length - 1;
          return (
            <motion.div
              className={isTop ? 'layer-top' : 'layer'}
              key={`${i}-${s.k}-${s.k === 'product' ? s.id : ''}`}
              style={{ position: 'absolute', inset: 0, zIndex: i + 2, pointerEvents: isTop ? 'auto' : 'none', boxShadow: push ? '-20px 0 40px rgba(0,0,0,.12)' : undefined }}
              initial={push ? { x: 390 } : { opacity: 0 }}
              animate={push ? { x: 0 } : { opacity: 1 }}
              exit={push ? { x: 390 } : { opacity: 0 }}
              transition={push ? { type: 'spring', stiffness: 330, damping: 34 } : { duration: 0.35 }}
            >
              {render(s)}
            </motion.div>
          );
        })}
      </AnimatePresence>
      <div className={`home-ind ${top.k === 'splash' || top.k === 'success' ? 'light' : ''}`} />
      <TouchDot />
    </div>
  );
}

/** Shows a finger-tap indicator in the recorded demo. */
function TouchDot() {
  const [p, setP] = useState<{ x: number; y: number; down: boolean; show: boolean }>({ x: 0, y: 0, down: false, show: false });
  useEffect(() => {
    if (!new URLSearchParams(location.search).has('demo')) return;
    const scr = document.querySelector('[data-d="screen"]') as HTMLElement;
    const mv = (e: MouseEvent) => {
      const r = scr.getBoundingClientRect();
      const inside = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
      setP((o) => ({ ...o, x: e.clientX - r.left, y: e.clientY - r.top, show: inside }));
    };
    const dn = () => setP((o) => ({ ...o, down: true }));
    const up = () => setP((o) => ({ ...o, down: false }));
    window.addEventListener('mousemove', mv, true);
    window.addEventListener('mousedown', dn, true);
    window.addEventListener('mouseup', up, true);
    return () => { window.removeEventListener('mousemove', mv, true); window.removeEventListener('mousedown', dn, true); window.removeEventListener('mouseup', up, true); };
  }, []);
  return <div className={`touch ${p.down ? 'down' : ''}`} style={{ left: p.x, top: p.y, opacity: p.show ? 1 : 0 }} />;
}

export default function App() {
  const demo = new URLSearchParams(location.search).has('demo');
  const [step, setStep] = useState(0);
  useEffect(() => { (window as unknown as { __caption: (n: number) => void }).__caption = setStep; }, []);
  const phone = <div className="phone"><PhoneApp /></div>;
  if (!demo) return <div className="plain stage" style={{ display: 'grid', gridTemplateColumns: '1fr' }}><div style={{ justifySelf: 'center' }}>{phone}</div></div>;
  const s = DEMO_STEPS[step];
  return (
    <div className="stage">
      <div className="stage-left">
        <div className="stage-brand">
          <div className="mark"><LeafMark size={32} /></div>
          <div><b>bagicha</b><span>Customer app · UI prototype</span></div>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.45 }}>
            <div className="stage-kicker">{String(step + 1).padStart(2, '0')} / {String(DEMO_STEPS.length).padStart(2, '0')}</div>
            <div className="stage-title">{s.t}</div>
            <div className="stage-sub">{s.s}</div>
          </motion.div>
        </AnimatePresence>
      </div>
      {phone}
      <div className="stage-right">
        <ul className="stage-steps">
          {DEMO_STEPS.map((d, i) => (
            <li key={i} className={i === step ? 'on' : i < step ? 'done' : ''}><i>{i < step ? <Check size={14} strokeWidth={3} /> : i + 1}</i>{d.t}</li>
          ))}
        </ul>
      </div>
      <div className="stage-foot">Phase 1 · single dark store · homegrown organic produce</div>
    </div>
  );
}

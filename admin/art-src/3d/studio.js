// Clay-style 3D icon studio for the Bagicha admin panel.
// Every icon shares one camera, one light rig and one material recipe so the set reads as a family.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const SIZE = 640;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(SIZE, SIZE);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
renderer.setClearColor(0x000000, 0);
document.body.appendChild(renderer.domElement);
const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

// ---------- palette (matches the generated Orders bag) ----------
const C = {
  G: 0x2f6f46, GD: 0x1e5233, GL: 0x4f9a5d, LEAF: 0x63b04d, LEAF2: 0x86c75a, LIME: 0xcbe85a,
  CREAM: 0xf5eddb, WHITE: 0xfbf8ef, TAN: 0xd9a96c, TAN_D: 0xc28d52, RED: 0xe0523a, ORANGE: 0xf0872f,
  GOLD: 0xf1c24c, TERRA: 0xc96b44, WOOD: 0xddb27a, WOOD_D: 0xc5965d, SOIL: 0x5b3c29, DARK: 0x26362d, GLASS: 0xcfe6d7, PINK: 0xef6f7f,
};

const clay = (color, o = {}) =>
  new THREE.MeshPhysicalMaterial({
    color, roughness: 0.58, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.5,
    sheen: 0.6, sheenRoughness: 0.7, sheenColor: new THREE.Color(0x404040), ...o,
  });

// ---------- geometry helpers ----------
const rbox = (w, h, d, r = 0.08) => new RoundedBoxGeometry(w, h, d, 6, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
function ext(shape, depth, bevel = 0.06, segs = 6) {
  let g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: segs, curveSegments: 40, steps: 1 });
  g.translate(0, 0, -depth / 2);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);
  g.computeVertexNormals();
  return g;
}
function rrect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function leafShape(len, wid) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(wid, len * 0.2, wid * 0.9, len * 0.75, 0, len);
  s.bezierCurveTo(-wid * 0.9, len * 0.75, -wid, len * 0.2, 0, 0);
  return s;
}
function heartShape(s = 1) {
  const h = new THREE.Shape();
  h.moveTo(0, -0.55 * s);
  h.bezierCurveTo(-0.15 * s, -0.4 * s, -0.62 * s, -0.12 * s, -0.6 * s, 0.18 * s);
  h.bezierCurveTo(-0.58 * s, 0.48 * s, -0.2 * s, 0.6 * s, 0, 0.3 * s);
  h.bezierCurveTo(0.2 * s, 0.6 * s, 0.58 * s, 0.48 * s, 0.6 * s, 0.18 * s);
  h.bezierCurveTo(0.62 * s, -0.12 * s, 0.15 * s, -0.4 * s, 0, -0.55 * s);
  return h;
}
/** Cylinder with softly rounded rims (lathe). Axis = y. */
function softCyl(r, h, b = 0.04, seg = 64) {
  const pts = [new THREE.Vector2(0, -h / 2)];
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2); pts.push(new THREE.Vector2(r - b + Math.cos(a) * b, -h / 2 + b + Math.sin(a) * b)); }
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * (Math.PI / 2); pts.push(new THREE.Vector2(r - b + Math.cos(a) * b, h / 2 - b + Math.sin(a) * b)); }
  pts.push(new THREE.Vector2(0, h / 2));
  return new THREE.LatheGeometry(pts, seg);
}
function add(parent, geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p);
  m.rotation.set(...r);
  if (typeof s === 'number') m.scale.setScalar(s); else m.scale.set(...s);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const leaf = (len, wid) => ext(leafShape(len, wid), 0.02, 0.035, 5);
const sphere = (r) => new THREE.SphereGeometry(r, 48, 32);

// ---------- icons ----------
const ICONS = {
  /** Home: a little farm house with a sprout on the ridge. */
  dashboard(g) {
    add(g, rbox(1.6, 1.15, 1.3, 0.14), clay(C.G), [0, 0.575, 0]);
    const tri = new THREE.Shape();
    tri.moveTo(-1.0, 0); tri.lineTo(1.0, 0); tri.lineTo(0, 0.82); tri.lineTo(-1.0, 0);
    add(g, ext(tri, 1.32, 0.08, 6), clay(C.LIME), [0, 1.17, 0]);
    add(g, rbox(0.44, 0.66, 0.12, 0.07), clay(C.GD), [0, 0.36, 0.66]);
    add(g, sphere(0.045), clay(C.LIME), [0.12, 0.36, 0.73]);
    for (const x of [-0.53, 0.53]) {
      add(g, rbox(0.34, 0.34, 0.1, 0.06), clay(C.CREAM), [x, 0.68, 0.66]);
      add(g, rbox(0.04, 0.3, 0.04, 0.02), clay(C.GL), [x, 0.68, 0.72]);
      add(g, rbox(0.3, 0.04, 0.04, 0.02), clay(C.GL), [x, 0.68, 0.72]);
    }
    const stem = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 2.0, 0.1), new THREE.Vector3(0.03, 2.22, 0.1), new THREE.Vector3(0, 2.42, 0.1)]), 20, 0.035, 12);
    add(g, stem, clay(C.GL));
    add(g, leaf(0.55, 0.24), clay(C.LEAF), [0, 2.38, 0.1], [0, 0, -0.95]);
    add(g, leaf(0.46, 0.2), clay(C.LEAF2), [0, 2.34, 0.1], [0, 0, 0.9]);
    g.rotation.y = -0.5;
  },

  /** Packing: an open cardboard box with tomatoes and greens. */
  packing(g) {
    const t = clay(C.TAN), td = clay(C.TAN_D);
    const W = 1.6, H = 1.0, D = 1.25, T = 0.09;
    add(g, rbox(W, T, D, 0.04), td, [0, T / 2, 0]);
    add(g, rbox(W, H, T, 0.04), t, [0, H / 2, D / 2]);
    add(g, rbox(W, H, T, 0.04), td, [0, H / 2, -D / 2]);
    add(g, rbox(T, H, D, 0.04), t, [W / 2, H / 2, 0]);
    add(g, rbox(T, H, D, 0.04), td, [-W / 2, H / 2, 0]);
    const flapFB = rbox(W, 0.07, 0.5, 0.03); flapFB.translate(0, 0, 0.25);
    add(g, flapFB, t, [0, H, D / 2], [0.75, 0, 0]);
    const flapB = rbox(W, 0.07, 0.5, 0.03); flapB.translate(0, 0, -0.25);
    add(g, flapB, td, [0, H, -D / 2], [-0.6, 0, 0]);
    const flapS = rbox(0.45, 0.07, D, 0.03); flapS.translate(0.225, 0, 0);
    add(g, flapS, t, [W / 2, H, 0], [0, 0, -0.7]);
    const flapS2 = rbox(0.45, 0.07, D, 0.03); flapS2.translate(-0.225, 0, 0);
    add(g, flapS2, td, [-W / 2, H, 0], [0, 0, 0.7]);
    add(g, rbox(0.56, 0.3, 0.04, 0.04), clay(C.LIME), [-0.32, 0.5, D / 2 + 0.06]);
    add(g, leaf(0.18, 0.08), clay(C.G), [-0.32, 0.42, D / 2 + 0.1], [0, 0, -0.5]);
    // produce
    for (const [x, z, s] of [[-0.38, 0.12, 1], [0.15, -0.12, 1.08], [0.45, 0.22, 0.9]]) {
      add(g, sphere(0.27), clay(C.RED, { roughness: 0.38, clearcoat: 0.6 }), [x, 1.0, z], [0, 0, 0], [s, s * 0.88, s]);
      for (let k = 0; k < 5; k++) add(g, leaf(0.13, 0.05), clay(C.GL), [x, 1.0 + 0.23 * s, z], [-1.3, (k / 5) * Math.PI * 2, 0], 1);
    }
    add(g, leaf(0.95, 0.34), clay(C.LEAF), [-0.45, 0.85, -0.35], [-0.25, 0.3, 0.35]);
    add(g, leaf(0.85, 0.3), clay(C.LEAF2), [-0.15, 0.85, -0.42], [-0.3, 0, -0.1]);
    add(g, leaf(0.75, 0.3), clay(C.G), [0.3, 0.85, -0.4], [-0.3, -0.2, -0.45]);
    g.rotation.y = -0.45;
  },

  /** Riders: a delivery scooter with a lime box. */
  dispatch(g) {
    const body = clay(C.G), dark = clay(C.DARK, { roughness: 0.8 }), lime = clay(C.LIME);
    for (const x of [-0.78, 0.82]) {
      add(g, new THREE.TorusGeometry(0.3, 0.13, 24, 64), dark, [x, 0.43, 0]);
      add(g, softCyl(0.15, 0.22, 0.05), lime, [x, 0.43, 0], [Math.PI / 2, 0, 0]);
    }
    add(g, rbox(1.25, 0.2, 0.5, 0.1), body, [0.05, 0.62, 0]);
    add(g, rbox(0.95, 0.6, 0.62, 0.28), body, [-0.55, 0.86, 0]);
    add(g, rbox(0.6, 0.15, 0.44, 0.07), clay(C.GD), [-0.5, 1.2, 0]);
    add(g, rbox(0.24, 1.05, 0.32, 0.11), body, [0.74, 1.06, 0], [0, 0, -0.32]);
    add(g, rbox(0.55, 0.15, 0.4, 0.07), body, [0.86, 0.8, 0], [0, 0, -0.25]);
    add(g, new THREE.CapsuleGeometry(0.06, 0.62, 8, 16), dark, [0.92, 1.58, 0], [Math.PI / 2, 0, 0]);
    for (const z of [-0.33, 0.33]) add(g, new THREE.CapsuleGeometry(0.075, 0.12, 8, 16), lime, [0.92, 1.58, z], [Math.PI / 2, 0, 0]);
    add(g, sphere(0.11), clay(C.CREAM, { emissive: 0xfff2c0, emissiveIntensity: 0.25 }), [1.0, 1.36, 0], [0, 0, 0], [0.6, 1, 1]);
    add(g, rbox(0.78, 0.68, 0.74, 0.12), lime, [-0.72, 1.62, 0]);
    add(g, rbox(0.8, 0.07, 0.76, 0.03), clay(0xb3d244), [-0.72, 1.86, 0]);
    add(g, leaf(0.3, 0.12), clay(C.G), [-0.72, 1.48, 0.39], [0, 0, -0.6]);
    g.rotation.y = -0.6;
  },

  /** Stock: two wooden crates with produce. */
  inventory(g) {
    const crate = (parent, fill) => {
      const w = clay(C.WOOD), wd = clay(C.WOOD_D);
      const W = 1.5, D = 1.0;
      add(parent, rbox(W, 0.06, D, 0.02), wd, [0, 0.03, 0]);
      for (const y of [0.17, 0.5]) {
        add(parent, rbox(W, 0.22, 0.08, 0.04), w, [0, y, D / 2]);
        add(parent, rbox(W, 0.22, 0.08, 0.04), wd, [0, y, -D / 2]);
        add(parent, rbox(0.08, 0.22, D, 0.04), w, [W / 2, y, 0]);
        add(parent, rbox(0.08, 0.22, D, 0.04), wd, [-W / 2, y, 0]);
      }
      for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) add(parent, rbox(0.13, 0.72, 0.13, 0.04), wd, [x, 0.33, z]);
      fill(parent);
    };
    const low = new THREE.Group(); g.add(low);
    crate(low, (p) => {
      const ap = clay(0x92c64e, { roughness: 0.4, clearcoat: 0.6 });
      for (const [x, z] of [[-0.5, 0.25], [-0.1, 0.28], [0.3, 0.22], [0.55, -0.1], [-0.35, -0.15], [0.1, -0.2]]) {
        add(p, sphere(0.22), ap, [x, 0.62, z]);
        add(p, rbox(0.03, 0.1, 0.03, 0.012), clay(0x6b4a2e), [x, 0.86, z]);
      }
    });
    const up = new THREE.Group(); up.position.set(0.12, 0.78, -0.22); up.rotation.y = 0.18; up.scale.setScalar(0.86); g.add(up);
    crate(up, (p) => {
      const or = clay(C.ORANGE);
      for (const [x, rz] of [[-0.45, 0.55], [-0.2, 0.35], [0.05, 0.15]]) {
        const c = new THREE.Group(); c.position.set(x, 0.62, 0.05); c.rotation.set(-0.2, 0, rz); p.add(c);
        add(c, new THREE.ConeGeometry(0.11, 0.85, 32), or, [0, 0, 0], [Math.PI, 0, 0]);
        add(c, leaf(0.3, 0.06), clay(C.LEAF), [0, 0.4, 0], [0, 0, 0.3]);
        add(c, leaf(0.28, 0.06), clay(C.LEAF2), [0, 0.4, 0], [0, 0, -0.3]);
      }
      const br = new THREE.Group(); br.position.set(0.42, 0.55, 0); p.add(br);
      add(br, softCyl(0.1, 0.4, 0.04), clay(0x8cc56a), [0, 0, 0]);
      for (const [x, y, z, r] of [[0, 0.32, 0, 0.2], [-0.15, 0.25, 0.08, 0.15], [0.16, 0.26, 0.06, 0.15], [0.02, 0.24, -0.15, 0.15], [0.05, 0.28, 0.17, 0.14]]) add(br, sphere(r), clay(C.G, { roughness: 0.8 }), [x, y, z]);
    });
    g.rotation.y = -0.45;
  },

  /** Products: a price tag with a leaf. */
  catalog(g) {
    const s = new THREE.Shape();
    const r = 0.14;
    s.moveTo(-0.75 + r, -0.48);
    s.lineTo(0.32, -0.48); s.quadraticCurveTo(0.42, -0.48, 0.5, -0.4);
    s.lineTo(0.8, -0.08); s.quadraticCurveTo(0.86, 0, 0.8, 0.08);
    s.lineTo(0.5, 0.4); s.quadraticCurveTo(0.42, 0.48, 0.32, 0.48);
    s.lineTo(-0.75 + r, 0.48); s.quadraticCurveTo(-0.75, 0.48, -0.75, 0.48 - r);
    s.lineTo(-0.75, -0.48 + r); s.quadraticCurveTo(-0.75, -0.48, -0.75 + r, -0.48);
    const hole = new THREE.Path(); hole.absarc(0.5, 0, 0.09, 0, Math.PI * 2, true); s.holes.push(hole);
    const tag = new THREE.Group(); tag.position.set(0, 1.0, 0); tag.rotation.set(0, 0, 0.45); g.add(tag);
    add(tag, ext(s, 0.14, 0.07), clay(C.G));
    add(tag, rbox(0.62, 0.1, 0.05, 0.04), clay(C.LIME), [-0.18, 0.14, 0.13]);
    add(tag, rbox(0.42, 0.1, 0.05, 0.04), clay(C.LIME), [-0.28, -0.1, 0.13]);
    add(tag, new THREE.TorusGeometry(0.26, 0.03, 12, 48, Math.PI * 1.5), clay(C.CREAM), [0.72, 0.12, 0], [0, 0, -0.6]);
    add(tag, leaf(0.75, 0.3), clay(C.LEAF), [0.55, 0.05, 0.05], [0.1, 0.2, -1.1]);
    add(tag, leaf(0.55, 0.22), clay(C.LEAF2), [0.55, 0.05, 0.08], [0.1, -0.1, -2.2]);
    g.rotation.y = -0.35;
  },

  /** Offers: a gift box with a lime bow and a coupon. */
  offers(g) {
    const box = clay(C.G), lime = clay(C.LIME);
    add(g, rbox(1.3, 0.95, 1.3, 0.12), box, [0, 0.475, 0]);
    add(g, rbox(1.44, 0.3, 1.44, 0.12), clay(C.GL), [0, 1.08, 0]);
    add(g, rbox(0.26, 0.97, 1.33, 0.05), lime, [0, 0.475, 0]);
    add(g, rbox(1.33, 0.97, 0.26, 0.05), lime, [0, 0.475, 0]);
    add(g, rbox(0.28, 0.32, 1.47, 0.06), lime, [0, 1.08, 0]);
    add(g, rbox(1.47, 0.32, 0.28, 0.06), lime, [0, 1.08, 0]);
    for (const s of [-1, 1]) add(g, new THREE.TorusGeometry(0.26, 0.1, 24, 48), lime, [s * 0.26, 1.42, 0], [0.3, s * 0.5, s * 0.5], [1, 0.75, 1]);
    add(g, sphere(0.14), clay(0xb8d64a), [0, 1.3, 0]);
    g.rotation.y = -0.4;
  },

  /** Customers: two friendly faceless figures and a heart. */
  customers(g) {
    const fig = (color, x, z, s) => {
      const f = new THREE.Group(); f.position.set(x, 0, z); f.scale.setScalar(s); g.add(f);
      const pts = [];
      for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(new THREE.Vector2(0.5 * Math.sin(t * Math.PI * 0.5) ** 0.6 * (1 - 0.15 * t), t * 0.95)); }
      pts.push(new THREE.Vector2(0, 0.95));
      add(f, new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.48, 0), new THREE.Vector2(0.55, 0.06), new THREE.Vector2(0.56, 0.3), new THREE.Vector2(0.5, 0.62), new THREE.Vector2(0.34, 0.86), new THREE.Vector2(0.12, 0.96), new THREE.Vector2(0, 0.98)], 64), clay(color));
      add(f, sphere(0.34), clay(color), [0, 1.36, 0]);
    };
    fig(C.G, -0.42, -0.15, 1.08);
    fig(C.LIME, 0.5, 0.2, 0.88);
    add(g, ext(heartShape(0.6), 0.14, 0.07), clay(C.PINK, { roughness: 0.4, clearcoat: 0.6 }), [0.15, 2.05, 0.1], [0, 0, 0.12]);
    g.rotation.y = -0.2;
  },

  /** Support: two chat bubbles. */
  support(g) {
    const bubble = (color, w, h, tailLeft) => {
      const b = new THREE.Group();
      add(b, ext(rrect(w, h, 0.34), 0.26, 0.09), clay(color));
      const t = new THREE.Shape();
      const sx = tailLeft ? -1 : 1;
      t.moveTo(sx * w * 0.18, -h / 2 + 0.1); t.lineTo(sx * w * 0.42, -h / 2 - 0.32); t.lineTo(sx * w * 0.02, -h / 2 + 0.1);
      add(b, ext(t, 0.26, 0.07), clay(color));
      return b;
    };
    const back = bubble(C.G, 1.55, 1.05, true); back.position.set(-0.32, 1.45, -0.3); g.add(back);
    const front = bubble(C.LIME, 1.3, 0.86, false); front.position.set(0.38, 0.75, 0.3); g.add(front);
    for (const x of [-0.32, 0, 0.32]) add(front, sphere(0.09), clay(C.G), [x, 0, 0.24]);
    add(back, rbox(0.7, 0.1, 0.05, 0.04), clay(C.LEAF2), [-0.15, 0.2, 0.22]);
    add(back, rbox(0.45, 0.1, 0.05, 0.04), clay(C.LEAF2), [-0.27, 0.0, 0.22]);
    g.rotation.y = -0.3;
  },

  /** Payments: a wallet, a lime card and gold coins. */
  payments(g) {
    const gold = clay(C.GOLD, { metalness: 0.35, roughness: 0.32, clearcoat: 0.8 });
    add(g, rbox(1.2, 0.78, 0.05, 0.06), clay(C.LIME), [-0.1, 1.12, -0.02], [0, 0, 0.12]);
    add(g, rbox(1.12, 0.12, 0.06, 0.03), clay(0x9cbc3a), [-0.07, 1.25, 0.02], [0, 0, 0.12]);
    add(g, rbox(1.65, 1.15, 0.48, 0.2), clay(C.G), [0, 0.575, 0]);
    add(g, rbox(0.75, 0.46, 0.16, 0.12), clay(C.GD), [0.5, 0.66, 0.25]);
    add(g, softCyl(0.07, 0.06, 0.02), clay(C.LIME), [0.64, 0.66, 0.34], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 3; i++) {
      add(g, softCyl(0.3, 0.1, 0.035), gold, [-0.78, 0.05 + i * 0.105, 0.62], [0, i * 0.4, 0]);
    }
    add(g, softCyl(0.18, 0.02, 0.008), clay(0xd9a531, { metalness: 0.35, roughness: 0.35 }), [-0.78, 0.32, 0.62]);
    const st = new THREE.Group(); st.position.set(0.95, 0.31, 0.55); st.rotation.set(Math.PI / 2, 0, 0.35); g.add(st);
    add(st, softCyl(0.3, 0.1, 0.035), gold, [0, 0, 0], [0, 0, 0]);
    add(st, softCyl(0.18, 0.12, 0.01), clay(0xd9a531, { metalness: 0.35, roughness: 0.35 }), [0, 0, 0]);
    g.rotation.y = -0.35;
  },

  /** Reports: rising bars with a lime arrow. */
  reports(g) {
    add(g, rbox(2.0, 0.14, 1.0, 0.07), clay(C.CREAM), [0, 0.07, 0]);
    const hs = [0.5, 0.82, 1.15, 1.5];
    const cs = [C.GD, C.G, C.GL, 0x6cbb62];
    hs.forEach((h, i) => add(g, rbox(0.34, h, 0.36, 0.09), clay(cs[i]), [-0.66 + i * 0.44, 0.14 + h / 2, 0]));
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.9, 0.95, 0.38), new THREE.Vector3(-0.35, 1.2, 0.38), new THREE.Vector3(0.2, 1.55, 0.38), new THREE.Vector3(0.7, 2.05, 0.38)]);
    add(g, new THREE.TubeGeometry(curve, 48, 0.075, 16), clay(C.LIME));
    add(g, sphere(0.075), clay(C.LIME), [-0.9, 0.95, 0.38]);
    const end = curve.getPoint(1), tan = curve.getTangent(1);
    const cone = add(g, new THREE.ConeGeometry(0.2, 0.36, 32), clay(C.LIME), [end.x + tan.x * 0.12, end.y + tan.y * 0.12, end.z]);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan.normalize());
    g.rotation.y = -0.4;
  },

  /** Store setup: a storefront with a striped awning and a map pin. */
  settings(g) {
    add(g, rbox(1.7, 1.2, 1.0, 0.1), clay(C.CREAM), [0, 0.6, 0]);
    add(g, rbox(1.8, 0.16, 1.1, 0.07), clay(C.G), [0, 1.26, 0]);
    add(g, rbox(0.4, 0.66, 0.08, 0.05), clay(C.G), [-0.45, 0.33, 0.5]);
    add(g, rbox(0.66, 0.42, 0.06, 0.05), clay(C.GLASS, { roughness: 0.2, clearcoat: 1 }), [0.3, 0.55, 0.51]);
    const n = 6, w = 1.8 / n;
    for (let i = 0; i < n; i++) {
      const seg = rbox(w, 0.08, 0.5, 0.03); seg.translate(0, 0, 0.25);
      add(g, seg, clay(i % 2 ? C.CREAM : C.LIME), [-0.9 + w / 2 + i * w, 1.06, 0.5], [0.55, 0, 0]);
    }
    for (let i = 0; i < n; i++) add(g, sphere(w / 2 * 0.98), clay(i % 2 ? C.CREAM : C.LIME), [-0.9 + w / 2 + i * w, 0.85, 0.93], [0, 0, 0], [1, 0.45, 0.45]);
    const pin = new THREE.Group(); pin.position.set(0.35, 1.55, 0.05); g.add(pin);
    add(pin, sphere(0.36), clay(C.RED, { roughness: 0.4, clearcoat: 0.6 }), [0, 0.72, 0]);
    add(pin, new THREE.ConeGeometry(0.315, 0.6, 48, 1, true), clay(C.RED, { roughness: 0.4, clearcoat: 0.6, side: THREE.DoubleSide }), [0, 0.32, 0], [Math.PI, 0, 0]);
    add(pin, sphere(0.14), clay(C.WHITE), [0, 0.76, 0.27], [0, 0, 0], [1, 1, 0.5]);
    g.rotation.y = -0.45;
  },

  /** Team: an ID badge on a lime lanyard. */
  team(g) {
    const card = new THREE.Group(); card.position.set(0, 0.85, 0); card.rotation.z = 0.08; g.add(card);
    add(card, rbox(1.2, 1.55, 0.12, 0.14), clay(C.CREAM));
    add(card, rbox(1.2, 0.32, 0.13, 0.12), clay(C.G), [0, 0.62, 0]);
    add(card, rbox(0.36, 0.1, 0.16, 0.05), clay(C.GD), [0, 0.86, 0]);
    add(card, new THREE.TorusGeometry(0.5, 0.06, 16, 64, Math.PI), clay(C.LIME), [0, 0.88, 0], [0, 0, 0]);
    add(card, sphere(0.17), clay(C.G), [0, 0.2, 0.08], [0, 0, 0], [1, 1, 0.5]);
    add(card, sphere(0.3), clay(C.G), [0, -0.16, 0.06], [0, 0, 0], [1, 0.55, 0.3]);
    add(card, rbox(0.7, 0.08, 0.04, 0.03), clay(C.GL), [0, -0.42, 0.07]);
    add(card, rbox(0.46, 0.08, 0.04, 0.03), clay(0xb9cfbb), [0, -0.56, 0.07]);
    const ck = new THREE.Group(); ck.position.set(0.5, -0.65, 0.1); card.add(ck);
    add(ck, softCyl(0.24, 0.12, 0.05), clay(C.LIME), [0, 0, 0], [Math.PI / 2, 0, 0]);
    add(ck, rbox(0.06, 0.13, 0.05, 0.025), clay(C.G), [-0.05, -0.02, 0.07], [0, 0, 0.75]);
    add(ck, rbox(0.06, 0.24, 0.05, 0.025), clay(C.G), [0.05, 0.02, 0.07], [0, 0, -0.65]);
    g.rotation.y = -0.3;
  },

  /** Empty state: a terracotta pot with a fresh sprout. */
  sprout(g) {
    const terra = clay(C.TERRA);
    add(g, new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.44, 0), new THREE.Vector2(0.48, 0.04), new THREE.Vector2(0.6, 0.86), new THREE.Vector2(0, 0.86)], 64), terra);
    add(g, softCyl(0.7, 0.24, 0.07), clay(0xd27a52), [0, 0.92, 0]);
    add(g, softCyl(0.6, 0.06, 0.02), clay(C.SOIL, { roughness: 0.95 }), [0, 1.03, 0]);
    const stem = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.0, 0), new THREE.Vector3(0.05, 1.35, 0), new THREE.Vector3(-0.02, 1.75, 0)]), 24, 0.045, 12);
    add(g, stem, clay(C.GL));
    add(g, leaf(0.75, 0.32), clay(C.LEAF), [-0.02, 1.72, 0], [0.15, 0, 0.95]);
    add(g, leaf(0.62, 0.28), clay(C.LEAF2), [-0.02, 1.7, 0], [-0.1, 0, -1.0]);
    const star = new THREE.Shape();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 2; const r = i % 2 ? 0.07 : 0.22; const p = [Math.cos(a) * r, Math.sin(a) * r]; i ? star.lineTo(...p) : star.moveTo(...p); }
    add(g, ext(star, 0.04, 0.03), clay(C.LIME), [0.68, 1.95, 0.1]);
    add(g, ext(star, 0.03, 0.02), clay(C.LIME), [-0.7, 1.5, 0.1], [0, 0, 0.3], 0.55);
    g.rotation.y = -0.25;
  },
};

function render(name) {
  const scene = new THREE.Scene();
  scene.environment = env;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xdfe6cf, 0.55));
  const key = new THREE.DirectionalLight(0xfff4e2, 2.3);
  key.position.set(-2.2, 9.5, 3.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 25 });
  key.shadow.radius = 10;
  key.shadow.blurSamples = 24;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xe9fff1, 0.55);
  fill.position.set(4, 2.5, 3);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9);
  rim.position.set(1, 4, -6);
  scene.add(rim);

  const g = new THREE.Group();
  ICONS[name](g);
  scene.add(g);
  g.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(g);
  const size = box.getSize(new THREE.Vector3());
  g.scale.multiplyScalar(2.5 / Math.max(size.x, size.y, size.z));
  g.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(g);
  const c = box.getCenter(new THREE.Vector3());
  g.position.x -= c.x;
  g.position.z -= c.z;
  g.position.y -= box.min.y;
  g.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(g);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ color: 0x0e2a1c, opacity: 0.22 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  const ty = box.max.y * 0.47;
  const d = 8.6, el = (17 * Math.PI) / 180;
  cam.position.set(0, ty + d * Math.sin(el), d * Math.cos(el));
  cam.lookAt(0, ty, 0);
  renderer.render(scene, cam);
  return renderer.domElement.toDataURL('image/png');
}

window.ICON_NAMES = Object.keys(ICONS);
window.renderIcon = render;
window.ready = true;

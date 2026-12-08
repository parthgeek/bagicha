// Records a scripted walkthrough of the customer app as an MP4.
// Usage: node scripts/record-demo.mjs [baseUrl] [outDir]
import { chromium } from 'playwright';
import ffmpegPath from 'ffmpeg-static';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.argv[2] || 'http://localhost:5179';
const OUT = path.resolve(process.argv[3] || 'recording');
const FRAMES = path.join(OUT, 'frames');
const SHOTS = path.join(OUT, 'screens');
fs.rmSync(FRAMES, { recursive: true, force: true });
fs.mkdirSync(FRAMES, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch(process.env.PW_EXEC ? { executablePath: process.env.PW_EXEC } : {});
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);

const frames = [];
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  const f = path.join(FRAMES, `${String(frames.length).padStart(6, '0')}.jpg`);
  fs.writeFileSync(f, Buffer.from(data, 'base64'));
  frames.push({ f, t: metadata.timestamp });
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});

const wait = (ms) => page.waitForTimeout(ms);
let mouse = { x: 960, y: 900 };
const el = (d) => d === 'screen' ? page.locator('[data-d="screen"]') : page.locator(`.layer-top [data-d="${d}"]:visible`).first();

async function glide(x, y, steps = 22) {
  const sx = mouse.x, sy = mouse.y;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    await page.mouse.move(sx + (x - sx) * e, sy + (y - sy) * e);
    await wait(12);
  }
  mouse = { x, y };
}
async function tap(d, { pause = 650, dx = 0, dy = 0 } = {}) {
  const loc = el(d);
  await loc.waitFor({ state: 'visible', timeout: 10000 });
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  await glide(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy);
  await wait(140);
  await page.mouse.down(); await wait(110); await page.mouse.up();
  await wait(pause);
}
async function scroll(d, dist, { steps = 26, at } = {}) {
  const b = await el(d).boundingBox();
  await glide(at?.x ?? b.x + b.width / 2, at?.y ?? b.y + b.height * 0.6);
  const per = dist / steps;
  for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, per); await wait(28); }
  await wait(500);
}
async function type(text, delay = 110) { await page.keyboard.type(text, { delay }); }
const caption = (n) => page.evaluate((x) => window.__caption(x), n);
async function shot(name) {
  const b = await page.locator('.phone').boundingBox();
  await page.addStyleTag({ content: '.touch{visibility:hidden!important}' }).then((h) => h.evaluate((n) => (n.id = 'hide-touch')));
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), clip: b });
  await page.evaluate(() => document.getElementById('hide-touch')?.remove());
}

await page.goto(`${BASE}/?demo=1&record=1`);
await page.waitForLoadState('networkidle');
await page.evaluate(() => document.fonts.ready);
await page.mouse.move(mouse.x, mouse.y);
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
const T0 = Date.now();

// 01 Splash
await caption(0);
await wait(1200); await shot('01-splash');
await wait(1700);
await page.evaluate(() => window.__bagicha.reset({ k: 'login' }));

// 02 Login
await caption(1);
await wait(900);
await tap('phone', { pause: 300 });
await type('9876543210', 95);
await wait(500); await shot('02-login');
await tap('get-otp', { pause: 900 });
await type('4827', 260);
await wait(250); await shot('03-otp');

// 03 Serviceability
await wait(600);
await caption(2);
await wait(1900); await shot('04-serviceability');
await wait(600);
await tap('confirm-loc', { pause: 1200 });

// 04 Home feed
await caption(3);
await shot('05-home');
await wait(1400);
await scroll('home-scroll', 520);
await wait(500);
await tap('add-spinach', { pause: 500 });
await tap('add-tomato', { pause: 450 });
await tap('plus-tomato', { pause: 700 });
await scroll('home-scroll', 330, { at: { x: 960, y: 520 } });
await wait(700); await shot('06-home-rails');
await scroll('home-scroll', 420, { at: { x: 960, y: 520 } });
await tap('add-mango', { pause: 900 });
await scroll('home-scroll', -1400, { at: { x: 960, y: 520 } });

// 05 Categories
await caption(4);
await tap('tab-categories', { pause: 900 });
await tap('side-daily', { pause: 900 });
await tap('add-okra', { pause: 700 }); await shot('07-categories');
await scroll('side', 260, { steps: 18 });
await tap('side-fruits', { pause: 900 });
await tap('side-dairy', { pause: 700 });
await tap('add-milk', { pause: 900 });

// 06 Search
await caption(5);
await tap('tab-home', { pause: 700 });
await tap('search', { pause: 900 });
await type('dhan', 230);
await wait(900); await shot('08-search');
await tap('add-coriander', { pause: 900 });
await tap('back', { pause: 900 });

// 07 Product detail
await caption(6);
await tap('card-cucumber', { pause: 1300, dy: -40 });
await shot('09-product');
await tap('variant-1', { pause: 600 });
await scroll('screen', 360, { at: { x: 960, y: 600 } });
await wait(700);
await tap('add-cucumber', { pause: 1100 });
await tap('back', { pause: 1000 });

// 08 Cart
await caption(7);
await tap('cartbar', { pause: 1400 });
await shot('10-cart');
await scroll('cart-scroll', 330);
await tap('apply-coupon', { pause: 1600 });
await tap('tip-20', { pause: 800 });
await scroll('cart-scroll', 500);
await wait(900); await shot('11-bill');
await tap('to-pay', { pause: 1200 });

// 09 Payment
await caption(8);
await shot('12-payment');
await tap('pay-phonepe', { pause: 600 });
await tap('pay-cod', { pause: 700 });
await tap('pay-gpay', { pause: 900 });
await tap('pay-now', { pause: 1700 });
await shot('13-order-placed');
await wait(2300);

// 10 Live tracking
await caption(9);
await glide(1500, 700);
await wait(3500); await shot('14-tracking-packing');
await wait(6500); await shot('15-tracking-out-for-delivery');
await wait(9500); await shot('16-tracking-arriving');
await wait(1800);

// 11 Orders & help
await caption(10);
await tap('back', { pause: 1300 });
await shot('17-orders');
await tap('tab-account', { pause: 1100 });
await shot('18-account');
await tap('help', { pause: 1100 });
await tap('qr-0', { pause: 3200 });
await shot('19-support');
await wait(1200);
const T1 = Date.now();

await cdp.send('Page.stopScreencast');
await wait(300);
await browser.close();

// Build constant-frame-rate MP4 from the timestamped frames.
const list = [];
for (let i = 0; i < frames.length; i++) {
  const next = i + 1 < frames.length ? frames[i + 1].t : frames[i].t + 0.5;
  list.push(`file '${frames[i].f}'`, `duration ${Math.max(0.001, next - frames[i].t).toFixed(4)}`);
}
list.push(`file '${frames[frames.length - 1].f}'`);
const listFile = path.join(OUT, 'frames.txt');
fs.writeFileSync(listFile, list.join('\n'));
const mp4 = path.join(OUT, 'bagicha-customer-app-walkthrough.mp4');
execFileSync(ffmpegPath, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listFile,
  '-vf', 'fps=30,scale=1920:1080:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18',
  '-movflags', '+faststart', mp4]);
console.log(JSON.stringify({ frames: frames.length, seconds: (T1 - T0) / 1000, fps: frames.length / ((T1 - T0) / 1000), mp4 }));

# Bagicha Store Ops — admin panel (prototype)

Clickable, high-fidelity prototype of the web panel that runs the Bagicha dark store
(Bagicha Farm Store, Baner, Pune). Staff use it to take orders from "new" to "delivered" in 14 minutes,
keep stock fresh, and reconcile money. Everything runs in the browser on mock data.
A built-in simulator creates orders and moves riders so the panel feels live.

## What's new in 2.0

The panel was redesigned so a new team member can find their way on day one. All business logic, the simulator and the demo flow are unchanged.

- **Simpler navigation.** Short plain labels (Home, Orders, Packing, Riders, Stock…) in five groups, each with 3D artwork. Every role still sees only its own screens.
- **Search everything with ⌘K / Ctrl K (or `/`).** Jump to a page, open an order by ID, find a customer, or run an action (pause the store, switch demo role, create a demo order).
- **"How this page works" on every screen.** A side panel with 2–4 plain steps for that page, plus the timer colour key. The help text lives in one file, `src/lib/nav.ts`.
- **First-run tour.** A 30-second guided tour the first time someone signs in; re-run it from the account menu or the palette.
- **Home is now "Today".** A hero with the headline numbers, an on-time ring and a live pipeline (New → Picking → Packed → On the road → Delivered). "Needs you now" lists only problems that need a person and shows "All clear" otherwise.
- **Charts.** Gradient areas and bars, sparklines on stat tiles, a payment-mix donut and a funnel with conversion %. The series palette (green, orange, blue, pink) passes colour-blind separation checks.
- **Look and feel.** Geist for UI, Geist Mono for IDs and timers, Plus Jakarta Sans for titles. Warm paper canvas, floating sidebar, glass top bar, motion on numbers and page changes. Reduced motion is respected.

### Artwork

3D icons are transparent WebP files in `public/art/`, one per page (names are in `ArtName` in `src/lib/nav.ts`). `src/lib/art.ts` lists which icons exist. Any name not listed shows a green gradient tile instead.

- **Orders** is a generated image. Its source is `art-src/orders.png`, and `art-src/cutout.py` keys out the cream background: `python3 art-src/cutout.py art-src public/art`.
- **Every other icon**, including Home's farm house, is a clay-style three.js model in `art-src/3d/studio.js`. All icons share one camera, light rig and palette, so the set matches. To change or add one, edit its function in `ICONS` and run:

      cd art-src/3d && npm install && npx playwright install chromium
      node render.cjs              # or: node render.cjs dashboard,team
      python3 finish.py out ../../public/art

  `finish.py` trims each render, pads it to a square and writes WebP. Then add any new name to `ART_READY`.

## Run it

Needs Node 20 or newer.

    cd admin
    npm install
    npm run dev            # http://localhost:3100

Other scripts: `npm run build && npm run start` (production build, same port), `npm run typecheck`.

## Signing in

Pick a role on the login screen. Either method works with demo values:

| Role | Demo user | Lands on | Can see |
|---|---|---|---|
| Admin / owner | Jatin | Today (home) | Everything |
| Store manager | Parth | Today (home) | Orders, packing, dispatch, inventory, store and zone |
| Picker / packer | Jatin1 | Packing station (tablet layout, no sidebar) | Packing only |
| Ops / support | Parth1 | Orders | Orders, customers, support, refund requests |
| Finance | Jatin2 | Payments | Payments, refund approval, COD, reports |

- Email and password: the email is pre-filled; the password `bagicha@123` (any 6+ characters) works.
- Mobile OTP: use `123456` (any 6 digits work).

After sign-in, the dashed **role pill** in the top bar (or ⌘K → "View as…") switches role without signing out, so you can play every part in one demo.

## Demo script (about 5 minutes)

1. **Manager, Today**: a new order arrives every 20–30 s with a toast and a chime. KPIs, the hourly chart and the feed update.
2. **Orders**: open a card in the *New* lane, then **Assign picker** and choose *Jatin1*. The order moves to *Picking*.
3. **View as Picker → Packing station**: Jatin1's order is first in the queue.
   - Pick items with the tick buttons, a typed barcode, or **Simulate scan: next item**.
   - Use **OOS** on one item: either remove it with an automatic refund, or substitute it.
   - **Mark packed**: choose 2 bags, preview the QR bag labels, then *Print 2 labels & mark packed*. Stock goes down at once, first-expiry-first-out.
4. **View as Manager → Riders**:
   - The packed order is offered to the rider at the front of the FIFO queue, who has 30 s to accept. If they decline it goes to the next rider; the manager can override.
   - Once accepted, the order is *Out for delivery* and the rider moves along the route on the live map.
5. **Order drawer** (click the order anywhere): **Skip to arrival**, then enter the 4-digit OTP shown in the drawer. A wrong OTP is rejected. The order becomes *Delivered* and the dashboard counts it.
6. **Top-bar status pill → Pause new orders** (or *Store & zone*): the store shows *Paused* and the simulator stops creating orders.
7. **View as Finance → Payments & refunds → COD reconciliation**:
   - Two morning-shift riders are short. **Record deposit** settles them.
   - Then go to **Reports → Refunds** and click **Export CSV**.

Other things worth showing:
- the order table with filters and CSV export;
- inventory batches with sell-by bars and write-off;
- the catalog's bulk CSV upload (the sample file has deliberate error rows);
- the delivery zone polygon editor;
- the support inbox with order context and quick actions;
- coupons and banners;
- team invites and role changes.

### Simulator (round button, bottom right; hover to see its label)

- Pause/run the clock, speed ×1/×2/×5/×10.
- Order frequency (20–30 s, 45–60 s, 2 min, off).
- **Background staff**: lets virtual pickers and riders progress orders nobody has touched. Turn it off to drive every order by hand.
- **Create a new order now**.
- **Reset demo data**.

Demo state survives a browser refresh within the same tab: it is kept in `sessionStorage` for up to 3 hours. **Reset demo data** starts again from a fresh seed. A new tab also starts a fresh demo.

## How it is built

- Next.js 16 (App Router), React 19, TypeScript.
- Ant Design 6 for components (themed in `components/Providers.tsx`); Recharts for charts; `motion` for animation; `cmdk` for the command palette.
- zustand + immer for state.
- The map is a stylised SVG of the Baner area, not tiles.

```
src/
  mock/data.ts          single mock-data module
                        (products, SKUs, batches, customers, riders, team, today's orders, 30-day history)
  lib/store.ts          all state + every action the UI calls; also the live simulator (tick)
  lib/selectors.ts      derived data: stock availability, KPIs, SLA urgency, FIFO rider queue
  lib/biz.ts            business rules: bill (₹199 free delivery, ₹25 fee, ₹4 handling, FRESH50, tip), order states
  lib/geo.ts            map geometry, routes, trip times, zone polygon maths
  lib/rbac.ts           roles → pages and actions
  views/*.tsx           one file per screen
  lib/nav.ts            nav labels, page blurbs and the "How this page works" steps
  components/           shell (sidebar, top bar, bell, simulator, tour), command palette, guide drawer,
                        order and customer drawers, map, shared UI (Art, Kpi, PageHeader…)
  app/(panel)/*         thin route wrappers around views
```

**The API boundary is `src/lib/store.ts`.** Every user action is a named store action, such as `assignPicker`, `markPacked`, `assignRider`, `verifyOtp`, `createRefund`, `decideRefund`, `recordDeposit`, `adjustStock`, `setPaused` and `updateSettings`.

To connect a backend:
1. Make each action call the matching endpoint, then apply the server's response.
2. Replace `tick()` with a websocket or SSE subscription for order, rider and stock events.
3. Replace `buildSeed()` with initial fetches.

The views do not need to change.

Business rules modelled:
- Order states: CREATED → PAYMENT_PENDING → CONFIRMED → PICKING → PACKED → OUT_FOR_DELIVERY → DELIVERED, plus CANCELLED and REFUNDED.
- Timers: a 14-minute promise, a 2-minute pick-and-pack target, a 30-second rider accept window.
- Stock: reserved stock (carts plus open orders); FEFO batch deduction; low-stock and out-of-stock alerts.
- Refunds: ops/manager refunds need finance approval.
- Payments: 6% of online payments fail.

## What is mocked, and what needs a real integration

| Area | In this prototype | Needs for production |
|---|---|---|
| **Backend & data** | In-browser zustand store seeded by `src/mock/data.ts`; resets per tab | Orders, inventory, catalog, customer, rider and finance services; database; audit log |
| **Real-time updates** | `setInterval` simulator creates orders, advances states, moves riders | Websocket/SSE event stream; push from the customer and rider apps |
| **Authentication & roles** | Any password / any 6-digit OTP; role kept in `localStorage` | Real auth (password + SMS OTP), sessions, server-side role checks, invite emails |
| **Payments** | Fake gateway refs (`pay_…`); 6% random failures; UPI collect "pending" state | Payment gateway (e.g. Razorpay/Cashfree): capture webhooks, payment status, settlement reports |
| **Refunds** | Status flips PROCESSING → PROCESSED after a few seconds; wallet refunds instant | Gateway refund API and webhooks; wallet ledger; approval workflow stored server-side |
| **COD** | Cash per rider computed from trips; deposits recorded in memory | Rider app cash collection, counter deposit receipts, daily settlement |
| **Maps & location** | Stylised SVG map; straight L-shaped routes; trip time from distance | Map tiles (Google Maps/Mapbox/OSM), geocoding of addresses, routing and ETA, live rider GPS from the rider app |
| **Delivery zone** | Polygon stored in memory; coverage counted against seeded addresses | Persisted geo-fence used by the customer app's serviceability check |
| **Rider assignment** | FIFO queue; acceptance decided randomly (88% accept) | Rider app with accept/decline, push notifications, shift and attendance |
| **SMS / push / calls** | Toasts in the panel; "OTP re-sent" and "Calling…" are messages only | SMS gateway for OTPs and order updates; push to customer and rider apps; masked calling (e.g. Exotel) |
| **Delivery OTP** | Generated and shown in the drawer for the demo | Generated server-side; shown only to the customer; verified by the rider app |
| **Barcode scanning** | Keyboard input: a USB or Bluetooth scanner in keyboard-wedge mode works as is; "Simulate scan" button | Real SKU barcodes on shelves; optional camera scanning on tablets |
| **Label printing** | Browser print preview of QR bag labels | Thermal label printer (ZPL/ESC-POS) through a print service or local agent |
| **Images & bulk upload** | Product images picked from bundled files; CSV parsed in the browser | Image upload to object storage/CDN; server-side CSV validation and import jobs |
| **Reports** | Generated 30-day history plus live today; CSV built in the browser | Reporting tables or warehouse; scheduled exports |
| **Support inbox** | Seeded tickets; new tickets appear every few minutes | Chat backend linked to the customer app; agent assignment |
| **Multiple stores** | Store selector with one store ("Add another store" is a placeholder) | Store entity on all data; per-store roles |
| **Sound** | WebAudio chime for new orders | Same, plus desktop notifications if wanted |

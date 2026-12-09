Build a clickable, high-fidelity prototype of the **admin web panel** for "Bagicha" at projects2, a quick-commerce app (similar in model to Blinkit, Zepto and Swiggy Instamart) that sells homegrown organic vegetables, fru
its and farm dairy from **one dark store**. The customer app UI is already done; this panel is what the store and operations team use to run the business: orders, packing, delivery, stock, catalog and reports.

Use the Blinkit-style operating model as the reference for *how it works*, but use our own brand, layout and visuals. Do not copy any other company's name, logo, screens or styling.

## Business context

- **One dark store:** "Bagicha Farm Store, Baner, Pune". It is a warehouse closed to walk-in customers and serves a 2–3 km delivery zone. The system must be designed so more stores can be added later (show a store selector, even with one store).
- **Catalog:** about 30 SKUs for the prototype across 7 categories: Leafy Greens, Daily Veggies, Roots & Tubers, Exotic Picks, Herbs & Seasoning, Seasonal Fruits, Farm Dairy & Eggs. Each product has a name, Hindi name, unit, MRP, selling price, source farm and harvest time.
- **Promise:** delivery in about 14 minutes. Targets: picking under 2 minutes, rider trip 6–8 minutes.
- **Order money rules:** free delivery above ₹199 (otherwise ₹25), handling charge ₹4, coupon FRESH50 (₹50 off above ₹299), optional rider tip.
- **Payments:** UPI, card, wallet and cash on delivery (COD).
- **Riders:** stationed at the store, assigned first-in-first-out, with manager override. The rider confirms delivery with a 4-digit customer OTP.
- **Order states:** CREATED → PAYMENT_PENDING → CONFIRMED → PICKING → PACKED → OUT_FOR_DELIVERY → DELIVERED, plus CANCELLED and REFUNDED.
- **Order IDs** look like `BG-20512`.

## Users and roles

Show a role switcher in the prototype so each view can be demonstrated:
1. **Admin / owner:** sees everything.
2. **Store manager:** orders, packing, dispatch, inventory, store settings.
3. **Picker / packer:** only the packing station (tablet-friendly view).
4. **Ops / support:** orders, customers, support tickets, refunds.
5. **Finance:** payments, refunds, COD reconciliation, reports.

## Screens and features

1. **Login:** email + password or mobile OTP, then land on the screen for that role.

2. **Live dashboard (home):**
   - KPI cards for today: orders, GMV, average order value, average delivery time, % delivered on time, cancellations, riders online, low-stock SKUs.
   - Orders-by-hour chart and an order funnel by state.
   - A live order feed that updates by itself.
   - Alerts panel: orders breaching their time limit, SKUs out of stock, riders idle, payment failures.

3. **Orders (live board):**
   - Kanban columns by state (New, Picking, Packed, Out for delivery, Delivered), each card showing order ID, item count, amount, payment type, customer area and a **countdown timer** that turns amber then red as the promise is about to be missed.
   - A table view with search and filters (state, payment, date, rider).
   - **Order detail drawer:** items with images, customer and address on a mini map, payment status, bill breakdown, a timeline of every state change with timestamps, assigned picker and rider, and the delivery OTP status.
   - **Actions:** assign picker, mark packed, assign or re-assign rider, cancel with reason, refund an item or the full order, call the customer, add an internal note.

4. **Packing station (picker view, tablet layout):**
   - Queue of confirmed orders, oldest first, with a pick timer.
   - **Pick list sorted by shelf location** (aisle → rack → bin), with product image, quantity and unit.
   - **Scan-to-confirm:** a barcode input (simulate with a button or typing) that ticks each item.
   - Mark an item **out of stock**, which removes it from the order and creates an automatic refund for that item, or suggest a substitute.
   - **Mark packed:** enter the bag count and print a bag label showing order ID, customer name, area and a QR code. The order then moves to dispatch.

5. **Dispatch and riders:**
   - Rider list with status: at store (free), on delivery, returning, offline. Show the FIFO queue of free riders.
   - **Auto-assign** the next free rider when an order is packed, with manager override. If a rider doesn't accept within 30 seconds, re-assign automatically.
   - **Live map:** store location, the delivery-zone polygon, rider positions moving along routes, and customer drop pins.
   - Rider detail: today's trips, average trip time, COD cash collected, rating.

6. **Inventory:**
   - Per-SKU table: on-hand, reserved (in carts and open orders), available, low-stock threshold, status.
   - **Freshness batches:** each batch shows farm, harvest date and time, quantity, and an expiry or "sell by" time. Highlight batches close to expiry, because the produce is perishable.
   - Stock adjustments with a reason (new stock received, damaged, expired, count correction) and a history log.
   - Toggle a SKU out of stock so it disappears from the customer app.

7. **Catalog and pricing:**
   - Product list with images, category, unit, MRP, selling price, discount %, farm source, and a published/hidden toggle.
   - Add/edit product form, including multiple pack sizes (for example 500 g and 1 kg).
   - Category management with images and display order.
   - Bulk upload by CSV, with a preview and error rows.

8. **Store and delivery-zone settings:**
   - **Draw and edit the delivery polygon on a map**, and set the delivery radius.
   - Operating hours, promised ETA, minimum order value, delivery fee, free-delivery threshold, handling charge.
   - A prominent **"Pause new orders"** switch for overload, plus an option to raise the shown ETA.

9. **Customers:** list and search, profile with order history, total spend, refunds, saved addresses, and block/unblock.

10. **Payments and refunds:**
    - Payment list with gateway status (Razorpay-style: captured, failed, pending).
    - Refund queue with approve/reject and refund status.
    - **COD reconciliation:** cash collected per rider per day versus cash deposited at the store, with the difference highlighted.

11. **Offers and content (basic):** coupon management (code, discount, minimum order, validity, usage count) and home-banner management for the customer app.

12. **Support inbox:** customer chat tickets linked to orders, with quick actions (refund item, resend OTP, call rider) and a status of open, pending or resolved.

13. **Reports:** sales by day, item-wise sales, average delivery time, on-time %, picker performance (orders per hour, pick time), rider performance, wastage and expired stock, and cancellations by reason. Every report has date filters and CSV export.

14. **Team and roles:** invite users, assign a role, and activate/deactivate users.

15. **Notifications:** a bell icon with alerts for delayed orders, low stock, new support tickets and payment failures.

## Design direction

- **Layout:** desktop-first web app at 1440 px wide. Collapsible left sidebar for navigation; a top bar with the store selector, a "Store live / Paused" status pill, a live clock, notifications and the user menu. The packing station must also work on a 10-inch Android tablet in landscape.
- **Brand:** match the customer app's green, fresh-produce theme.
  - Primary: deep forest green `#0F6B43` (dark `#0A3A28`, light `#E4F4E8`)
  - Accent: lime `#D6F36B`
  - Background: warm cream `#F7F5EE`, cards white, text `#12201A`, muted text `#74827A`
  - Status colours: green = on time, amber `#F2A93B` = at risk, tomato red `#E4572E` = late, cancelled or out of stock
- **Fonts:** Plus Jakarta Sans for UI; Fraunces for page titles only.
- **Style:** clean and data-dense but calm, with rounded corners (12–16 px), soft borders instead of heavy shadows, and clear status badges. Show product thumbnails wherever items appear.

## Technical requirements

- **Stack:** Next.js + React + TypeScript, with Ant Design or MUI for tables, forms and drawers. Use a charting library such as Recharts. Use Leaflet or Google Maps for the maps, or a stylised SVG map for the prototype.
- **No real backend yet.** Use realistic mock data in one data module, so it can later be swapped for the real NestJS API.
- **Make it feel live:**
  - A simulator creates a new order every 20–30 seconds.
  - Timers tick down.
  - Orders move through states when actions are taken.
  - Riders move on the map.
  - Stock numbers go down when orders are packed.

## Demo flow that must work end to end

1. A new order arrives: it appears in the dashboard feed and in the New column, with a sound or toast alert.
2. The manager assigns a picker. On the packing station, the picker scans items, marks one item out of stock (an automatic refund is created), and marks the order packed with 2 bags.
3. A rider is auto-assigned from the FIFO queue. The order moves to Out for delivery and the rider moves on the live map.
4. The delivery OTP is verified, the order is Delivered, and the dashboard KPIs and inventory update.
5. The manager toggles "Pause new orders", and the store status changes to Paused.
6. The finance user opens COD reconciliation and a refunds report, then exports a CSV.

## Deliverables

- The running prototype source code with a README explaining how to run it.
- A short list of what is mocked and what will need real APIs later: payments, maps, SMS/push, barcode scanner hardware.

# Bagicha — Customer App (UI prototype)

Clickable UI prototype of the Phase 1 customer app: a quick-commerce app for one dark store
selling homegrown, organic vegetables, fruits and farm dairy. Brand name and colours are placeholders.

Flows: splash → OTP login → serviceability check → home feed → categories → search →
product page (farm traceability) → cart (coupon, tip, bill) → payment (UPI / card / wallet / COD) →
order placed → live tracking (rider on map, ETA, delivery OTP) → orders / reorder → account → support chat.

Product photos were generated with ChatGPT and sliced into `public/products/`.

## Run
    npm install
    npm run dev          # open http://localhost:5173  (add ?demo=1 for the presentation frame)

## Re-record the walkthrough video
With the dev server running on port 5179:

    PW_EXEC="<path to Chrome/Chromium>" node scripts/record-demo.mjs http://localhost:5179 ../recording

Outputs `bagicha-customer-app-walkthrough.mp4` (1920×1080, 30 fps) and per-screen PNGs.

## Demo
- Walkthrough video: `docs/demo/bagicha-customer-app-walkthrough.mp4`
- Screen stills: `docs/demo/screens/`
- Admin panel brief (next phase): `admin-panel-prompt.md`

## Admin panel
The store-ops web panel prototype lives in [`admin/`](admin/README.md): `cd admin && npm install && npm run dev`, then open http://localhost:3100.

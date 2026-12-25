# 🌿 Greenleaf Café — QR ordering, order-ahead & 3D table picker

A full-stack café system: **Next.js** (App Router, Tailwind, lucide icons, react-three-fiber) + **Express** API.

## What it does

| Flow | How it works |
| --- | --- |
| **Dine-in** | Guest joins the Wi-Fi (QR on table), scans their **table QR** → menu opens with the table locked in → places order. Each QR carries a secret key, so a table number can't be faked. |
| **Staff console** `/staff` | New orders arrive live (with a chime). Staff **approve → kitchen queue → start cooking → ready (SMS sent) → picked up**. Decline with a reason, mark cash payments, free tables, read feedback, print QR codes. |
| **Ready text** | Marking an order *Ready* texts the customer "your order is ready, please pick it up". Demo mode shows the text on the customer's page and in the staff *Messages* tab; add Twilio keys for real SMS. |
| **Pay & feedback** | After approval the order page offers tip + payment (demo gateway, pay-at-counter option), then a star rating / tags / comment. |
| **Order ahead / book** `/order-ahead` | From home or on the way: pick arrival time → pick a free table in 3D (availability is computed **for that arrival time**) → pick food. The kitchen is scheduled to start cooking `prep time + 2 min` before arrival so food is ready as the guest walks in. "I'm here" check-in button tells staff. |
| **3D café** `/explore` | Orbit the café, tap a table, then **"See the view from this seat"** to sit down virtually and look around (window, garden, counter). Hop between tables with ◀ ▶. Colour rings show available / occupied / reserved in real time. |
| **Menu & navbar** `/menu` | Full menu (56 items, prices in **NRs**) with real photos, veg filter, search and category chips. Desktop: top navbar. **Phones: icon navbar pinned to the bottom** (Home · Menu · 3D View · Order, with a cart badge). |
| **Photo tour & uploads** | Staff → **Gallery** uploads photos of the real café. *Wall photos* are framed on the walls of the 3D café; *360° panoramas* open in `/explore` → **Photo tour** (drag to look around). Any visitor can also open **their own** photo in the viewer (stays on their device). |
| **Online QR** | The *Order ahead* QR (landing page and print sheet) can be shared online or at the door. |

## Run it

Requires Node 22.9+. **`backend/` and `frontend/` are two independent projects** — each has its own `package.json`, `node_modules`, `.gitignore`, `.env` and `render.yaml`, and can live in its own Git repository. Run them in two terminals:

```bash
# terminal 1 - API on :4000
cd backend
# create backend/.env (see "Configuration" below) - optional for local development
npm install
npm run dev

# terminal 2 - website on :3000
cd frontend
npm install
npm run dev
```

Open http://localhost:3000 and sign in at `/login` (default accounts are created on first start; see the production checklist before going live).

### Try it on your phone (same Wi-Fi)
1. Run `npm run dev`; the API prints the address QR codes will use (your LAN IP, e.g. `http://192.168.1.88:3000`).
2. Staff → **Print QR codes** shows the Wi-Fi, order-ahead and per-table QR codes. Scan one with your phone.
   If the LAN address is wrong (VPN / virtual adapters), set `PUBLIC_URL` in `backend/.env`.

### Production

**Roles.** `admin` runs everything (menu, floor plan, team, settings, sales). `staff` only runs the day: live orders, tables, feedback, messages, gallery, QR sheets and sales view. Staff cannot create, edit or delete menu items, tables or accounts — the website hides those pages **and** the API refuses them (403).

**Before you deploy — checklist**
1. **Passwords.** Set strong `ADMIN_PASSWORD` and `STAFF_PIN` (8+ characters, not `admin123` / `1234`) *before the first start*. The seeded accounts are created once; after that change passwords in the dashboard (key icon in the sidebar). In production the API refuses to start while the defaults are still in use.
2. **HTTPS + addresses.** Serve the site over HTTPS. Backend: `NODE_ENV=production`, `PUBLIC_URL=https://your-site`, optional `CORS_ORIGINS` for extra site addresses, `TRUST_PROXY=1` behind Render/Railway/Fly. Frontend: `NEXT_PUBLIC_API_URL=https://your-api` — this is read **at build time**, so rebuild after changing it.
3. **Persistent disk.** Put the database and uploaded photos on a disk that survives deploys: `DB_FILE=/var/data/db.json` (photos go to `/var/data/uploads`). Without it every deploy wipes orders, menu and accounts. Back up that folder.
4. **Contact details.** Dashboard → Settings → phone, email, address, hours, map link and the optional announcement banner.
5. **Sample data.** The "sample orders" button is disabled in production (set `ALLOW_DEMO_DATA=1` only if you really want it).
6. **Payments / SMS.** Payments are a demo until you connect a gateway; SMS is demo until `TWILIO_*` are set (see *Things to know before going live*).
7. **Test it.** Run the test suite below against a *throwaway* database, then do a real order on your phone.

**Run on one machine** (VPS / Raspberry Pi / the café PC)
```bash
cd frontend && npm install && NEXT_PUBLIC_API_URL=https://api.yourcafe.com npm run build && npm start &   # website :3000
cd ../backend && npm install && NODE_ENV=production PUBLIC_URL=https://order.yourcafe.com npm start         # API :4000
```
Put nginx / Caddy in front for HTTPS (proxy the site host to :3000 and the API host to :4000, and allow long-lived connections for `/api/*/stream`).

**Render.com:** see `backend/render.yaml` and `frontend/render.yaml` (one per repo) — or create the two services by hand with the values in those files.

## Menu photos
Static photos live in `frontend/public/assets/menu/<item-id>.jpg`. Food items without a photo are left off the menu automatically; drinks without one show an icon.

## Configuration — `.env` files only (never committed)
Both projects read a plain **`.env`** file in their own folder (it is git-ignored). There is no `.env.example`; this section is the reference.

**`backend/.env`** (loaded automatically by `npm run dev` / `npm start`)
```
PORT=4000
NODE_ENV=development            # "production" on the server
PUBLIC_URL=                     # production: https://your-website (must be https). Local: leave empty (uses your LAN IP)
TRUST_PROXY=1                   # production behind Render/Railway/Fly
DB_FILE=/var/data/db.json       # production: a persistent disk; uploads go next to it
CORS_ORIGINS=                   # optional extra website origins, comma separated
ADMIN_PASSWORD=                 # first start only: password of the seeded "admin" account (8+ chars)
STAFF_PIN=                      # first start only: password of the seeded "staff" account (8+ chars)
CAFE_NAME=Greenleaf Café
CURRENCY=NRs
TAX_RATE=0.13
WIFI_SSID=Greenleaf-Guest
WIFI_PASSWORD=
WIFI_SECURITY=WPA               # WPA | WEP | nopass
CAFE_PHONE=  CAFE_EMAIL=  CAFE_ADDRESS=  CAFE_HOURS=  CAFE_MAP_URL=   # or edit in Dashboard → Settings
TWILIO_ACCOUNT_SID=  TWILIO_AUTH_TOKEN=  TWILIO_FROM=                 # optional real SMS
ALLOW_DEMO_DATA=                # production only: 1 = allow the sample-orders button
```

**`frontend/.env`** (read at build time)
```
NEXT_PUBLIC_API_URL=            # empty in development; production: https://your-api (rebuild after changing)
```
On Render, put the same values in each service's *Environment* tab instead of a file.

Gallery uploads are stored in `backend/data/uploads/`. Menu and table layout live in the database (first-run seed: `backend/src/db/data.js`).

## Project layout
```
backend/src
  server.js     routes (public, staff), rate limiting, SSE endpoints
  orders.js     order lifecycle, table availability, cook scheduling, payments, feedback
  notify.js     SMS (demo or Twilio)    realtime.js  server-sent events hub
  data.js       menu + tables           db.js        JSON-file store (swap for a real DB)
frontend
  app/          pages: / , /t/[id] (QR dine-in), /order-ahead, /explore, /order/[id], /staff, /staff/qr
  components/   MenuBrowser, Checkout, TablePicker, cafe3d/CafeScene (three.js)
```

## Things to know before going live
- **Payments are a demo.** `payOrder()` in `backend/src/modules/orders.js` marks card/wallet payments paid instantly and collects no card data. Create a payment intent there (Stripe, Razorpay, eSewa, Khalti…) and mark orders paid from the provider's webhook.
- **SMS** is demo mode until `TWILIO_*` are set.
- **Storage** is a JSON file (`backend/data/db.json`) — fine for one café, replace `db.js` for multi-instance deployments.
- **"Must be on the café Wi-Fi"** can't be verified by a web page. Use your router's captive portal / guest-network isolation if you want to restrict ordering to on-premises devices; the secret key in each table QR already stops remote table spoofing.
- Change `STAFF_PIN` (the staff console uses a single shared PIN).

## Tests
`backend/test/smoke.mjs` is an end-to-end API + security test (50 checks): sign-in and lockout, that **staff are refused (403) on every menu / team / floor-plan / settings endpoint**, tokens never accepted in URLs, no secrets in public responses, order lifecycle and payment rules, upload and CORS safety.

Always run it against a **throwaway** database, never your real one:
```bash
cd backend
DB_FILE=./data/test.json PORT=4100 NODE_ENV=production PUBLIC_URL=https://cafe.example.test \
  ADMIN_PASSWORD='Test-admin-pass-1' STAFF_PIN='Test-staff-pass-1' node src/server.js &
API=http://localhost:4100/api node test/smoke.mjs
rm data/test.json*            # then stop the test server
```
Front-end: `cd frontend && npx tsc --noEmit` and `NEXT_DIST_DIR=.next-test npm run build` (a separate build folder, safe while `npm run dev` is running; delete `.next-test` afterwards).

## Folder structure

```
greenleaf-cafe/
├─ backend/                 Express API (JSON-file DB)
│  ├─ src/
│  │  ├─ server.js          entry point + routes
│  │  ├─ config/            env config, runtime settings
│  │  ├─ db/                db.js (storage), data.js (seed menu + tables)
│  │  ├─ modules/           auth, orders, admin (business logic)
│  │  └─ services/          notify (SMS), realtime (SSE), uploads
│  ├─ test/smoke.mjs        end-to-end API check
│  ├─ data/                 db.json + uploads (git-ignored)
│  ├─ .env (git-ignored), .gitignore, render.yaml
├─ frontend/                Next.js app
│  ├─ app/                  routes (customer pages, /dashboard, /staff)
│  ├─ components/
│  │  ├─ layout/            Header, Footer, order notifications
│  │  ├─ ui/                shared UI (index.tsx), motion, PasswordInput, FoodBits
│  │  ├─ cart/              cart drawer + item detail, checkout
│  │  ├─ menu/              menu browser, table picker
│  │  ├─ cafe3d/            3D café scene + panorama viewer
│  │  └─ dashboard/         staff/admin shell, panels, charts
│  ├─ lib/                  api client, session, types, helpers
│  ├─ public/               images and icons
│  └─ .env (git-ignored), .gitignore, render.yaml

```

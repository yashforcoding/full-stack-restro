# EMBER & SPICE

A production-quality website for **EMBER & SPICE**, a fictional wood-fired fine-dining
restaurant. The public site tells the story of the kitchen and lets guests request a
table; a separate, protected reservation desk lets the house team review and confirm
those requests.

- **Public site:** `/` — hero, brand story, signature menu with live category filters,
  gallery with lightbox, chef & experience, reservation form, footer.
- **Admin desk:** `/admin` (login at `/admin/login`) — overview, reservation queue,
  searchable/filterable reservation book, status updates, sign out.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 7, Tailwind CSS 3, Framer Motion 12, React Router 7, React Hook Form, Lucide icons |
| Backend | Node.js 20+, Express 4, TypeScript (ESM), Zod, Mongoose 8 / MongoDB, JWT + bcrypt, Helmet, express-rate-limit |
| Fonts | Self-hosted via Fontsource: Cormorant Garamond (display serif) and Jost (body sans) |
| Imagery | Locally served, optimised WebP assets in `client/public/images/` (no remote image URLs at runtime) |

The repository is an npm workspaces monorepo: `client/` (Vite app) and `server/` (API + static
hosting in production).

## Features

### Public site
- Dark, editorial luxury visual system (ink/charcoal surfaces, copper/gold accents, serif
  display type, film grain, generous spacing) with a mobile-first, responsive layout.
- Sticky navigation that changes on scroll, a full-screen animated mobile drawer, and
  smooth in-page section anchors.
- Hero with staggered headline entrance (`WHERE FIRE MEETS FLAVOUR`), parallax image, dual
  CTAs and a scroll cue.
- Brand story with scroll-parallax imagery.
- Signature menu: `All` / `Starters` / `Main Course` / `Desserts` filters, animated
  transitions between results, six dishes with image, name, description, INR price and
  category, plus a tasting-menu callout.
- Gallery: varied-size editorial grid with keyboard-accessible lightbox (open, next/previous,
  Escape to close, focus returns to the trigger).
- Chef & experience section, testimonials/atmosphere details and an FAQ-free, distraction-light
  flow into the reservation panel.
- Reservation form: name, phone, email, date, time (lunch/dinner seatings), guests and special
  requests. Inline validation via React Hook Form + server-side Zod validation, live slot
  availability, loading / success / error states, and an accessible focus handoff after
  submission. A hidden honeypot field (`website`) catches naive bots.
- All motion is wrapped in `MotionConfig reducedMotion="user"` and CSS honours
  `prefers-reduced-motion`.
- SEO: descriptive title/description, canonical link, Open Graph and Twitter cards with a
  locally composed `og-image.jpg`, `Restaurant` JSON-LD structured data, semantic landmarks,
  skip link, visible focus styles and descriptive `alt` text on every image.

### Admin reservation desk
- Server-side authentication only: `POST /api/admin/login` checks a bcrypt hash, then sets a
  short-lived JWT (2 hours) in an `httpOnly`, `SameSite=Strict` cookie (`es_admin_session`,
  `Secure` when served over HTTPS). No credentials, tokens or hashes live in the frontend
  source, and the admin bundle is code-split and loaded only on `/admin` routes.
- Every admin API route is protected by `requireAdmin`, which verifies the token signature,
  issuer/audience/expiry **and** reloads the admin record from the store.
- Overview tab: greeting, headline stats (total, pending, confirmed, declined, today's
  bookings, covers), 7-day stacked cover chart, today's service list and the pending queue
  with one-click Confirm / Decline.
- All reservations tab: debounced search (name, email, phone, reference), status and date
  filters, active filter chips with a single reset control, pagination (10 per page),
  a recency-sorted table on desktop and stacked cards on mobile.
- Detail dialog (opened from the guest name) with full request details, keyboard focus
  management and Escape to close.
- Status transitions `pending → confirmed / rejected` and reopening a decided request
  (`→ pending`), refreshing from the server after each change, with toast feedback, skeleton loaders,
  empty states and retryable error banners.
- Sign out clears the cookie server-side and returns to the login screen; visiting `/admin`
  after sign-out redirects to login.

## Security & data rules

- Passwords hashed with bcrypt (12 rounds). The JWT secret and admin password come from
  environment variables.
- Request bodies validated with Zod on every write route; body size capped at 32 kB.
- **Reservation rules** (India Standard Time, `Asia/Kolkata`):
  - Dates accepted from today up to **90 days** ahead.
  - 16 seating slots per day: lunch 12:00–14:30, dinner 18:00–22:30
    (opening hours are shown everywhere as Lunch 12:00–15:00, Dinner 18:00–23:00,
    last seating 22:30).
  - A booking today must be at least **90 minutes** from the slot start.
  - Parties of 1–12 guests; **6 active tables** (pending + confirmed) per slot; a seventh
    concurrent request is refused with HTTP 409 (`slot_unavailable`).
  - References are generated as `ES-XXXXXX`.
- **Rate limits** (`server/src/middleware/rateLimits.ts`):
  - `POST /api/admin/login` — 10 failed attempts per 15 min per IP (successful logins don't
    count).
  - `POST /api/reservations` — 30 requests per 15 min per IP.
  - All `/api` routes — 500 requests per 15 min per IP.
- **Public API responses are minimal:** creating a reservation returns only
  `{ reference, name, date, time, guests, status }`; email, phone and special requests are
  never echoed back to unauthenticated callers.
- Standard security headers via Helmet (with a strict Content-Security-Policy in production),
  CORS restricted to `CLIENT_ORIGIN`, `x-powered-by` disabled.
- **MongoDB Atlas is the intended production database.** In development, if `MONGODB_URI`
  is empty or unreachable and `ALLOW_MEMORY_DB=true`, the API falls back to a clearly
  labelled in-memory store so the app still runs. In production (`NODE_ENV=production`)
  the server **fails closed** without a real `MONGODB_URI` and a `JWT_SECRET` of at least
  32 characters.

## Local development

### Prerequisites
- Node.js **20.19+** (or 22 LTS) and npm 10+
- Optional: a MongoDB connection string (local MongoDB or a free MongoDB Atlas cluster) for
  persistent data. Without one, the dev-only in-memory store is used.

### 1. Install
```bash
npm install
```

### 2. Configure the server
```bash
cp server/.env.example server/.env
# edit server/.env and set at least ADMIN_EMAIL, ADMIN_PASSWORD, JWT_SECRET
```
The repository's local `server/.env` is already configured for development with the
in-memory store and these local-only credentials:

- **Email:** `admin@emberandspice.in`
- **Password:** `EmberFire#2026`

> These are development credentials committed only in your local, git-ignored `server/.env`.
> Replace them (and set a real `MONGODB_URI` and long random `JWT_SECRET`) before any
> deployment.

**Environment variables** (`server/.env`):

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `development` or `production`. Production requires `MONGODB_URI` and `JWT_SECRET` ≥ 32 chars and fails closed otherwise. |
| `PORT` | API port (default `4600`). |
| `MONGODB_URI` | MongoDB Atlas connection string, e.g. `mongodb+srv://user:pass@cluster.mongodb.net/ember-spice?retryWrites=true&w=majority`. Leave empty in development to use the in-memory store. |
| `JWT_SECRET` | Random secret for signing admin session tokens. Generate with `openssl rand -hex 48`. |
| `ADMIN_NAME` | Display name for the bootstrapped administrator. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Credentials used to provision the **first** admin if none exists. Password must be at least 8 characters. |
| `CLIENT_ORIGIN` | Allowed browser origin for CORS / cookies during local dev (`http://localhost:5173`). |
| `ALLOW_MEMORY_DB` | Development-only safety valve (default `true` in dev, ignored in production). Set to `false` to fail instead of falling back to memory when MongoDB is unavailable. |

> **dotenv quoting:** `#` starts a comment in unquoted values. If `ADMIN_PASSWORD` or
> `MONGODB_URI` contains `#`, wrap the value in double quotes, e.g.
> `ADMIN_PASSWORD="EmberFire#2026"`.

### 3. Run
```bash
npm run dev
```
- Public site: **http://localhost:5173**
- Admin login: **http://localhost:5173/admin/login** (or `/admin`)
- API: **http://localhost:4600/api/health**

`npm run dev` starts the API (`tsx watch`) and Vite dev server concurrently; Vite proxies
`/api` to port 4600.

### Using MongoDB Atlas (persistent data)
1. Create a free cluster and database user in MongoDB Atlas, and allow your IP under
   **Network Access**.
2. Copy the driver connection string into `MONGODB_URI` in `server/.env` (add a database
   name such as `/ember-spice` before the `?`).
3. Set `ALLOW_MEMORY_DB=false` if you want a hard failure when Atlas is unreachable.
4. Restart `npm run dev`. On startup the server creates indexes, provisions the admin from
   `ADMIN_EMAIL`/`ADMIN_PASSWORD` if that email does not exist yet, and logs the active
   store. You can also seed/update an admin explicitly:
   ```bash
   npm run seed:admin -- admin@example.com 'A-strong-password' "House Manager"
   ```
   (Requires `MONGODB_URI`; upserts the admin and hashes the password with bcrypt.)

### Development fallback behaviour
When `MONGODB_URI` is empty (or the cluster cannot be reached) and `ALLOW_MEMORY_DB=true`
in development, the API logs a warning and uses `MemoryStore`:

```
[database] MONGODB_URI is not configured. Using the development-only in-memory store; data will not persist after restart.
```

- Everything works end-to-end (reservations, admin login, stats, status updates), and the
  admin header shows a **Memory** badge instead of **MongoDB**.
- **All data — reservations and the admin account — is lost on every server restart.**
  The admin is recreated from `server/.env` and the reservation book starts empty.
- If Atlas becomes unreachable mid-run, the request fails; restart the server to fall back.

## Scripts (run from the repository root)

| Command | Description |
| --- | --- |
| `npm run dev` | Start API (watch mode) + Vite dev server together. |
| `npm run dev:server` / `npm run dev:client` | Start one side only. |
| `npm run build` | Type-check and build the client (`client/dist`) and compile the server (`server/dist`). |
| `npm start` | Run the compiled production server (`server/dist/index.js`). With `NODE_ENV=production` it serves the built client from `client/dist` and the API from the same origin. |
| `npm run typecheck` | TypeScript checks for both workspaces. |
| `npm run seed:admin -- <email> <password> [name]` | Create/update an administrator in MongoDB. |
| `npm run smoke` | API smoke test against a running server (`http://localhost:4600` by default). |

> The smoke test creates one reservation, exercises the capacity guard and admin status
> transitions, and leaves the test bookings declined so the book is as it found it. **Do
> not run it against production data.**

## REST API

All responses use `{ "success": true, "data": ... }` or
`{ "success": false, "message": "...", "code": "...", "errors"?: {...} }`.

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Service status and active store mode (`mongodb` / `memory`). |
| `GET` | `/api/reservations/availability?date=YYYY-MM-DD` | Public | Slot availability for the date (16 slots, `available`, `remaining`, reason when closed). |
| `GET` | `/api/reservations/slots` | Public | Supported seating slots / booking window metadata. |
| `POST` | `/api/reservations` | Public (rate-limited) | Create a reservation request (`pending`). Returns `{ reference, name, date, time, guests, status }`. |
| `POST` | `/api/admin/login` | Public (rate-limited) | Validate credentials, set `es_admin_session` cookie. |
| `POST` | `/api/admin/logout` | Public | Clear the session cookie. |
| `GET` | `/api/admin/me` | Admin cookie | Current administrator profile. |
| `GET` | `/api/admin/stats` | Admin cookie | Overview: totals, today's service, 7-day cover series. |
| `GET` | `/api/admin/reservations` | Admin cookie | Paginated list. Query: `page`, `limit`, `status` (`all`/`pending`/`confirmed`/`rejected`), `date`, `search`. |
| `PATCH` | `/api/admin/reservations/:id/status` | Admin cookie | Set status to `pending`, `confirmed` or `rejected`. |

Admin requests must include the session cookie (the browser does this automatically;
`curl` needs `-c cookies.txt` on login and `-b cookies.txt` afterwards).

Example:
```bash
curl -s http://localhost:4600/api/health

curl -s -X POST http://localhost:4600/api/admin/login \
  -H 'Content-Type: application/json' -c /tmp/es-cookies.txt \
  -d '{"email":"admin@emberandspice.in","password":"EmberFire#2026"}'

curl -s http://localhost:4600/api/admin/stats -b /tmp/es-cookies.txt
```

## Project structure

```
.
├── client/
│   ├── index.html                 # SEO metadata, Open Graph, JSON-LD
│   ├── public/images/             # Optimised local WebP photography + og-image.jpg
│   └── src/
│       ├── App.tsx                # Router, lazy admin bundle, MotionConfig
│       ├── components/layout/     # Navbar, Footer, Logo, layout shell
│       ├── components/sections/   # Hero, Story, SignatureMenu, Gallery, Chef, Reservation, …
│       ├── components/ui/         # Reveal, buttons and shared primitives
│       ├── context/AuthContext.tsx
│       ├── data/                  # Menu, gallery, constants (hours, slots, nav)
│       ├── lib/api.ts             # Typed fetch client + ApiError
│       └── pages/admin/           # AdminLoginPage, AdminDashboard
├── server/
│   ├── .env.example               # Environment template
│   └── src/
│       ├── app.ts                 # Express app: Helmet, CORS, routes, static hosting
│       ├── config/env.ts          # Env parsing & production guards
│       ├── middleware/            # auth (requireAdmin), rate limits
│       ├── models/                # Mongoose Admin + Reservation schemas
│       ├── routes/                # reservations.ts, admin.ts
│       ├── store/                 # DataStore interface, MongoStore, MemoryStore
│       ├── utils/                 # auth, time slots/IST dates, errors, references
│       └── validation/schemas.ts  # Zod request schemas
├── scripts/smoke.mjs              # API smoke test
└── README.md
```

## Production notes

1. Set `NODE_ENV=production`, `MONGODB_URI`, a strong `JWT_SECRET` (≥ 32 chars),
   `ADMIN_EMAIL`/`ADMIN_PASSWORD` (or seed an admin with `npm run seed:admin`),
   `CLIENT_ORIGIN=https://your-domain` and `PORT`.
2. Run `npm run build`, then `npm start`. Express serves `client/dist` (with a strict CSP,
   long-lived immutable caching for hashed assets and `no-cache` for `index.html`) and the
   API on the same origin. Terminate TLS at your reverse proxy so `req.secure` is true and
   the session cookie is set with `Secure`.
3. Persist only `server/.env` on the host / secret manager; never commit it.
4. Rotate the admin password after launch. The bootstrapped admin is only created when the
   email does not exist, so changing `ADMIN_PASSWORD` later does not update an existing
   account — use `npm run seed:admin` or add a password-reset flow.

## Verification performed

- `npm run typecheck` — client and server clean.
- `npm run build` — client bundle (public site + code-split admin chunks) and server compile.
- `npm run smoke` — API smoke suite (`scripts/smoke.mjs`, 65 passing checks): health, validation, availability,
  reservation creation, slot capacity guard (6 tables/slot, 7th rejected, reopening after
  decline), admin auth, stats, filtering/search/pagination, status transitions, logout.
- End-to-end browser checks in headless Chrome at desktop (1440×900), tablet (820×1180) and
  mobile (390×844): metadata/OG/JSON-LD, exact hero copy, all local images loaded with alt
  text, nav + mobile drawer, menu filters and prices, lightbox keyboard controls, reservation
  validation → availability → submit → success → reset focus, footer, admin login (invalid and
  valid), dashboard stats, reservation book filters/search/pagination, detail dialog focus
  handling, session persistence across reload, sign out and protected-route redirect, reduced
  motion, zero horizontal overflow and zero unexpected console/network errors.
- Visual review of desktop and mobile screenshots for every section, the lightbox and the
  admin login/overview/book/dialog.

## Image credits & licensing

All photography is stored locally under `client/public/images/` (resized/cropped to WebP for
the web; `og-image.jpg` is composed locally from `hero.webp`). Source photographs were
downloaded from free stock libraries (Pexels and Unsplash) and are used under their
respective licenses (Pexels License / Unsplash License — free for commercial use, no
attribution required, though appreciated).

Known source assets:

- `dish-burrata.webp` — Pexels photo **22711487** (burrata with heirloom tomatoes and basil).
- `dish-paneer.webp` — Pexels photo **33430556** by Anil Sharma (grilled paneer tikka skewers
  in a cast-iron skillet).
- `dish-veg.webp` — Pexels photo **33033818** (charcoal-grilled vegetables).

The remaining images (`hero.webp`, `story-main.webp`, `story-inset.webp`, `dish-risotto.webp`,
`dish-pizza.webp`, `dish-fondant.webp`, `gallery-*.webp`, `chef-portrait.webp`,
`reservation-panel.webp`, `admin-login.webp`) were sourced from Unsplash/Pexels during the
initial build, but their exact asset IDs were not recorded in the repository. Before a
public commercial launch, replace them with commissioned or fully cleared photography (or
recover and record the original source URLs) so the license trail is complete.

Fonts are self-hosted through Fontsource under the SIL Open Font License
(Cormorant Garamond, Jost).

## Notes & limitations

- The in-memory store is a development convenience; only MongoDB Atlas/local MongoDB gives
  durable reservations and admin accounts.
- The reservation flow records a request (`pending`); it does not send confirmation emails or
  SMS. Staff confirm or decline each request from the admin desk.
- No online payments, table-layout engine or customer accounts are included by design.

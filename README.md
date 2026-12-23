# EMBER & SPICE

A production-quality website for **EMBER & SPICE**, a fictional wood-fired fine-dining
restaurant. The public site tells the story of the kitchen and lets guests request a
table; a separate, protected reservation desk lets the house team review and confirm
those requests.

- **Public site:** `/` — hero, brand story, signature menu with live category filters,
  gallery with lightbox, chef & experience, reservation form, footer.
- **Customer accounts:** `/account` (sign in at `/account/login`, register at
  `/account/register`) — profile details, optional consented preferences, linked reservation
  history, status tracking and a secure claim request flow for past guest bookings.
- **Admin desk:** `/admin` (login at `/admin/login`) — overview, reservation queue,
  searchable/filterable reservation book, attendance controls, a full Guest CRM with real
  customer analytics, segmentation, private notes/tags, claim approvals and account erasure.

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

### Customer accounts
- Registration with name, email, phone and password; Zod validation, duplicate-email
  prevention (case-insensitive) and bcrypt hashing (12 rounds). Password hashes are never
  returned by any API.
- Login/logout/current-user/session APIs using a **separate** `httpOnly`, `SameSite=Strict`
  cookie (`es_customer_session`, 7 days, `Secure` over HTTPS) and a customer-scoped JWT
  audience. Admin and customer sessions are completely independent and cannot be swapped.
- My Account page: profile details, reservation counts (total / pending / confirmed /
  rejected), status filters, and each reservation's reference, date, time, guests, special
  requests and current status. Protected route redirects guests to sign in and back again.
- Sign In and Create Account pages plus Account navigation in the navbar (desktop and mobile
  drawer), all matching the luxury dark/copper design and mobile layout.
- Signed-in customers are prefilled on the reservation form; new reservations are linked to
  the authenticated customer's ID by the server. Guest reservations still work unchanged and
  old guest bookings are never auto-claimed by email or phone.
- Optional, consent-gated profile preferences in My Account: resized profile photo (validated
  URL or small `data:image/(png|jpeg|webp)` payload), birthday, anniversary, preferred
  seating, favourite cuisine, dietary preferences and allergies. Withdrawing consent clears
  all voluntary fields; the customer-facing API never returns admin notes or tags.
- Secure **guest reservation claim** flow: a signed-in customer submits a reservation
  reference and the phone number used on that booking. Only unlinked, non-declined
  reservations are eligible; the claim becomes `pending` and is linked only after an
  administrator approves it. Duplicate pending claims are prevented by a partial unique
  MongoDB index.

### Guest CRM (admin)
- Dedicated **Guest CRM** tab in the admin desk: total registered guests, new this month,
  repeat guests (2+ non-declined bookings), manually tagged VIPs, upcoming-reservation
  guests, recent registrations, upcoming celebrations and pending claim requests.
- Custom SVG/CSS/Framer Motion charts (no charting dependency): six-month registration
  trend, new-vs-returning split, reservation trends by status and segmentation bars. All
  values are computed from real customer and reservation records — no invented spend or
  visit history.
- Customer profile view: contact details, voluntary preferences, latest/upcoming
  reservation, total/pending/confirmed/declined/visited/no-show counts, preferred seating,
  dietary notes and allergies, previous special requests, internal admin notes and manual
  tags (`Regular`, `VIP`, `New Customer`, `Special Occasion`).
- Explicit attendance tracking (`unrecorded` / `visited` / `no_show`) on reservations.
  Confirmed bookings are never assumed to be visits; attendance is recorded separately by
  staff after service.
- Derived segments: **New** (registered within 30 days), **Regular** (3+ non-declined
  bookings or 2+ marked visits), **VIP** (manual tag), **Inactive** (account older than 90
  days with no booking in 180 days) and **Celebration** (birthday/anniversary in the next 30
  days).
- Searchable/filterable/sortable directory: name/email/phone search, tag filter,
  new/returning filter (zero vs 1+ non-declined bookings), registration date range, sort by
  recent / latest reservation / name, and pagination (10 per page).
- Reservation book integration: linked reservations show the customer summary and can jump
  straight to the CRM profile; guest reservations remain untouched until a claim is approved.
- Privacy controls: admin-only notes/tags, account **anonymize** (redact all personal fields,
  clear notes/tags, invalidate password, detach reservations, delete claims) and **delete**
  (remove account, detach reservations, delete claims) while retaining unlinked reservation
  records for service-history retention.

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
- Request bodies validated with Zod on every write route; body size capped at 1 MB to allow
  small resized profile photos on authenticated account updates. Profile photos accept only
  `http(s)` URLs or small `data:image/(png|jpeg|webp);base64` payloads (≤ 650,000 chars).
- Optional preference fields are stored only with explicit personalization consent;
  withdrawing consent clears those fields. Admin notes and tags are never exposed by any
  customer-facing endpoint.
- CRM endpoints are mounted under `/api/admin/crm` behind `requireAdmin` (admin cookie only);
  customer endpoints only ever read/write the signed-in customer's own records (IDOR
  prevented by using the session subject, never a supplied customer id). Account
  anonymization/deletion invalidates existing customer sessions.
- Guest claims require a matching booking reference + phone number at submission time, but
  linking still requires admin approval and only applies to unlinked non-declined
  reservations. New reservations are linked only from the verified customer cookie.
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
  - `POST /api/customer/login` — 10 failed attempts per 15 min per IP.
  - `POST /api/customer/register` — 10 account creation attempts per 15 min per IP.
  - `POST /api/customer/claims` — 10 claim attempts per 15 min per IP.
  - `POST /api/reservations` — 30 requests per 15 min per IP.
  - CRM writes (`PATCH` customers/tags/attendance/claims, `POST` erase) — 200 per 15 min per
    IP.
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

### Data model (CRM additions)

- **Customer** (`server/src/models/Customer.ts`): added optional `profilePhoto`,
  `dateOfBirth`, `anniversary`, `dietaryPreferences`, `foodAllergies`,
  `favouriteCuisine`, `preferredSeating`, `personalizationConsent`,
  `personalizationConsentAt`; internal `adminNotes` and `tags` (enum `Regular`, `VIP`,
  `New Customer`, `Special Occasion`); `anonymizedAt`. Indexes on `createdAt`, `tags` and
  `anonymizedAt`; `email` remains unique/lowercased and `passwordHash` is `select: false`.
- **Reservation** (`server/src/models/Reservation.ts`): `customerId` links a verified
  customer account; `attendance` (`unrecorded` default / `visited` / `no_show`) records
  actual attendance separately from status. Indexes support customer history and
  attendance queries.
- **ReservationClaim** (`server/src/models/ReservationClaim.ts`): `reservationId`,
  `reference`, `customerId`, `status` (`pending` / `approved` / `rejected`), reviewer fields
  and timestamps. Indexes on `reservationId`, `customerId`, `status`, plus a **partial unique
  index** on `reservationId` where `status: 'pending'` to prevent duplicate pending claims.
- **MemoryStore** and **MongoStore** both implement the extended `DataStore` contract
  (CRM directory/filters/metrics/segments/overview, claims, attendance, admin updates and
  erasure).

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
| `POST` | `/api/reservations` | Public (rate-limited) | Create a reservation request (`pending`). Links only from the verified customer cookie. Returns `{ reference, name, date, time, guests, status }`. |
| `POST` | `/api/customer/register` | Public (rate-limited) | Create a customer account and set `es_customer_session` cookie. Optional profile fields require `personalizationConsent: true`. |
| `POST` | `/api/customer/login` | Public (rate-limited) | Validate customer credentials, set `es_customer_session` cookie. |
| `POST` | `/api/customer/logout` | Public | Clear the customer session cookie. |
| `GET` | `/api/customer/session` | Public | Current customer or `null` (used to hydrate the navbar). |
| `GET` | `/api/customer/me` | Customer cookie | Current customer profile (no admin notes/tags). |
| `PATCH` | `/api/customer/me` | Customer cookie | Update own voluntary profile preferences/photo; `personalizationConsent: false` clears them. |
| `GET` | `/api/customer/reservations` | Customer cookie | All reservations linked to the signed-in customer. |
| `GET` | `/api/customer/claims` | Customer cookie | The signed-in customer's own reservation claim requests. |
| `POST` | `/api/customer/claims` | Customer cookie (rate-limited) | Request to claim an unlinked non-declined guest reservation by reference + booking phone. Creates a `pending` claim; does not link until admin approval. |
| `POST` | `/api/admin/login` | Public (rate-limited) | Validate credentials, set `es_admin_session` cookie. |
| `POST` | `/api/admin/logout` | Public | Clear the session cookie. |
| `GET` | `/api/admin/me` | Admin cookie | Current administrator profile. |
| `GET` | `/api/admin/stats` | Admin cookie | Overview: totals, today's service, 7-day cover series. |
| `GET` | `/api/admin/reservations` | Admin cookie | Paginated list with linked customer summary and attendance. Query: `page`, `limit`, `status` (`all`/`pending`/`confirmed`/`rejected`), `date`, `search`. |
| `PATCH` | `/api/admin/reservations/:id/status` | Admin cookie | Set status to `pending`, `confirmed` or `rejected`. |
| `PATCH` | `/api/admin/reservations/:id/attendance` | Admin cookie (rate-limited) | Set attendance to `unrecorded`, `visited` or `no_show`. |
| `GET` | `/api/admin/crm/overview` | Admin cookie | CRM totals, segments, six-month registration/reservation trends, new-vs-returning, recent customers, celebrations and pending claims. |
| `GET` | `/api/admin/crm/customers` | Admin cookie | Paginated customer directory. Query: `search`, `name`, `email`, `phone`, `tag`, `type` (`all`/`new`/`returning`), `registeredFrom`, `registeredTo`, `sort` (`recent`/`latest_reservation`/`name`), `page`, `limit`. |
| `GET` | `/api/admin/crm/customers/:id` | Admin cookie | Full CRM profile: details, preferences, notes, tags, metrics, segments, reservation history, claims. |
| `PATCH` | `/api/admin/crm/customers/:id` | Admin cookie (rate-limited) | Update preferences, profile photo, dates, private notes and tags. |
| `PATCH` | `/api/admin/crm/customers/:id/tags` | Admin cookie (rate-limited) | Replace manual tags (`Regular`, `VIP`, `New Customer`, `Special Occasion`). |
| `POST` | `/api/admin/crm/customers/:id/erase` | Admin cookie (rate-limited) | `{ mode: "anonymize" | "delete" }` — redact/delete the account, detach reservations and delete claims. |
| `GET` | `/api/admin/crm/claims` | Admin cookie | Pending guest-reservation claim requests with customer and reservation summaries. |
| `PATCH` | `/api/admin/crm/claims/:id` | Admin cookie (rate-limited) | `{ decision: "approve" | "reject" }` — approve links the reservation atomically if still eligible. |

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
│       ├── context/CustomerAuthContext.tsx
│       ├── data/                  # Menu, gallery, constants (hours, slots, nav)
│       ├── lib/api.ts             # Typed fetch client + ApiError
│       ├── components/admin/      # CrmPanel, CrmCharts, CustomerProfileDialog
│       ├── components/account/    # ProfilePreferencesCard, ClaimReservationsCard
│       ├── lib/crm.ts             # Segment/tag/attendance display helpers
│       ├── lib/image.ts           # Browser-side profile photo downscaling
│       ├── pages/account/         # SignInPage, RegisterPage, AccountPage
│       └── pages/admin/           # AdminLoginPage, AdminDashboard
├── server/
│   ├── .env.example               # Environment template
│   └── src/
│       ├── app.ts                 # Express app: Helmet, CORS, routes, static hosting
│       ├── config/env.ts          # Env parsing & production guards
│       ├── middleware/            # auth (requireAdmin, requireCustomer, attachCustomer), rate limits
│       ├── models/                # Mongoose Admin, Customer, Reservation + ReservationClaim schemas
│       ├── routes/                # reservations.ts, admin.ts, customer.ts, crm.ts
│       ├── store/                 # DataStore interface, MongoStore, MemoryStore
│       ├── utils/                 # auth, time, errors, references, phone, crm metrics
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
- `npm run smoke` — API smoke suite (`scripts/smoke.mjs`, 149 passing checks): health, validation, availability,
  reservation creation, slot capacity guard (6 tables/slot, 7th rejected, reopening after
  decline), admin auth, customer registration/login/logout, duplicate-email prevention,
  admin/customer session isolation, account reservation linking and cross-account isolation,
  consented profile preferences/photo/consent withdrawal, CRM admin-only access,
  segmentation/trends/metrics, search/filter/sort/pagination, admin notes/tags, attendance
  transitions, secure claim submission/approval/rejection/duplicate/link guards, consent
  withdrawal, anonymize/delete erasure and session invalidation, stats,
  filtering/search/pagination, status transitions, logout.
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
- No online payments or table-layout engine are included. Customer accounts cover
  registration, sign-in, profile details, optional consented preferences, viewing linked
  reservations and claiming eligible guest bookings; password reset and customer-initiated
  cancellation/modification are not included.
- CRM analytics are computed on read from the real customer/reservation collections (no
  cached warehouse). The smoke suite ran against the development in-memory store; the
  MongoDB store implements the same contract and was typechecked/built, but should be
  integration-tested against a staging MongoDB cluster before launch.
- Profile photos are stored inline as small resized data URLs (or valid image URLs), not in
  external object storage; customers cannot upload arbitrary large files.
- Erasing an account retains unlinked reservation records for service-history retention;
  anonymization keeps a non-discoverable placeholder row excluded from the active CRM
  directory.
- No new environment variables were added for CRM; existing `MONGODB_URI`, `JWT_SECRET`,
  `ADMIN_EMAIL`/`ADMIN_PASSWORD`, `CLIENT_ORIGIN` and `ALLOW_MEMORY_DB` settings cover it.

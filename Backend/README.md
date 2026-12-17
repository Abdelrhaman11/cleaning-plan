# Cleaning Plan Manager — Backend API

Node.js · **Fastify 5** · **TypeScript** · **Supabase** (PostgreSQL + Auth + Storage) · **Zod**

REST API for the QR-scan cleaning app (Expo) and the admin dashboard (React/Vite).

## Project structure

```
.env.example            all configuration (no secrets in code)
index.ts                entry point (boot, graceful shutdown)
DB/
  connection.ts         Supabase clients (service-role admin client + per-call anon client)
  migrate.ts            applies DB/migrations/*.sql   (npm run migrate)
  migrations/001_init.sql   tables, RLS, triggers, audit hash chain, SQL functions
  models/               TypeScript models: profile, room, schedule, scan, audit
  seed/seed.ts          demo data                      (npm run seed)
src/
  app.ts                builds the Fastify instance
  app.router.ts         CORS, helmet, rate limit, multipart + mounts every module router
  config/env.ts         Zod-validated environment
  middleware/           authentication.ts · authorization.ts · validation.ts
  modules/              auth · users · rooms · schedules · scans · reports · audit
                        (each: *.controller.ts, *.router.ts, *.service.ts, *.validation.ts)
  utils/                errorHandler (global errors) · errors · db · time · qr · storage · exporters · schemas
tests/                  node:test suites (run without Supabase)
```

### Express → Fastify: how the middleware chain maps

Express: `router.post('/register', validationMiddleware, controller)`

Fastify: the same order, as an ordered `preHandler` array:

```ts
app.post('/rooms', { preHandler: [authenticate, adminOnly, validate({ body: createRoomBody })] }, controller.createRoom);
//                                  1) who are you   2) allowed?   3) is the input valid (Zod)
```

* `authenticate` – verifies the Supabase JWT, loads the profile (role) → `req.auth`
* `adminOnly` / `requireRole(...)` – role check (403)
* `validate({ params, query, body })` – Zod; parsed values replace `req.params/query/body` (400)

`utils/errorHandler.ts` replaces `asyncHandler` + the global error middleware (Fastify forwards rejected
promises from async handlers to it, so no try/catch wrapper is needed). Every error is
`{ "statusCode": 400, "error": "Bad Request", "message": "body.email: Invalid email address" }`.

## Getting started

Requires Node.js ≥ 20.

```bash
npm install
cp .env.example .env          # fill SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY
```

### 1. Create the database schema

Either paste `DB/migrations/001_init.sql` into **Supabase → SQL Editor → Run**, or set `DATABASE_URL`
in `.env` and run `npm run migrate`. The script is idempotent.

### 2. Configure Supabase Auth (Dashboard → Authentication)

| Setting | Value |
|---|---|
| Providers → Email → **Confirm email** | ON (login is refused until the email is confirmed) |
| JWT expiry (access token lifetime) | short, e.g. `900` (15 min) — the app renews it with `POST /auth/refresh` |
| Refresh tokens | rotation is on by default; refresh tokens are single-use |
| Email OTP expiration | `3600` (codes die after 1 hour); OTP length 6 |
| SMTP | configure a **custom SMTP** server for production (the built-in sender is heavily rate-limited) |

**Email templates** (Authentication → Email Templates). Replace `https://api.example.com` with this API's public URL.

*Confirm signup* — the link lands on this API's activation endpoint (the 2nd "activation" endpoint of the old flow):

```html
<h2>Confirm your email</h2>
<p><a href="https://api.example.com/auth/confirm?token_hash={{ .TokenHash }}&type=email">Confirm my account</a></p>
```

*Reset password* — the user types the code in the app (email + code + new password → `POST /auth/reset-password`):

```html
<h2>Password reset</h2>
<p>Your reset code is <strong>{{ .Token }}</strong>. It expires in 1 hour.</p>
```

### 3. Run

```bash
npm run seed       # optional demo data: 1 admin, 3 staff, 8 rooms, schedules, history
npm run dev        # http://localhost:3000   (health check: GET /health)
# production
npm run build && npm start
```

On boot the API creates the **private** `scan-photos` Storage bucket if it does not exist.

Seed accounts (all confirmed): `admin@example.com / Admin#12345`, and
`sara.staff@example.com`, `omar.staff@example.com`, `laila.staff@example.com` / `Staff#12345`.

### Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | watch mode (tsx) |
| `npm run build` / `npm start` | compile to `dist/` and run |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | unit + HTTP-contract tests (no Supabase needed) |
| `npm run migrate` / `npm run seed` | schema / demo data |

## Endpoints

Auth header: `Authorization: Bearer <access_token>`. Admin-only endpoints answer `403` to staff.

| Method & path | Access | Notes |
|---|---|---|
| `POST /auth/register` | public | `{name,email,password}` → Supabase sends the confirmation email. `409` if the email exists. Role is always `staff`. |
| `GET /auth/confirm?token_hash=…&type=email` | public | target of the email link; confirms the account (HTML page for browsers, JSON otherwise) |
| `POST /auth/login` | public | → `{access_token, refresh_token, expires_in, expires_at, user}`; sets status `online` |
| `POST /auth/refresh` | public | `{refresh_token}` → new access + refresh token (rotation) |
| `POST /auth/forgot-password` | public | `{email}`; max `PASSWORD_RESET_MAX_PER_HOUR` per email/hour (`429`); same answer for unknown emails |
| `POST /auth/reset-password` | public | `{email, code, password}`; verifies the one-time code, changes the password and **revokes every session/refresh token** |
| `GET /auth/me` | any | profile incl. `role` |
| `POST /auth/logout` | any | revokes the current session, status `offline` |
| `GET /users?role=staff&search=` | admin | staff directory (assignment dropdown) |
| `GET /rooms/my` | any | rooms assigned to me **today** with `status: due│done│overdue` (no QR token) |
| `GET /rooms` | admin | all rooms incl. `qr_token`, `qr_payload`, embedded schedules; filters `floor,is_active,search` |
| `POST /rooms` | admin | `{name,floor}` → generates a unique QR token |
| `PATCH /rooms/:id` | admin | update fields / `is_active` / `regenerate_qr: true` |
| `GET /rooms/:id/qr?format=png│svg` | admin | printable QR image (payload `cpm:<token>`) |
| `POST /rooms/:id/schedules` | admin | `{assigned_to, frequency: daily│weekdays│weekly, days_of_week?, window_start, window_end}` |
| `GET /rooms/:id/schedules` | admin | schedules of a room |
| `PATCH /schedules/:id` | admin | update or deactivate (`is_active:false`) |
| `POST /scans` | any | `{scan_id (uuid), qr_token, scanned_at?, checklist?}` — **idempotent**; `201` new, `200` replay (`duplicate:true`) |
| `POST /scans/sync` | any | `{scans:[…≤100]}` → per-item `created│duplicate│error`; always `200` |
| `POST /scans/:id/photo` | owner/admin | multipart (any field name, JPEG/PNG/WebP ≤ `MAX_PHOTO_SIZE_MB`) → private bucket, returns a signed URL |
| `GET /scans/my?page&limit&from&to` | any | my history, paginated |
| `GET /scans?room_id&user_id&from&to&page&limit` | admin | all scans (room + staff embedded) |
| `GET /reports/overdue?from&to&room_id&user_id` | admin | missed cleanings per schedule/day (default: last 7 days) |
| `GET /reports/summary` | admin | dashboard KPIs: cleanings today, overdue/missed, staff on duty |
| `GET /reports/proof?from&to&room_id&format=pdf│csv` | admin | proof export (PDF/CSV) |
| `GET /audit/verify` | admin | re-verifies the audit hash chain → `{valid, checked, broken_at_id, reason, head_hash}` |
| `GET /audit?scan_id&actor_id&action&from&to` | admin | paginated audit log |

`from` / `to` accept `YYYY-MM-DD` (interpreted in `APP_TIMEZONE`, `to` is inclusive) or a full ISO date-time.

### Offline buffer contract (mobile)

1. Create the `scan_id` (UUID v4) **when the QR is scanned**, together with `scanned_at`, and keep both in the queue.
2. Send it with `POST /scans` or batch with `POST /scans/sync`. Retrying with the same `scan_id` is always safe.
3. A `duplicate` result is a success — drop it from the queue. Items with `status: "error"` and a 4xx code are permanent
   (unknown QR, too old, …); 5xx items should be retried.
4. Upload the photo afterwards with `POST /scans/:id/photo` (repeating the upload returns `200 already_uploaded`).

### How "due / done / overdue" is decided

A schedule produces an occurrence per applicable day (`daily`, `weekdays` Mon–Fri, or `weekly` on `days_of_week`, 0 = Sunday),
with the wall-clock window in `APP_TIMEZONE`. An occurrence is **done** if the room was scanned inside the window (by anyone),
**overdue** if the window has ended without such a scan, otherwise **due**. Scans outside a window are stored as proof
but do not complete it. A newly created schedule never reports occurrences that ended before it was created.

## Security & data design

* **Roles**: `profiles.role` (`admin`/`staff`) is set by a DB trigger from `app_metadata` (only the service role can write it,
  so a self-registering user can never become admin) and mirrored into the JWT as `app_metadata.role`.
  The API checks the role from the database on every request; RLS policies use the JWT claim.
* **RLS** is enabled on every table (`DB/migrations/001_init.sql`). The API itself uses the service-role key (server only),
  so authorization is enforced in the middleware chain; RLS protects direct client access (e.g. Realtime for the dashboard:
  only admins can read `scans`/`audit_log`, staff only their own rows, `qr_token` is never readable by staff).
* **Idempotency**: `scans.id` *is* the client `scan_id` (primary key). `create_scan()` does `INSERT … ON CONFLICT DO NOTHING`
  and writes the audit entry in the same transaction, so retries and parallel requests cannot create duplicates.
* **Audit hash chain**: `audit_log(prev_hash, hash)` with `hash = sha256(prev_hash | scan_id | actor_id | action | created_at)`.
  Writers are serialised with an advisory lock; UPDATE/DELETE/TRUNCATE are blocked by triggers and privileges are revoked
  (even from `service_role`). `GET /audit/verify` recomputes the whole chain in SQL. Scans are immutable too (a photo can be attached once).
  Note: a chain detects altered/removed *middle* entries; to also detect truncation of the newest entries, store `head_hash`
  somewhere external from time to time.
* **Photos**: private bucket, JPEG/PNG/WebP only (magic-byte check), size limited, returned only as time-limited signed URLs.
* **Passwords & email**: handled by Supabase Auth (no bcrypt/nodemailer in this codebase). Password reset codes are single use
  and expire per the Supabase OTP setting; after a reset all sessions are revoked.
* Rate limiting (per IP; stricter on auth routes), Helmet headers, CORS allow-list via `CORS_ORIGINS`, secrets only in `.env`.

## Known limitations

* PDF export uses built-in Latin-1 fonts: non-Latin characters (e.g. Arabic names) are printed as `?` in the PDF. The CSV export is UTF-8 (with BOM) and keeps them.
* Push notifications for overdue rooms (bonus item) are not part of this API yet; `GET /reports/overdue` and `/reports/summary` provide the data a scheduled job would need.
* An access token is validated against Supabase on each request (with an optional few-seconds in-memory cache, `AUTH_CACHE_TTL_SECONDS`).

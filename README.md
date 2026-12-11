<p align="center">
  <img src="assets/banner.svg" width="100%" alt="Homestay Booking — small-homestay bookings with zero overbooking" />
</p>

<p align="center">
  <a href="#overview">Overview</a> &nbsp;·&nbsp;
  <a href="#highlights">Highlights</a> &nbsp;·&nbsp;
  <a href="#architecture">Architecture</a> &nbsp;·&nbsp;
  <a href="#getting-started">Getting started</a> &nbsp;·&nbsp;
  <a href="#documentation">Docs</a> &nbsp;·&nbsp;
  <a href="#team">Team</a>
</p>

<br />

## Overview

Homestay Booking runs the whole life of a booking for a homestay with a handful of rooms: hold, deposit by bank transfer, check-in, check-out and cleanup. Guests search and book, front-desk staff run stays, and the owner approves transfers and reads revenue. It is a **React + Vite** web app on top of **Supabase** (PostgreSQL, Auth, Storage). The hard rule: **one room is never sold twice for the same night**. Live at **[homestay-se100.netlify.app](https://homestay-se100.netlify.app/)**.

| Course | Lecturer | Team | Timeline | Status |
| :-- | :-- | :-- | :-- | :-- |
| SE100 · Object-Oriented Software Development Methods (Phương pháp phát triển phần mềm hướng đối tượng) · UIT, VNU-HCM | Dr. Lê Văn Tuấn | 3 members | Sep – Dec 2026 | Completed |

## Highlights

<table>
  <tr>
    <td width="33%" valign="top">
      <b>No double booking</b><br />
      <sub>A PostgreSQL <code>EXCLUDE USING gist</code> constraint on room + date range, behind the <code>create_booking_hold</code> RPC. 20 parallel holds on one room → exactly 1 succeeds.</sub>
    </td>
    <td width="33%" valign="top">
      <b>15-minute holds</b><br />
      <sub>A booking holds the room for 15 minutes until a transfer receipt arrives; <code>pg_cron</code> runs <code>xu_ly_don_qua_han()</code> every minute to release expired holds.</sub>
    </td>
    <td width="33%" valign="top">
      <b>Cancellation &amp; refunds</b><br />
      <sub>Refund tiers of 100% / 50% / 30% / 0% counted from 14:00 on the check-in day, in <code>chinh-sach-dat-phong.ts</code> and <code>CancellationPage</code>.</sub>
    </td>
  </tr>
  <tr>
    <td valign="top">
      <b>Three portals</b><br />
      <sub>Guest booking and lookup by code + phone, a staff desk (<code>#staff-login</code>) and a manager portal (<code>#manager-login</code>) with role-checked Supabase Auth.</sub>
    </td>
    <td valign="top">
      <b>Room catalogue sync</b><br />
      <sub>The <code>dong-bo-phong</code> Edge Function copies rooms from an external room API every 15 minutes, rate-limited to 60 calls/minute, through <code>sync_rooms_snapshot</code>.</sub>
    </td>
    <td valign="top">
      <b>Revenue &amp; reviews</b><br />
      <sub>Revenue and occupancy per period with CSV export; invite-only guest reviews after check-out, optionally deployed as a separate review site.</sub>
    </td>
  </tr>
</table>

## Architecture

```mermaid
flowchart LR
    U["Guest · Staff · Manager"] --> WEB["Web app<br/>React + Vite on Netlify"]
    WEB -- "REST · RPC · Auth · Storage" --> SB
    subgraph SB["Supabase"]
        direction TB
        DB[("PostgreSQL<br/>RLS · triggers · RPC")]
        CRON["pg_cron"]
    end
    CRON --> EF["Edge Function<br/>dong-bo-phong"]
    EF --> EXT["External room API"]
    EF --> DB
```

A layered monolith with no server of its own ([ADR-0001](adr/0001-monolith-phan-tang-tren-supabase.md)). Business rules live as pure TypeScript in `src/domain/` and are shared by the use cases in `src/app/` and the browser UI in `src/ui/`. The UI talks to Supabase directly, so every rule with more than one writer (overlapping stays, refunds, manager-only actions, review tokens) is enforced again in the database by RLS, triggers and RPC functions. Scheduled work (expiring holds, syncing rooms) runs on `pg_cron` inside Supabase.

<details>
<summary><b>Tech stack</b></summary>
<br />

| Layer | Technology |
| :-- | :-- |
| Frontend | React 19 · Vite 8 · JavaScript (main site + optional review site) |
| Domain & use cases | TypeScript 5 · NestJS decorators (no HTTP server) |
| Data | Supabase PostgreSQL · RLS · triggers · RPC (PL/pgSQL) · 28 migrations |
| Auth & files | Supabase Auth (staff / manager roles) · Supabase Storage (ID photos, transfer receipts) |
| Background jobs | pg_cron · Supabase Edge Functions (Deno) |
| Tests | Node.js test runner · PGlite / PostgreSQL harnesses · cross-browser check with Playwright (run outside the repo) |
| Delivery | GitHub Actions CI · Netlify |

</details>

<details>
<summary><b>Project structure</b></summary>
<br />

```text
SE100/
├── src/
│   ├── domain/        business rules in pure TypeScript (booking, cancellation, staff, manager, reviews)
│   ├── app/           use cases and repository interfaces
│   ├── infra/         Supabase repositories, room sync, schema.sql, migrations/
│   └── ui/            React + Vite app (guest, staff, manager, cancellation, reviews)
├── supabase/functions/  Edge Functions: dong-bo-phong, api-phong-gia (mock room API)
├── tests/
│   ├── luat/          business-rule tests named after BR-xx / UC-xx
│   └── khac/          use case, repository, RPC and UI tests
├── docs/              requirements, use case specs, data design, booking policy
├── diagrams/          Mermaid: use case, class, sequence, state, C4
├── adr/               architecture decision records
├── bao-cao/           course reports (package 2 – 6, cross review)
└── .env.example       configuration template
```

</details>

## Getting started

You need **Node.js 24** (with npm) and access to a **Supabase test project**.

**1 · Clone and install**

```bash
git clone https://github.com/miyxotkem/SE100.git
cd SE100
npm ci
npm ci --prefix src/ui
cp .env.example .env
cp src/ui/.env.example src/ui/.env.local
```

**2 · Configure** — in `src/ui/.env.local` set `VITE_SUPABASE_URL` (the project root URL, `https://<id>.supabase.co`, without `/rest/v1/`) and `VITE_SUPABASE_ANON_KEY` (the public `anon` / `publishable` key). Never put the `service_role` key in the Vite config; it belongs only in `.env` for Node scripts such as `node src/infra/dongBoPhong.js`. Database setup order is in [`docs/du-lieu.md`](docs/du-lieu.md).

**3 · Run**

```bash
npm --prefix src/ui run dev
```

Open `http://127.0.0.1:5173/`. Guests start on the home page; staff go to `#staff-login` and managers to `#manager-login`, using Supabase Auth accounts with `app_metadata.role` set to `staff` or `manager`.

<details>
<summary><b>Production builds</b></summary>
<br />

```bash
npm --prefix src/ui run build                                    # main site
VITE_MAIN_SITE_URL=https://homestay-se100.netlify.app/ \
  npm --prefix src/ui run build:reviews                          # optional standalone review site
```

If the review site is deployed on its own, set `VITE_REVIEW_SITE_URL` so the staff desk links invitations to it.

</details>

### Tests

```bash
npm test
```

Builds the TypeScript, blocks the network and swaps Supabase for in-memory fixtures, so it runs offline with no keys. Business-rule tests in `tests/luat/` are the spec and are named after rule IDs (`BR04-chong-trung-lich.test.js`). `npm run test:tich-hop` runs RPC checks against the Supabase test project and needs `SE100_TEST_SUPABASE_URL` and `SE100_TEST_SUPABASE_KEY` in the environment. CI runs the build, the offline tests and both production builds on every push and pull request.

## Documentation

- **[Requirements](docs/yeu-cau.md)** — functional and non-functional requirements *(Vietnamese)*
- **[Booking policy](docs/chinh-sach-dat-phong.md)** — holds, deposits, refunds, no-show rules *(Vietnamese)*
- **[Data design](docs/du-lieu.md)** — tables, RLS, RPC functions, migration order *(Vietnamese)*
- **[Diagrams](diagrams)** — use case, class, sequence, state and C4 diagrams in Mermaid
- **[Architecture decisions](adr)** — ADR-0001 layered monolith on Supabase, plus change-request ADRs *(Vietnamese)*
- **[Final report](bao-cao/goi6-tong-ket.md)** — requirement-by-requirement results and evidence *(Vietnamese)*
- **[Recovery drill](docs/dien-tap-khoi-phuc.md)** — rebuilding the database from backup in under 10 minutes *(Vietnamese)*

## Team

<table>
  <tr>
    <td align="center" width="120"><a href="https://github.com/pntrvidet2"><img src="https://github.com/pntrvidet2.png" width="72" alt="" /><br /><sub><b>Nguyễn Trần Phương Vy</b></sub></a></td>
    <td align="center" width="120"><a href="https://github.com/babong113"><img src="https://github.com/babong113.png" width="72" alt="" /><br /><sub><b>Bùi Bá Bổng</b></sub></a></td>
    <td align="center" width="120"><a href="https://github.com/miyxotkem"><img src="https://github.com/miyxotkem.png" width="72" alt="" /><br /><sub><b>Hồ Thịnh Phát</b></sub></a></td>
  </tr>
</table>

<sub>Built for SE100 at the University of Information Technology, VNU-HCM. Academic project — no open-source license is granted; all rights reserved by the authors.</sub>

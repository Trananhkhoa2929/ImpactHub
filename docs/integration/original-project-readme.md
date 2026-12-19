# ImpactHub

**ImpactHub** is a community and fundraising web application developed by **Team T04** for the **Introduction to Software Engineering** course at the University of Science, VNU-HCM.

The project brings together community stories, administrator-reviewed fundraising campaigns, and simulated donations through a demo wallet. Its core scope includes account and role management, forum interactions, campaign management, moderation, and donation tracking.

## Full-stack demo-ui branch

The Next.js frontend in `demo-ui/` is connected to the Express backend in `server/`, with account registration, JWT sessions, role management, post and campaign approval, reporting, and simulated donations. See [Backend setup and acceptance tests](server/README.md) for the current full-stack instructions. The original Vite starter is retained in `client/`; the starter instructions below describe the earlier project baseline.

## Technology 

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite |
| Backend | Node.js, Express |
| Database | PostgreSQL, using the `pg` driver |
| Frontend checks | Oxlint |
| Planned styling and integrations (PA3) | Tailwind CSS, JWT/RBAC, bcrypt, Cloudinary |

Tailwind CSS and the integrations listed above will be added during implementation. They are not part of the current starter setup.

## System Layout

The architecture defined in PA3 separates the browser application, REST API, and relational database:

```text
React + Vite (localhost:5173)
              |
              | HTTP / REST API
              v
Node.js + Express (localhost:3000)
              |
              | pg driver
              v
         PostgreSQL
      database: impacthub
```

The frontend currently runs independently and does not call the API. During implementation, the backend will follow the PA3 modular monolith design, with middleware, controllers, services, and shared repositories.

Each developer can use a local PostgreSQL database. Schema changes will be shared as versioned SQL migrations in Git; live database contents remain local.

## Repository Map

```text
ImpactHub/
├── client/                 # Default React + Vite frontend
│   ├── public/             # Static starter assets
│   ├── src/                # App.jsx, styles, and React entry point
│   ├── package.json
│   └── vite.config.js
├── server/                 # Express API starter
│   ├── scripts/            # Database connection check
│   ├── src/
│   │   ├── config/         # Environment settings and PostgreSQL pool
│   │   ├── app.js          # Express app and health endpoint
│   │   └── server.js       # HTTP server entry point
│   ├── .env.example
│   └── package.json
├── database/
│   └── migrations/         # Reserved for SQL migrations; currently empty
├── docs/                   # Weekly reports and AI usage logs
├── pa/                     # Project deliverables: PA0–PA3
└── README.md
```

The client and server have separate dependencies and lockfiles. Run their npm commands inside the corresponding directory.

## Local Installation

### 1. Prepare your tools

- Git
- Node.js **24.x** and npm **11.x**
- PostgreSQL, when you need to check database connectivity
- A PostgreSQL client such as psql or pgAdmin, if needed

You can run the starter frontend and API without creating a database first.

### 2. Download the source and install dependencies

```sh
git clone https://github.com/Trananhkhoa2929/ImpactHub.git
cd ImpactHub
```

If the setup is on a feature branch, check out that branch before installing. The setup files must be pushed to GitHub before another machine can clone them.

Install the frontend dependencies:

```sh
cd client
npm ci
```

Then install the backend dependencies:

```sh
cd ../server
npm ci
```

### 3. Configure the backend environment

From `server/`, copy `.env.example` to `.env`.

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

**macOS / Linux / Git Bash:**

```sh
cp .env.example .env
```

Update the local settings as needed:

```dotenv
NODE_ENV=development
PORT=3000
CLIENT_ORIGIN=http://localhost:5173
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/impacthub
```

Use your own PostgreSQL credentials and URL-encode special characters in the password. Copy the file only during initial setup to avoid overwriting existing settings. `.env` is ignored by Git; never commit actual credentials.

The default frontend does not require an environment file. Restart the backend after changing its environment settings.

### 4. Prepare PostgreSQL (optional at this stage)

Using psql or pgAdmin with an account allowed to create databases, run:

```sql
CREATE DATABASE impacthub;
```

After updating `DATABASE_URL`, check the connection from `server/`:

```sh
npm run db:check
```

Expected output:

```text
PostgreSQL connection OK. No schema or data was changed.
```

This command only executes `SELECT 1`. No tables, migrations, or seed data are available yet.

### 5. Run the starter applications

Open two terminals at the repository root.

**Terminal 1 — frontend:**

```sh
cd client
npm run dev
```

**Terminal 2 — backend:**

```sh
cd server
npm run dev
```

| Service | Local address |
| --- | --- |
| React frontend | <http://localhost:5173> |
| API health check | <http://localhost:3000/api/health> |

Vite prints the actual frontend address in the terminal and may choose another port if 5173 is occupied. The health endpoint returns `{"status":"ok"}` and confirms only that the API is running; it does not check PostgreSQL or external services. The backend root `/` has no page.

Stop either process with `Ctrl+C`. If PowerShell blocks `npm.ps1`, use `npm.cmd` instead of `npm`.

## Useful Commands

| Directory | Command | Purpose |
| --- | --- | --- |
| `client/` | `npm run dev` | Start the Vite development server |
| `client/` | `npm run lint` | Check frontend code with Oxlint |
| `client/` | `npm run build` | Build the frontend into `client/dist/` |
| `client/` | `npm run preview` | Preview the frontend build locally |
| `server/` | `npm run dev` | Start the API with automatic reload |
| `server/` | `npm start` | Start the API without automatic reload |
| `server/` | `npm run db:check` | Check PostgreSQL connectivity |
| `server/` | `npm run db:migrate` | Apply new SQL migrations from `database/migrations/` |
| `server/` | `npm run db:seed` | Insert local demo accounts and sample campaigns (development only) |
| `server/` | `npm test` | Run the API tests (integration tests need `TEST_DATABASE_URL`) |
| `demo-ui/` | `npm run dev` | Start the Next.js Web App on <http://localhost:3001> |

## Campaign Management (UC-10 to UC-13)

The Campaign module (create, save as draft, submit, edit, close) and the Campaign Review module (pending queue, approve or reject with a reason) follow PA3 §4.2–§5.3. The Web App is `demo-ui/`, which calls the API.

1. In `server/.env`, set `DATABASE_URL`, and add `http://localhost:3001` to `CLIENT_ORIGIN` (comma-separated).
2. From `server/`: `npm run db:migrate`, then `npm run db:seed`, then `npm run dev`.
3. From `demo-ui/`: `npm ci`, then `npm run dev`, and open <http://localhost:3001/campaigns>.

Seeded accounts (password `Demo@2026`, or `SEED_PASSWORD`): `organizer@impacthub.test` (Donor, Organizer), `donor@impacthub.test` (Donor only) and `admin@impacthub.test` (Administrator). Each role sees only its own screens: guests are asked to log in, and a page for another role shows an access notice instead of its content; the API checks the same roles. Without `CLOUDINARY_URL`, covers are stored in `server/uploads/` for local development only. Login uses the API; registration, forum, donation and the other screens of `demo-ui/` still use browser data until their modules are built.

## Working Together

1. Pull the latest changes from `main`.
2. Create a feature branch for the assigned task.
3. Install updated dependencies with `npm ci` in the affected application.
4. Apply new database migrations locally when they become available.
5. Implement and check your changes against the project requirements and design.
6. Commit the relevant source files, SQL scripts, and documentation using Conventional Commits.
7. Open a pull request and obtain another team member's review before merging.

Git shares source code and SQL scripts, not installed dependencies, private environment settings, or live database data. Each member maintains their own local environment.

## References

- [Project idea and team contract](pa/PA0/T04-PA0.pdf)
- [Project proposal and plan](pa/PA1/T04-PA1.pdf)
- [Software requirements specification](pa/PA2/PA2.pdf)
- [Software design](pa/PA3/PA3.pdf)
- [Database migrations](database/migrations/)
- [Weekly status reports](docs/management/weekly/)
- [AI usage logs](docs/ai-usage/)

## Next.js UI demo (branch `demo-ui`)

The newer frontend-only ImpactHub redesign is available in [`demo-ui/`](demo-ui/). It uses Next.js App Router, React 19, Tailwind CSS v4 and local demo state. It does **not** require a running backend or database, and does not replace the original `client/` Vite starter in this branch.

```powershell
cd demo-ui
npm ci
npm run dev
```

Open `http://localhost:3000`. For a production build, run `npm run build`, then `npm run start`.

## Donation Module: wallet + local pay-sandbox

Backend code is grouped in `server/src/modules/donation/`. `index.js` wires the repositories,
services, controllers and routers, reusing the application's authentication and transaction manager.
Frontend code is grouped in `client/src/features/donation/`.

New backend integration files:
- `sandbox.config.js`: local ports, callbacks and public demo credentials.
- `vnpay.adapter.js`: creates signed local checkout URLs and verifies IPN signatures.
- `sandbox.repository.js`: PostgreSQL checkout attempts.
- `sandbox.service.js`: checkout creation and atomic IPN settlement.
- `sandbox.controller.js`: HTTP handlers for settings, session status and IPN.
- `server/scripts/start-pay-sandbox.js`: starts `pay-sandbox@0.1.2` with the module IPN URL.

New frontend files:
- `DonationPage.jsx`: login, campaigns, wallet, history and payment result.
- `DonationDialog.jsx`: amount/message/anonymity, review, confirmation and safe retries.
- `api.js`: HTTP calls, session/confirmation storage and money formatting.
- `DonationPage.css`: responsive styling; campaign photos are reused in `client/public/photos/`.

After configuring `DATABASE_URL`, run `npm.cmd run db:migrate` in `server/`. Seed sample data
with `npm.cmd run db:seed` only when needed. Start these in separate terminals:

1. In `server/`: `$env:PORT = "3002"`, then `npm.cmd run dev`.
2. In `server/`: `npm.cmd run sandbox:payments`.
3. In `client/`: `npm.cmd run dev`.

App: http://127.0.0.1:5173 . Simulator dashboard: http://127.0.0.1:4242/dashboard/ .
Seeded donor: `donor@impacthub.test` (default password `Demo@2026`).
Select a campaign, choose wallet or simulated VNPay, enter at least 10,000 VND and confirm.
The simulator payment page lets you choose success, cancellation, insufficient funds or expiry.
No merchant registration, real bank details, or public tunnel is involved. The simulator is
https://github.com/nhan7tuoi/pay-sandbox, installed as a pinned dev dependency.

Wallet donation: controller -> service -> one PostgreSQL transaction (insert donation, debit
wallet, increment campaign total). Simulated payment: create a separate pending session -> open
pay-sandbox -> signed IPN -> verify merchant/amount/signature -> insert successful donation and
increment campaign total, without a wallet debit. Only backend-confirmed state is shown after
browser return; a forged return URL cannot settle a payment.

The module's IPN route is `GET /api/donations/sandbox/ipn`. Session status is owner-only at
`GET /api/donations/sandbox/:id`; create checkout at `POST /api/campaigns/:id/sandbox-payments`.
The default local URLs and public test keys are in `sandbox.config.js` and `server/.env.example`.
Use the same frontend origin before/after checkout to keep the browser session. Simulator orders
and logs are in memory; ImpactHub donations stay in PostgreSQL when the simulator restarts.

A confirmation UUID and unchanged payload are retained across a timeout/reload. A successful
wallet retry returns HTTP 200 without a second debit; a new success returns 201. Failed attempts
create no successful donation. Do not reset the database to retry. Existing migrations/data are retained.

Checks: `npm.cmd run test:donation` in `server/` runs validation, concurrency, rollback, privacy,
signature and actual pay-sandbox integration tests in a unique disposable PostgreSQL schema.
`npm.cmd test` runs the regular backend suite. In `client/`, run `npm.cmd run lint` and
`npm.cmd run build`.

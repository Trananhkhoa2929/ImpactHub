# ImpactHub backend

The Next.js application in `demo-ui/` uses this Express API. Browser requests are proxied through Next.js `/api/*`. No account, permission, campaign approval or post approval is trusted from browser storage.

## Start locally (Windows)

Requires Node.js 24 and npm. Run `npm ci` in both `server` and `demo-ui`.

The default local database is persistent PGlite (PostgreSQL compiled to WebAssembly). No standalone PostgreSQL installation is required. Data and the development JWT secret live under the ignored `server/.data/` directory. Only one local process should open this database at a time.

Create the first admin **before** starting the API (choose a test password):

```powershell
cd D:\Impact_Hub\server
$env:ADMIN_EMAIL = 'admin@impacthub.test'
$env:ADMIN_NAME = 'ImpactHub Admin'
$env:ADMIN_PASSWORD = Read-Host 'Choose a test admin password (8+ characters and a number)'
npm.cmd run admin:create
Remove-Item Env:ADMIN_PASSWORD
npm.cmd run dev
```

In a separate terminal:

```powershell
cd D:\Impact_Hub\demo-ui
npm.cmd run dev -- --port 3014
```

Open http://localhost:3014. Register ordinary users on /register. Log in as the administrator and assign the Organizer role through /admin/users before creating campaigns. An Admin cannot approve their own content. The database starts empty, not with fabricated fundraising records.

Health endpoint: http://127.0.0.1:4000/api/health.

## Database

Migrations are versioned under `database/migrations/`. They run transactionally when the API starts. The application uses the same SQL queries with PGlite locally and with the pg driver when DATABASE_URL is configured. Production requires a separate PostgreSQL database, a JWT_SECRET of at least 32 characters, HTTPS, and an explicit CLIENT_ORIGIN. Do not commit credentials or database files. The standalone PostgreSQL deployment path was implemented but not exercised on the current machine.

## API contract

All write requests require application/json. Authentication uses a signed HttpOnly, SameSite=Lax cookie (Secure in production) and a revocable database session. The backend resolves role and identity on each request.

| Method and path | Permission / behavior |
|---|---|
| POST /api/auth/register | Public; validates registration; creates Donor |
| POST /api/auth/login | Public; checks bcrypt password |
| GET /api/auth/me | Account or null |
| PATCH /api/auth/me | Signed-in user; own profile |
| POST /api/auth/logout | Revokes session |
| GET /api/bootstrap | Public data plus authorized private data |
| GET /api/users | Admin |
| PATCH /api/users/:id/role | Admin; no self-role change |
| GET /api/posts, GET /api/posts/:id | Approved public; owner/admin can access private submissions |
| POST /api/posts | Signed-in; status Pending |
| PATCH /api/posts/:id | Owner; returns content to Pending |
| DELETE /api/posts/:id | Owner; soft deletion |
| POST /api/posts/:id/review | Admin; Approved or Rejected; rejection reason required |
| POST /api/posts/:id/reaction | Signed-in; public content only |
| POST /api/posts/:id/comments | Signed-in; public content only |
| POST /api/posts/:id/report | Signed-in; one report per account per post |
| POST /api/posts/:id/moderate | Admin; dismiss, hide, remove |
| GET /api/campaigns, GET /api/campaigns/:id | Approved public; owner/admin can access private submissions |
| POST /api/campaigns | Organizer/Admin; Draft or Pending |
| PATCH /api/campaigns/:id | Owner; Draft/Rejected only |
| POST /api/campaigns/:id/review | Admin; Pending only; rejection reason required |
| POST /api/campaigns/:id/close | Owner; disables public fundraising |
| POST /api/campaigns/:id/donations | Signed-in; simulated wallet, idempotent request ID |

Review transitions are database transactions and recorded in audit_events. Public users cannot read pending/rejected content by guessing an ID. Uploaded images are bounded PNG/JPEG/WebP data URLs stored in the database; this is suitable for the small local project, not a replacement for object storage at scale. All payments remain simulated.

## Acceptance

```powershell
cd D:\Impact_Hub\server
npm.cmd test
cd ..\demo-ui
npm.cmd run build
npm.cmd run lint
node backend-ui-test.mjs
```

The browser test uses an isolated in-memory PGlite database, a generated test administrator, three browser contexts, port 4000 for the API and port 3014 for Next.js. Stop local services using those ports before running it. Use CHROME_PATH to select another Chromium executable if required.

Verified locally: 59/59 Node test results (including persistent database reopen), 21/21 browser workflow checks, production Next.js build. Browser checks include role assignment, post and campaign rejection/resubmission/approval, separate guest visibility, session reload, responsive overflow and page errors.

Not included in this scope: email verification/reset delivery, external identity verification, actual payment gateway, cloud file storage, production deployment/load testing. The tests cover the stated scenarios, not every possible input or security attack.

# ImpactHub database

The integrated application uses a single UUID-based schema. PostgreSQL is the deployed database; embedded PGlite is supported for local development. The SQL files in `migrations/` are the schema source of truth. This guide reflects the integrated implementation, including extensions beyond the PA3 core schema.

## 1. Create and configure the database

Requirements: Node.js 24 and npm. For native PostgreSQL, install PostgreSQL 13+ and ensure the server is running. Use a dedicated development database and role, not a production or shared test database.

From the repository root:

```sh
cd server
npm ci
cp .env.example .env
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp` if preferred.

### Option A — embedded PGlite (quick local setup)

Leave `DATABASE_URL=` empty in `server/.env`. No external database is required. Storage defaults to `server/.data/postgres`; optionally set `IMPACTHUB_DATA_DIR`. Stop the API before running migrations or seed against the same embedded directory. Never open it from two processes simultaneously. The explicit in-memory check below never opens or creates the persistent data directory.

### Option B — native PostgreSQL

Open the PostgreSQL shell as an administrator (for example `psql -U postgres`), then run the following SQL. Choose your own local password; the example is a placeholder.

```sql
CREATE ROLE impacthub_dev LOGIN PASSWORD 'replace-with-local-password';
CREATE DATABASE impacthub_dev OWNER impacthub_dev;
```

Exit the SQL shell. Edit `server/.env`:

```dotenv
NODE_ENV=development
DATABASE_URL=postgresql://impacthub_dev:replace-with-local-password@localhost:5432/impacthub_dev
PORT=3002
CLIENT_ORIGIN=http://localhost:3001,http://localhost:5173
PUBLIC_API_URL=http://localhost:3002
SEED_PASSWORD=Demo@2026
```

URL-encode reserved characters in the database password. For hosted PostgreSQL, use the provider connection string and required TLS options (such as `sslmode=require`). Keep `DATABASE_URL`, `JWT_SECRET`, Cloudinary credentials and other secrets out of Git. Production requires a real database URL and a strong JWT secret; the development seed is blocked under `NODE_ENV=production`. Do not use the sample passwords for production. Even with `NODE_ENV=development`, the seed refuses non-loopback PostgreSQL hosts (including URLs with host overrides) unless `ALLOW_REMOTE_DEMO_SEED=true` **and** a non-default `SEED_PASSWORD` are supplied. Only opt in for an isolated, dedicated non-production database. Never enable the seed on a production database, including one reached over a local tunnel.

## 2. Migrate, seed and check

Run from `server/`. First select the correct database check:

```sh
# Native PostgreSQL — requires DATABASE_URL; exits nonzero if missing or invalid.
npm run db:check

# OR intentionally use local PGlite — leave DATABASE_URL empty.
npm run db:check -- --pglite
```

The PGlite command tests a fresh in-memory instance only. It does not open, create or verify the app's persistent data directory and can run while the local API is active. The default command never silently falls back to PGlite. For the remaining commands, stop the API first if using PGlite:

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

| Command | Function |
| --- | --- |
| `db:check` | Checks explicitly configured PostgreSQL with SELECT 1. Fails if DATABASE_URL is missing or invalid. |
| `db:check -- --pglite` | Explicit in-memory PGlite smoke check; never accesses the persistent directory. |
| `db:migrate` | Applies unapplied SQL migrations in filename order, in a transaction. |
| `db:seed` | Applies pending migrations and inserts development demo data. |
| `dev` | Starts the Express backend, which also runs pending migrations at startup. |

The `schema_migrations` table records applied filenames. Repeating migration does not apply the same file twice. Native PostgreSQL uses an advisory transaction lock against simultaneous migration runners. Add new changes in a new numbered migration; do not rename or edit applied files. The two existing 0002 filenames are distinct and both must be kept.

## 3. Schema reference

| Table | Primary key | Purpose and important relationships |
| --- | --- | --- |
| user_account | id | User identity, unique case-insensitive email, password hash, name and profile. |
| role | id | Four fixed roles: DONOR, ORGANIZER, VOLUNTEER, ADMIN. |
| user_role | user_id, role_id | Many-to-many relationship between accounts and roles. |
| campaign | id | Organizer FK, campaign content, goal, deadline, total raised and lifecycle status. |
| campaign_review | id | Campaign and reviewer FKs; approval or rejection decision. |
| post | id | Author FK; optional FK to one campaign of the author; forum content, visibility status; the review columns of 0005 are no longer used. |
| post_image | post_id | Optional one-to-one image attached to a post. |
| comment | id | Post and author FKs; comment text. |
| reaction | post_id, user_id | One reaction per user/post pair. |
| post_report | id | Post and reporter FKs; unique report per user/post pair, resolution metadata. |
| wallet | user_id | One per account; nonnegative VND balance, initialized by insertion trigger. |
| donation | id | Successful simulated donations; donor and campaign FKs. Client confirmation UUID is the key. |
| sandbox_payment_session | id | Optional sandbox payment attempts, separate from successful donations. |
| sessions | id | Revocable login sessions linked to accounts. |
| audit_events | id | Actor, action, entity type/id, details and timestamp. |
| donation_pending_legacy | id | Unpaid prototype intents kept for reference; not counted as successful donations. |
| schema_migrations | name | Applied SQL migration filenames. |

```mermaid
erDiagram
    user_account ||--o{ user_role : has
    role ||--o{ user_role : assigned
    user_account ||--|| wallet : owns
    user_account ||--o{ campaign : organizes
    campaign ||--o{ campaign_review : receives
    user_account ||--o{ campaign_review : reviews
    user_account ||--o{ post : authors
    post ||--o| post_image : includes
    campaign |o--o{ post : "linked in"
    post ||--o{ comment : receives
    user_account ||--o{ comment : writes
    post ||--o{ reaction : receives
    user_account ||--o{ reaction : makes
    post ||--o{ post_report : flagged
    user_account ||--o{ post_report : reports
    campaign ||--o{ donation : receives
    user_account ||--o{ donation : makes
    campaign ||--o{ sandbox_payment_session : targets
    user_account ||--o{ sessions : authenticates
```

The diagram focuses on user-facing relationships; the table above also lists support and legacy tables. Campaign states: DRAFT, PENDING_APPROVAL, ACTIVE, REJECTED, CLOSED. Post states: PUBLISHED, HIDDEN, REMOVED, DELETED. Donation amounts are whole VND, at least 10,000; wallet balances cannot become negative. Campaign constraints require complete details outside DRAFT; rejected campaigns require a reason, and CLOSED must have a closing timestamp. Application services enforce ownership, role access, lifecycle transitions and donation transactions.

| Migration | Contents |
| --- | --- |
| 0001_account_and_campaign.sql | Accounts, roles, campaigns and approval reviews |
| 0002_donation.sql | Original prototype payment intents |
| 0002_forum.sql | Forum, comments, reactions and reporting |
| 0003_demo_wallet.sql | Wallet trigger, legacy intent preservation, successful donation table |
| 0004_vnpay_sandbox.sql | Optional simulated gateway sessions |
| 0005_unified_account_approval.sql | Sessions, audit, campaign category, forum approval metadata |
| 0008_forum_publish_at_once.sql | Posts are public at once (PA2 UC-07); removes the PENDING and REJECTED post states |
| 0009_post_campaign_link.sql | Optional link from a post to one campaign of its author |

Indexes support lower-case email uniqueness, campaign status queues and expiry, organizer lookup, public posts, author/page queries, open report lookup and donation history. The integrated database contains additional tables and fields beyond PA3; the SQL migrations describe actual implementation rather than an assertion of exact PA3 equivalence.

## 4. Demo data

The local seed creates these accounts (password is `SEED_PASSWORD`, default `Demo@2026`, for newly created demo users only):

| Account | Roles |
| --- | --- |
| admin@impacthub.test | DONOR, ORGANIZER, ADMIN |
| organizer@impacthub.test | DONOR, ORGANIZER |
| donor@impacthub.test | DONOR |
| greenhope@impacthub.test | DONOR, ORGANIZER |
| readingbridge@impacthub.test | DONOR, ORGANIZER |
| centralrelief@impacthub.test | DONOR, ORGANIZER |
| pawsrescue@impacthub.test | DONOR, ORGANIZER |

On a fresh database: eight campaigns (five ACTIVE and one each DRAFT, PENDING_APPROVAL and REJECTED), a published forum post, reviews and demo-wallet balances. Each new account starts with 2,500,000 VND. Two sample successful donations fund the school supplies campaign (500,000 VND, administrator) and clean water campaign (100,000 VND, anonymous donor). The seed debits wallets and updates campaign totals in the same transaction. Expected balances for the administrator and donor are 2,000,000 and 2,400,000 VND respectively; other fresh accounts retain their initial credit.

Re-running the seed does not refill wallets, overwrite password hashes, duplicate existing campaign data or replay sample donations. Existing seeded user names and required role memberships are reconciled. Campaign/post examples are inserted only if their respective tables are empty; sample donations apply only to newly seeded campaigns and are skipped if funds are insufficient. This is demo data, not the PA4 exhaustive test fixture suite.

## 5. Verify with PostgreSQL

For native PostgreSQL, connect with `psql -U impacthub_dev -d impacthub_dev -h localhost` and run these read-only queries:

```sql
SELECT name FROM schema_migrations ORDER BY name;
SELECT name FROM role ORDER BY id;
SELECT status, count(*) FROM campaign GROUP BY status ORDER BY status;
SELECT u.email, w.balance FROM wallet w JOIN user_account u ON u.id=w.user_id ORDER BY u.email;
SELECT c.title, c.amount_raised, COALESCE(SUM(d.amount),0) AS donation_sum
FROM campaign c LEFT JOIN donation d ON d.campaign_id=c.id
GROUP BY c.id HAVING c.amount_raised <> COALESCE(SUM(d.amount),0);
```

Expect one migration record per SQL file in `database/migrations/`, four roles, and zero rows from the final reconciliation query. For isolated PGlite, use the explicit in-memory check, migrate and seed commands above and check the application through the demo accounts; the smoke check is not a persistent database integrity check.

Never reset a shared or production database for testing. For a fresh demo use a new database name or a new PGlite data directory. Back up existing data before migration. Changes to funding data should always be carried out by the transaction-aware donation service, not manual edits to individual totals.

## 6. AI usage disclosure (PA5)

ChatGPT assisted in documenting the integrated schema, clarifying environment setup, adapting the database connection check and extending demo seed data. Review this change and include it in the team's PA5 AI Usage Log with verification evidence and limitations.

## Demo wallet top-up extension

Migration `0007_wallet_top_up.sql` adds `purpose` to `sandbox_payment_session`. Existing sessions default to `DONATION` and still require a campaign. `WALLET_TOP_UP` sessions have no campaign, message or anonymous donor flag. Successful top-ups update `wallet.balance` and the session settlement atomically; they never insert a donation or change campaign totals. Failed/pending attempts remain available as the donor's top-up history. Existing initial wallet credit and account roles are preserved.

# ImpactHub

**ImpactHub** is a community and fundraising web application developed by **Team T04** for the Introduction to Software Engineering course, University of Science, VNU-HCM. Organizers publish campaigns, administrators review them, donors support them from a demo wallet, and members share stories in a forum.

All payments are simulated. No real money is transferred.

## Repository layout

| Path | Content |
| --- | --- |
| `demo-ui/` | Web application: Next.js, React, TypeScript |
| `server/` | REST API: Express, organised as controllers, services and repositories |
| `database/` | SQL migrations and the [schema guide](database/README.md) |
| `docs/` | Project documentation; the PA5 material is in `docs/PA5/` |
| `pa/` | Submitted project assignments |
| `scripts/` | Deployment and browser check scripts |
| `client/` | Earlier Vite client, kept for reference; it is not the submitted application |

## Requirements

- [Node.js 24](https://nodejs.org/) (the version is in `.nvmrc`) and npm.
- Git.
- No database installation is needed for local use. Without `DATABASE_URL`, the API stores its data in an embedded PostgreSQL (PGlite) under `server/.data`.

## Build and run locally

The commands are the same on Windows, macOS and Linux. If PowerShell blocks `npm`, use `npm.cmd` instead.

**1. Get the code**

```sh
git clone https://github.com/Trananhkhoa2929/ImpactHub.git
cd ImpactHub
```

**2. Start the API** (terminal 1, from the repository root)

```sh
cd server
npm ci
npm run db:migrate
npm run db:seed
npm run dev
```

The API runs on port 3002. Check it at <http://localhost:3002/api/health>: the answer is `{"status":"ok"}`.

**3. Start the web application** (terminal 2, from the repository root)

```sh
cd demo-ui
npm ci
npm run dev -- --port 3001
```

Open <http://localhost:3001>.

**4. Sign in** with an account created by `npm run db:seed`:

| Email | Role |
| --- | --- |
| `admin@impacthub.test` | Admin |
| `organizer@impacthub.test` | Organizer |
| `donor@impacthub.test` | Donor |

The local password is `Demo@2026`, unless `SEED_PASSWORD` was set before seeding. For more accounts and sample campaigns, see [manual testing](docs/manual-testing.md).

**5. Start the VNPay simulator** (terminal 3, from the repository root, for wallet top-ups)

```sh
cd server
npm run sandbox:payments
```

Donations are paid from the demo wallet, both locally and on Vercel. The donation form can also offer the VNPay simulator: set `NEXT_PUBLIC_SHOW_VNPAY_DONATION=true` when building the web app. To show only VNPay, set `NEXT_PUBLIC_SHOW_DEMO_WALLET=false`; the wallet data and API routes stay. See [server setup](server/README.md) for the simulator configuration. All payments are simulated.

**Production build of the web application**

```sh
cd demo-ui
npm run build
npm run start -- --port 3001
```

## Configuration

The defaults are enough for local use. To change them, copy `server/.env.example` to `server/.env` and edit the copy. Never commit `.env` files.

| Variable | Used by | Purpose | Default |
| --- | --- | --- | --- |
| `PORT` | API | Port of the API | `3002` |
| `CLIENT_ORIGIN` | API | Allowed web origins, separated by commas | The local ports, including `3001` |
| `DATABASE_URL` | API | PostgreSQL connection URL | Empty: embedded PGlite |
| `IMPACTHUB_DATA_DIR` | API | Folder of the embedded database | `server/.data/postgres` |
| `JWT_SECRET` | API | Signs the sessions; at least 32 characters in production | Development value; required in production |
| `CLOUDINARY_URL` | API | Image storage | Empty: files in `server/uploads` |
| `PUBLIC_API_URL` | API | Public address of the API, used in image links | `http://localhost:3002` |
| `SEED_PASSWORD` | Seed script | Password of the seeded accounts | `Demo@2026` |
| `PAY_SANDBOX_*` | API | Payment simulator, local or hosted | Local: see `server/.env.example`; hosted: see `server/.env.vercel.example` |
| `GOOGLE_*` | API | Optional Google sign-in | Empty: disabled |
| `IMPACTHUB_API_URL` | Web | Address of the API, read at build time | `http://127.0.0.1:3002` |
| `NEXT_PUBLIC_SHOW_DEMO_WALLET` | Web | `false` hides the demo wallet and leaves VNPay, read at build time | Empty: the wallet is shown |
| `NEXT_PUBLIC_SHOW_VNPAY_DONATION` | Web | `true` offers the VNPay simulator in the donation form, read at build time | Empty: only the demo wallet |

If you change a port, change `CLIENT_ORIGIN` and `IMPACTHUB_API_URL` to match. The [server guide](server/README.md) explains the payment simulator, Google sign-in and PostgreSQL.

## Test

| Folder | Command | What it runs |
| --- | --- | --- |
| `server/` | `npm run lint` | JavaScript syntax check and ESLint |
| `server/` | `npm run test:unit` | Unit tests |
| `server/` | `npm run test:integration` | API tests on an in-memory database |
| `server/` | `npm run test:integration:postgres` | Tests on native PostgreSQL; needs two test databases |
| `demo-ui/` | `npm run lint` | ESLint for the web application |
| `demo-ui/` | `npm run test:e2e` | Browser tests; run `npm run test:e2e:install` once before |

See the [testing guide](docs/testing.md) for the test databases, coverage and reports. Never run the tests on a database that contains real data.

## Deploy

The web application and the API are deployed on Vercel, with a hosted PostgreSQL database and Cloudinary for images. See [deployment on Vercel](docs/deployment/VERCEL.md).

## Contribute

Follow [CONTRIBUTING.md](CONTRIBUTING.md) for branches, commits and pull requests, and [CODE_CONVENTIONS.md](CODE_CONVENTIONS.md) for the code style. Run `npm run format` in `demo-ui/` after changing the interface code.

# ImpactHub

**ImpactHub** is a community and fundraising web application developed by **Team T04** for the Introduction to Software Engineering course, University of Science, VNU-HCM.

## Integrated application

The review branch combines the latest Next.js design system with the four feature implementations: account and approval, campaign management, forum moderation, and simulated donations. The canonical application uses:

- **demo-ui/**: Next.js design system and live API-backed state.
- **server/**: Express modular monolith, cookie sessions, bearer-token compatibility, controllers, services, repositories.
- **database/migrations/**: Shared UUID schema, PostgreSQL and local PGlite support.
- **client/**: Retained Vite client from the member branches.
- **docs/** and **pa/**: Existing project reports and deliverables.

See [setup and testing](server/README.md) and [integration decisions and verification](docs/integration/INTEGRATION.md).

All payments are simulated. Use only test credentials and an isolated local database. Do not connect the test suite to production data.

## Testing infrastructure

See [docs/testing.md](docs/testing.md) for unit/integration scripts, isolated test databases, coverage reports, and Playwright E2E setup.


## Deploy on Vercel (PA5)

See [Vercel deployment and environment setup](docs/deployment/VERCEL.md). The release branch is `deploy/vercel-pa5`.

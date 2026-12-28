# eWebCity Edu

**School management software maintained by Mahim / eWebCity.**

[![CI](https://github.com/mahimzq/ewebcity-edu/actions/workflows/ci.yml/badge.svg)](https://github.com/mahimzq/ewebcity-edu/actions/workflows/ci.yml)

The current **2.1.0 Africa SaaS edition** is a React 19 / TypeScript application
with an Express server and tenant-scoped school workspaces. Country profiles
target Cameroon, Nigeria, Ghana and Kenya. The repository includes school
administration screens, role portals, reporting and local browser storage.
It is a development release; feature breadth does not imply that every screen
has passed a full production acceptance test.

## Features and current limits

| Area | Present in the codebase | Limit |
| --- | --- | --- |
| School workspaces | School registration, sign-in, tenant accounts and platform administration | Configure production infrastructure before use |
| Role access | Server-side guards for teacher, accountant, staff and administrator workspace reads/writes | Automated coverage is scoped to the access-control suite |
| Daily administration | Students, staff, attendance, classes, examinations, report cards, ID cards and gate check-in | Complete institution-specific acceptance testing before importing real records |
| Administration | Finance, payroll, committees, activities, website management and reports | Check country and school policies before deployment |
| Data | PostgreSQL for production; embedded PGlite for local development; Dexie/IndexedDB browser storage | PWA asset caching is not a guarantee that every SaaS action works offline |
| Email | SMTP integration and configuration UI | Requires your SMTP service and server encryption key |
| SMS and payments | Provider interfaces, settings and workflow code | No SMS/payment provider connectors are registered by default |
| Desktop | Historical desktop-oriented source and compatibility utilities remain | This repository does not currently package an Electron installer |

## Run locally

Use **Node.js 22 or 24** and npm. Keep the checkout path free of colons; colons
split executable search paths on macOS/Linux and can break npm scripts.

```bash
git clone https://github.com/mahimzq/ewebcity-edu.git
cd ewebcity-edu
npm ci
cp .env.example .env
npm run dev
```

Open **http://localhost:3000**. Without PostgreSQL configuration, development
uses a local PGlite database in `data/pglite/`. The platform administrator
address is `/platform`. Development creates a random initial platform password
and prints it once; production credentials must be supplied by the operator.
Never commit `.env`, `data/`, `Media/` or school backups.

## Verify and build

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run smoke:prod
```

The current automated suite contains **27 integration/regression tests**
covering access control with an isolated PGlite database and backup credential handling. `smoke:prod` verifies generated assets and
runs a temporary production server to check health and client HTML. It does
not exercise every screen. Environments that prohibit local listeners can
verify artifacts with `npm run smoke:prod -- --assets-only`; the HTTP checks
must still run in CI or another environment that permits listeners.

`npm start` serves `dist/server.cjs`. Production requires PostgreSQL; embedded
storage is refused unless the explicit demo-only override is set. See
[deployment](docs/DEPLOYMENT.md) for environment, Docker and backup guidance.

## Project guide

- [Architecture](docs/ARCHITECTURE.md)
- [Deployment and operations](docs/DEPLOYMENT.md)
- [Release verification](docs/VERIFICATION.md)
- [Roadmap](ROADMAP.md)
- [Contributing](CONTRIBUTING.md) and [maintainer](MAINTAINERS.md)
- [Security](SECURITY.md), [privacy](PRIVACY.md) and [support](SUPPORT.md)
- [Impact and evidence](IMPACT.md)

## Author and licence

**Author and maintainer: Mahim / eWebCity.** First-party source is licensed
under [Apache-2.0](LICENSE); see [NOTICE](NOTICE).
Third-party libraries and fonts keep their own copyrights and licences in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and `public/fonts/LICENSES/`.
`private: true` in `package.json` prevents accidental npm publication; it does
not change the source licence or GitHub repository visibility.

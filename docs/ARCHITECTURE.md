# Architecture

Maintained by **Mahim / eWebCity**. This describes the 2.1.0 Africa SaaS edition.

| Layer | Location | Responsibility |
| --- | --- | --- |
| Client | `src/`, `src/saas/client/`, `src/portal/` | React 19, TypeScript, routing, dashboards, school workflows and portals |
| Client state | `src/store/`, `src/db/` | Zustand state and local IndexedDB/Dexie persistence |
| HTTP service | `server.ts` | Express, static production client, Vite development middleware, uploads and API mounting |
| Tenant service | `src/saas/server/` | Registration, sessions, tenant data, permissions, database and integrations |
| Portal service | `src/portal/server/` | Role-specific portal operations |
| Production database | `src/server/db.ts` | PostgreSQL connection pool configured through environment variables |
| Development database | `src/saas/server/saasDb.ts` | PGlite fallback and SaaS schema migrations |
| UI build | `vite.config.ts` | Vite, Tailwind, React, PWA asset generation and chunking |
| Server build | `package.json` | esbuild compiles the server to `dist/server.cjs`; runtime dependencies stay external |

Tenant data is keyed by tenant ID. Authentication establishes the tenant and
role; the server scopes workspace records and validates writes. The access
suite tests assigned-class teacher visibility, finance restrictions, denied
unknown roles/tables, locked marks and student-media access.

Browser storage and precached assets improve client resilience. Shared SaaS
sessions and server operations still require the application server; this
edition should not be described as a fully offline desktop application.

Historical Bangladesh workflows and desktop compatibility modules remain in
source. They are not evidence of a supported desktop distribution or complete
country-specific regulatory compliance. Database migrations must remain
additive and existing identifiers must remain compatible.

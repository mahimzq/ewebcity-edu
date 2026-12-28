# eWebCity Edu working instructions

Author and maintainer: Mahim / eWebCity. This repository contains the 2.1.0 Africa SaaS edition.

- Treat package.json as the canonical application version; preserve existing data identifiers and use additive migrations.
- Keep tenant and role permissions enforced on the server. Use synthetic data and isolated databases in tests.
- Never commit .env, data/, Media/, archives, credentials, school records or generated dependencies/builds.
- Preserve applicable third-party licences, copyrights and font notices.
- Run npm run typecheck, npm run lint, npm test, npm run build and npm run smoke:prod before claiming verification. Record environmental blockers honestly.
- Use the current repository remote. Do not invoke legacy Windows mirror-sync scripts or rewrite shared Git history.
- Keep documentation aligned with the current SaaS code. Do not reuse historical test counts, adoption claims or desktop-release claims as current evidence.

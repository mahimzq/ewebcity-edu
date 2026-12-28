# Contributing

Maintained by **Mahim / eWebCity**.

1. Open an issue describing the problem and expected behaviour without school or personal data.
2. Create a focused branch and preserve tenant boundaries, existing identifiers and database compatibility.
3. Add a regression test when changing behaviour; use synthetic records and isolated databases.
4. Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` and `npm run smoke:prod`.
5. Submit a pull request with the change, validation results and remaining limitations.

Use Node.js 22 or 24 and `npm ci`. Keep `package.json` and `package-lock.json`
in sync. Never commit local databases, uploads, environment files, passwords,
tokens, school backups or generated build output. Preserve dependency and font
licence notices. Report vulnerabilities privately as described in SECURITY.md.

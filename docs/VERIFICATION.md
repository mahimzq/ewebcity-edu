# Release verification — 28 December 2026

Prepared for **Mahim / eWebCity**, Africa SaaS edition 2.1.0.

| Check | Observed result |
| --- | --- |
| `npm run typecheck` | Passed against active source and tests |
| `npm run lint` | Passed |
| `npm test` | 2 test files, 27 tests passed (17 access-control and 10 backup regression tests) |
| `npm run build` | Client, PWA service worker and server bundle built |
| `npm run smoke:prod -- --assets-only` | Passed: client references, server bundle, service worker and icon consistency |
| Full `npm run smoke:prod` | Artifact checks passed; HTTP startup blocked by this execution environment (`listen EPERM 127.0.0.1`) |
| `npm ci --dry-run --ignore-scripts --offline` | Lockfile validation passed; not a fresh dependency download/install |
| Secret patterns | Limited source/config scan found no matching GitHub/OpenAI/Anthropic/AWS token or private-key patterns; not a complete Gitleaks audit |
| Licence preservation | Apache licence text and existing bundled font licence files match the provided source byte for byte |
| Documentation links | Local documentation links checked |

Local checks used Node.js **26.12.1**, outside the declared deployment range.
The project targets **Node.js 22 or 24**. CI is configured for Node.js 22 and
must independently verify installation, HTTP smoke, security/dependency checks
and build results. A workflow file is not evidence that its run has passed.

The lockfile was reconciled against the supplied package metadata and installed
versions. Newly added registry entries pin versions but do not invent package
integrity digests that could not be independently obtained in the restricted
environment. A fresh `npm ci` in CI remains a release gate.

## Changes in this publication

- Corrected first-party identity to Mahim / eWebCity on the owner's instruction; preserved third-party notices.
- Replaced historical desktop/Bangladesh release claims with current Africa SaaS documentation.
- Scoped TypeScript checking to active source, tests and configuration, excluding historical working folders.
- Reconciled package/lock metadata and added the missing production smoke command.
- Replaced the unsupported Electron installer workflow with SaaS artifact verification.
- Generate icons before Vite/Workbox consumes them and fail the icon task on generation errors.
- Use the canonical package version in health responses and report the actual bound server port.
- Pass the integration encryption key into Docker Compose and exclude private/local data from the Docker build context.
- Exclude local environment, database, media, archive and generated files from the publication.

This is a source-publication and verification pass, not a full production
security audit, all-screen browser acceptance test, or claim of operational
adoption. PostgreSQL deployment, Docker, external providers and real-device
screen workflows require separate staging verification.

## Backup credential remediation

The initial public-upload preparation was blocked by automatic safety review
because historical backup code embedded legacy credential constants. Those
constants and automatic fallback decryption were removed before publishing
the source branch. Ten synthetic regression tests cover authenticated
round-trips, missing/wrong credentials, explicit legacy-key imports, envelope
prompting and plaintext legacy import compatibility. Existing encrypted
archives require their original operator-supplied key; it is no longer built
into the application. This changes the old automatic migration behaviour.

The obsolete synchronous obfuscation exporter is disabled. Use the existing
authenticated `exportFullBackupAsync` workflow with an operator passphrase.
Historical desktop update preflight now refuses to proceed without a verified
backup. This is not a supported desktop-distribution path in the SaaS edition.

## Clean-checkout and dependency follow-up

The first GitHub run exposed an inherited unanchored `data/` ignore pattern
that omitted required `src/data/` reference modules. It is now anchored to
`/data/`; source curriculum/configuration modules are tracked and runtime data
remains excluded. A clean exported checkout is checked separately from the
working directory. Sample student and staff datasets are empty.

GitHub's fresh-install dependency audit identified Nodemailer 7.0.13. The
reviewed Nodemailer 11.2.0 update was merged from Dependabot PR #6 after its
dependency audit passed. Local supplied dependencies predate that update; the
Node.js 22 GitHub run is the authoritative fresh-install validation.

The secret scanner's remaining finding was a non-secret browser tombstone
storage identifier. The existing narrowly scoped allowlist was corrected to
match that exact identifier and file; all default detectors remain enabled.

# Deployment and operations

Maintained by **Mahim / eWebCity**. Target runtime: Node.js 22 or 24.

## Production environment

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection URI; URL-encode reserved characters in credentials |
| `EWEBCITY_BASE_DOMAIN` | Domain used for school subdomains |
| `PLATFORM_ADMIN_USERNAME`, `PLATFORM_ADMIN_PASSWORD` | Operator-chosen initial platform credentials |
| `EWEBCITY_SECRET_KEY` | Random secret of at least 32 characters for stored integration credentials; keep stable and back it up securely |
| `EWEBCITY_EDU_HOST`, `EWEBCITY_EDU_PORT` | Server bind address and port |
| `EWEBCITY_SIGNUP_OPEN` | Set `false` to close public school registration |
| `SMTP_*` | Optional platform-wide SMTP settings; see `.env.example` |

Use `openssl rand -base64 48` to generate an integration secret locally. Do not
paste generated secrets into issue trackers or source files. Configure TLS,
DNS, firewall, operator credentials, monitoring and backup retention for the
deployment. This repository alone does not configure those services.

## Docker Compose

```bash
cd deployment
cp .env.example .env
# Replace example domain, credentials and encryption secrets in .env.
docker compose up -d --build
```

The stack runs the app, PostgreSQL and Caddy. App media and database data use
separate persistent volumes. The Docker build context excludes environment
files, local databases, media, Git metadata and dependency/build folders.
Use `/api/health` for process health; it is not a database-readiness or full
application-acceptance check. Local Compose execution has not been verified
in this release environment.

## Backups and recovery

`deployment/backup.sh` creates an encrypted archive of PostgreSQL and uploaded
media. Configure a distinct backup encryption secret and off-server storage.
`restore.sh` requires an explicit `RESTORE` acknowledgement and replaces the
selected deployment data. Test recovery against a disposable environment
before relying on these scripts. Do not run restore against production as a
verification step. Back up `EWEBCITY_SECRET_KEY` separately; otherwise stored
integration credentials cannot be recovered after a restore.

## Release and rollback

Run typecheck, lint, tests, build and production smoke before deployment.
Preserve an image/build identifier and database/media backup for each release.
Validate migrations in staging. Do not downgrade a database by simply checking
out older code; restore a compatible backup in a controlled maintenance window.

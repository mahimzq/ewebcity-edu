# Privacy

Maintained by **Mahim / eWebCity**.

This self-hosted application can store student, guardian, staff, attendance,
examination and financial records. Each deploying institution must determine
its legal basis, access policy, retention, hosting and data-subject processes.
The repository does not establish compliance with any particular jurisdiction.

Production school data is stored in the operator's PostgreSQL database and
media volume; browser caches/local stores may retain records on client devices.
Configured SMTP, SMS or payment providers may receive relevant data when those
integrations are used. SMS and payment connectors are not provided by default.

Use fictional data in tests, screenshots and public support reports. Exclude
`.env`, `data/`, `Media/` and backups from version control. Protect both server
and client devices and test backup restoration. Review external resources,
logs and configured providers before a real-school rollout.

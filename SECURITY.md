# Security

Maintainer: **Mahim / eWebCity**.

Do not post passwords, tokens, student records or exploit details in public
issues. Use GitHub's private vulnerability reporting if enabled, or request a
private contact route through the project maintainer's GitHub profile without
including sensitive details. Provide the affected version, prerequisites,
impact and minimal synthetic reproduction privately.

Security measures include server-side role guards, tenant-scoped records,
password hashing and encrypted integration secrets. Automated checks cover
specific cases; a passing suite is not a comprehensive security certification.
Deployments require their own TLS, access review, backups and incident process.
No unsupported version-support or vulnerability-response deadline is promised.

Legacy encrypted backup import requires the operator's original key. The
application contains no shared legacy backup passphrase and never supplies
one automatically. Keep any old private installation and backups secure
until you have verified an explicit-key import into a disposable environment.

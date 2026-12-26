# Security policy

## Reporting a vulnerability

Please report security problems privately. Do not open a public issue for a live vulnerability.

- Email: **info@centreforenergy.org** with the subject **Security report**
- Or use GitHub's private vulnerability reporting on this repository (**Security → Report a vulnerability**)

Include the address or file affected, what you saw, and the steps to reproduce it. Do not access other people's data, do not disrupt the live site, and do not run denial-of-service or load tests.

Our public disclosure policy, including safe harbour for good-faith research, is at <https://centreforenergy.org/security>. The machine-readable file is at <https://centreforenergy.org/.well-known/security.txt>.

## Secrets

Never commit `.env`, `deploy/deploy.env`, `.secrets/` or private keys. They are listed in `.gitignore`. If a secret is exposed, rotate it at the provider first, then remove it from history.

## Deploying security fixes

Security fixes must pass CI (type-check, tests, build and the smoke test) and the post-deploy health check before a report is closed.

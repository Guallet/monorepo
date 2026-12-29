# Security Policy

## Supported Versions

We provide security updates only for the versions listed below.  
If you are using an older version, please upgrade to a supported release.

| Version | Supported                  |
| ------- | -------------------------- |
| develop | ✅ (actively developed)    |
| x.y.z   | ✅ (latest stable release) |
| < x.y   | ❌ (no longer supported)   |

---

## Reporting a Vulnerability

We take security issues seriously. If you discover a vulnerability in this project, please **do not open a public GitHub issue**.  
Instead, report it to us responsibly through one of the following channels:

- **Email:** [info@guallet.io](mailto:info@guallet.io)
- **GitHub Security Advisories:** [Submit a report](https://github.com/guallet/monorepo/security/advisories/new) (recommended)

Please include as much detail as possible:

- A description of the issue
- Steps to reproduce (if applicable)
- Any potential impact
- Possible fixes or mitigations (if known)

We will confirm receipt of your report and try to implement a fix as soon as possible.

---

## Disclosure Policy

- We will work with you to understand the issue and determine the impact.
- Once a fix is available, we will release a security patch and update this repository.
- Credit will be given to the reporter if they wish to be acknowledged.
- Please refrain from publicly disclosing details until we have released a fix.

---

## Security Best Practices for Users

- Always use the latest supported version.
- Review the release notes before upgrading.
- Avoid exposing this software directly to the internet without proper configuration.
- Follow the [project documentation](./README.md) for secure setup and usage.

---

## Questions?

For general (non-security) issues, please use the [GitHub Issues](https://github.com/Guallet/monorepo/issues/new/choose) page.  
For sensitive matters, use the reporting methods listed above.

## Transaction classification

Classification is opt-in per user and suggestion-only. An active connection sends
masked descriptions, currency, direction, and category labels to the user's
chosen Jev-compatible service. Masking replaces checksum-valid IBANs, email
addresses, card-length digit groups (spaced, hyphenated or dotted) and other runs
of six or more digits. Notes default to off. Masking is best-effort:
free text may still contain personal information. No exact amounts, dates,
account IDs, or category UUIDs are transmitted.

Credentials use the existing AES-256-GCM cipher and
`DATABASE_CREDENTIALS_ENCRYPTION_KEY`. Responses expose a hint, never the secret.
Deleting a connection hard-deletes credentials. User deletion cascades through
classification tables; API deletion also clears short-lived Redis counters.
Counter keys contain no transaction text or credentials and expire automatically
if Redis cleanup is unavailable. Jobs contain IDs only. Provider response bodies
and transaction text must never be logged.

The outbound client validates every request, pins the validated DNS address,
preserves TLS hostname verification, uses no environment proxy, rejects redirects,
and limits total duration and response size. Private endpoints require an exact
administrator destination/port allowlist. HTTP requires a separate opt-in and is
used only for those listed targets when every resolved address is in a private
range (RFC 1918, shared 100.64/10, loopback, IPv6 unique-local); there,
payloads and credentials travel unencrypted on that network. Every other address,
including a listed one that resolves publicly, requires HTTPS. A saved credential is only ever sent to the
address it was saved for; changing the address requires entering it again.
Metadata addresses and configured database, Redis, and API addresses remain
blocked, including aliases resolving to those addresses. Colocating a decision
service on an IP used by these protected services is intentionally unsupported.

Database triggers own transaction revisions, durable outbox insertion, atomic
feedback, and configuration invalidation. They are part of the migration contract
and must not be dropped by schema tooling. No database locks are held during
provider requests. Review history and terminal work are retained for 12 months.

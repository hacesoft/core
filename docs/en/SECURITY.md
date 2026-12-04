[Česky](../cz/SECURITY.md) · **English**

# Security and access control

## Core and consuming applications

Core uses the signed-in Nextcloud account for personal settings, favorites and authorization decisions. Lists are separated by namespace and ownership. Access comes from ownership or an explicit user or group grant. A list grant can cover same-owner descendants. A direct grant for one place grants access to that place, while its private list and other places retain their own access rules. Only owners can manage their grants. A namespace identifies a service's data and does not replace access checks in a consuming application's API.

Core uses Nextcloud's collaboration search and follows its directory visibility preferences. Creating or changing a share checks the configured sharing policy. Existing grants remain in place until their owners revoke them. Nextcloud administrators can change global About policy and map configuration. Basic About metadata and non-sensitive diagnostics follow their separate visibility settings. Settings writes and other user-initiated changes use Nextcloud CSRF protection.

## Resource limits and external connections

- Core settings accept up to 256 scalar values and 256 KiB of serialized data.
- Core accepts map images up to 4 MiB and 1024 pixels per side. It reads provider replies through a bounded stream, follows no redirects and uses fixed HTTPS providers. Each account has a separate limit of 600 upstream tile requests per minute, in addition to shared limits. Cached hits can still be served.
- Map provider credentials are encrypted in the server configuration. Detailed provider diagnostics are administrator-only.
- Consuming applications must enforce their own file permissions and request limits. Deployment-level HTTP body limits and current PHP, Nextcloud, Redis and database security updates remain part of the Nextcloud administrator's responsibilities.

## Reporting a security issue

Contact HaCeSoft via the [official website](https://hacesoft.cz). Share the affected Core and Nextcloud versions, component, observed impact and any sanitized diagnostics privately. Avoid posting account data, tokens, provider keys or a working reproduction in a public issue.

[Nextcloud app security guidelines](https://docs.nextcloud.com/server/stable/developer_manual/prologue/security.html)

### Dependency audit at release

Since Core 0.30.1, the release script runs `npm ci --no-audit` followed by `npm audit --audit-level=high`. A high or critical finding or an unavailable audit endpoint stops the build. Do not use `npm audit fix --force` as an automatic release step. Review findings and update the committed lockfile deliberately. The development-only `ws` dependency is pinned by the lockfile to 8.23.1 to address [CVE-2026-140009](https://github.com/advisories/GHSA-37g9-w4hg-h9qr).

---
paths:
  - "routes/**"
  - "app/Http/{Controllers,Middleware}/**"
  - "app/Models/**"
  - "app/Support/{Demo,Tenancy,TenantTables,TenantExportGuard,Permissions,Roles,UserSessions,SafeAttachment,Refusal,Recovery*}.php"
  - "app/Support/{Purge,Session,Exports}/**"
  - "database/migrations/**"
  - "node-migration/server/app/{controllers,middleware,t4,shell,settings,core}/**"
---
# Isolation, permissions, privacy: adopted rules

`S/…` is a file in app/Support, `N/…` one in node-migration/server/app, `T:…` a test class without "Test". Verify: domains `tenancy access`.

- **There is no global scope on `business_id`.** Every query on a tenant table filters by hand, normally with `S/Demo.php::bid`. Every id that comes from a request is looked up inside the shop, and every `exists`/`unique` rule carries the shop.
- Public store pages have no session: the shop comes from the address, never from the signed-in user.
- Branch: the till's comes from its device (`app/Http/Middleware/BindPosBranch.php`), the panel's from the session, both checked by `User::worksAt`. No assignment means all branches; assigned only to a deleted branch means none.
- A new tenant table is classified in `S/TenantTables.php`, parent before child, or backup and restore lose it.
- Doors, in order: `panel`, `ability` (from the route's name), `may:<action>` for a sensitive one. A new route needs its permission, and `T:EveryRoleIsProbedOnEveryRoute` must know it. Nobody grants above their own role.
- Suspension, removal or a new password ends every live session. Support sign-in is logged, and only views when the shop is blocked.
- A new secret field goes into `KeepSecretsOutOfTheSession::FIELDS` (`app/Http/Middleware/KeepSecretsOutOfTheSession.php`); tokens use the `encrypted` cast; nothing secret reaches a log, a URL or a screen. A database error never reaches a screen or a stored reason.
- Recovery by mail or phone is off for merchants, and passwords are changed by the shop's owner or the platform (DEC-005): the code does not hold all of it yet, so add no new door.
- Attachments are checked by their bytes and by extension, and served safely: `S/SafeAttachment.php`. Merchant text in a spreadsheet is text, never a formula.
- Purge is off by default. Retention periods in `docs/PURGE_RETENTION.md` are for review, not adopted.

**The repository is public.** No customer data, phone number, key, server detail or unfixed weakness in code, comments, documents, commits, issues or pull requests. A weakness is told to the owner in the session, and written here only after its fix is live.

## On Node

No global scope here either: raw SQL with `business_id = $n` in every query. Session and who is signed in: `N/t4/session.ts`; writing it: `N/t4/session_write.ts`. Blocked shops and support sessions: `N/t4/tenancy.ts`. Permissions: `N/t4/permissions.ts` (`isOwner`, `may`, `allows`). Passwords: `N/settings/password_policy.ts`; ending sessions: `N/shell/user_sessions.ts`. Tenant tables for backup and restore: `N/shell/tenant_tables.ts`. Security headers: `N/settings/headers.ts`. Attachments are checked in **four** places (`verify.py where SafeAttachment`).
A new door needs CSRF, headers, permission and plan as its neighbours have them: copy the neighbour, then run the domain `access`.

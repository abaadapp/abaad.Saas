# PROGRESS C10 — Authentication, account recovery, merchant shell pages

## 1. Updated
Updated: 2026-12-23 (first checkpoint) · base `migration/base-2` · ≈ 95 minutes of work so far.

## 2. Done (verified)
- **Session owner layer in Node** (`server/app/shell/{store,cookies,web,rate_limiter}.ts`): Laravel `Session\Store` + merging handler, `CookieJar`/`EncryptCookies`, `PreventRequestForgery` (incl. `Sec-Fetch-Site`), `SessionGuard` (login, attempt, remember-me, logout), `CheckTenantStatus`, `RateLimiter` over the `cache` table.
- **24 routes of login / logout / register / recovery / reset / demo / forget-device / language / subscription-expired / stop-impersonating / health**: `node c10/auth.mjs` runs each scenario as a cookie-level client on Laravel then on Node from one snapshot and compares status, location, every Inertia prop, every Set-Cookie (attributes + decrypted value), the session row payload **as text**, every table, the cache rows and the captured e-mails: 163 scenarios, 0 differences.
- `c10/routes.md`: generated route × middleware × service table (66 routes).

## 3. In progress · Next
In progress: panel pages (`setup`, `goals`, `currency`, `live`, `search`, `notifications`, `help`, `archives`, `backup`, `subscription/addons`, dashboard page). Next: cross-system session proof (login on one, continue on the other), mutants, access matrix, `SESSION-OWNERSHIP-CUTOVER.md`, `run-all`.

## 4. Not complete / debt
- Mail drivers other than `smtp` (resend/postmark) are not ported: sending with them fails loudly.
- Shared Inertia props of `auto/known-gaps.json` for a signed-in user (`context`, `notifications`, …) are still excluded from comparison.

## 5. Measured speed
To be filled at the next checkpoint.

## 6. Findings in Laravel
See `docs/LARAVEL-DIFFERENCES.md` section C10 (being written).

## 7. Needs from others / questions
- None blocking.

## 8. Hooks needed in shared files
- `server/start/routes.ts`: `import './routes_c10.js'` (after `routes_c2`, `routes_c4`).
- `server/start/routes_c4.ts`: drop the line `'language.guest': …` — `/language` is registered by C10 (C4's handler does not create the visitor's session or refresh its cookies).
- `server/package.json`: `bcryptjs@^3` (same request as C4).
- `c10/hooks.py` applies all of these to a test copy.

## 9. Ported services
| PHP | TypeScript | proof |
|---|---|---|
| `Illuminate\Session\Store`, `MergingDatabaseSessionHandler`, `RejectUnknownSessionId` | `shell/store.ts` | c10/auth |
| `CookieJar`, `EncryptCookies` | `shell/cookies.ts` | c10/auth |
| `Illuminate\Cache\RateLimiter` + database store | `shell/rate_limiter.ts` | c10/auth |
| `SessionGuard`, `Authenticate`, `CheckTenantStatus`, `PreventRequestForgery`, `Activity::log` (all options) | `shell/web.ts` | c10/auth |
| `PosTerminal` (current, remembered, forget, rememberBusiness) | `shell/pos_terminal.ts` | c10/auth |
| `Signup`, `PricingPolicy::{blockers,forNewMerchant}`, `Sectors::forNew`, `MerchantAccount::provision`, `NewCompanyAgreement::seal`, `BusinessTypes::provision` | `shell/signup.ts` | c10/auth |
| `RecoveryOtp`, `RecoveryEmail`, `AccountRecoveryController`, password broker | `shell/recovery.ts` | c10/auth |
| `Mailer::configured`, SMTP transport, two mail templates | `shell/mail.ts` | c10/auth |

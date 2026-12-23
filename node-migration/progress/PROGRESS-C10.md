# PROGRESS C10 — Authentication, account recovery, merchant shell pages

## 1. Updated
Updated: 2026-12-23 · base `migration/base-2` + merged `c7-finance`, `c8-orders`, `c12-platform-accounts`, `c14-products` (ports reused, not repeated) · status: @@STATUS@@

## 2. Done (verified)
All 66 routes of the scope are registered in Node (`c10/routes.md`, generated): 56 by C10 (`server/start/routes_c10.ts`), the rest by their owners (8 exports and dashboard stats: C2; addons page: L-T5B).

Every scenario runs on live Laravel, then on Node, from one database snapshot, with real cookies. It compares status, location, every Inertia prop / JSON / HTML body, every Set-Cookie (attributes and decrypted value), the session row payload as text, every table, the cache rows and the captured e-mails.

| Check | Result |
|---|---|
| `c10/auth.mjs` login, logout, register, recovery, reset, demo, device, language, support session | 169/169 |
| `c10/auth.mjs --mix=0` / `--mix=1`: one session alternating Laravel→Node and Node→Laravel, request by request | 90/90 and 90/90 |
| `c10/panel.mjs` setup, goals, currency, live stamp, search, help, archives, subscription addons, addon switch | 184/184 |
| `c10/bell.mjs` merchant bell: every source, 13 actors, task life cycle, parallel open/dismiss | 92/92 |
| `c10/money.mjs` dashboard page on C2's ledger data | 9/9 |
| `c10/backup.mjs` backup create/download/restore/upload, files on disk compared, tenant isolation | 46/46 |
| `c10/matrix.mjs` route × actor (`ACCESS-MATRIX.md`) | 1039 decisions, 0 different |
| `c10/vectors.mjs` PHP vectors (backup cipher in both directions) | 14974/14974 |
| `c10/guards.mjs` `APP_ENV=production`, no mail: demo login and recovery stay closed | 12/12 |
| `c10/gen-constants.php --check` | equal to Laravel |
| `c10/mutate.mjs` | @@MUT@@ |

The suites above were run split over four isolated slots (`--shard=i/4`); the sums are of complete runs. `c10/run.sh` in one slot: @@RUN@@. `run-all.sh`: @@ALL@@.

## 3. In progress · Next
Nothing in progress. Backlog finished except the blocked items in §4.

## 4. Not complete / debt
- **Bell, partial:** three sources stop with a named 501 (`NotPorted`), only when their data exists: the shop's own WhatsApp number (`WhatsAppSender::bell/news`), `WhatsAppClientLinks::recent`, `TillHealth::bellItems` (switch `POS_TILL_HEALTH_BELL`, off by default). They belong to L-T11. **So `/admin/notifications/*` is not complete for a shop with its own WhatsApp number.**
- Archives on a storage disk other than `local`: named 501.
- Off-site copy of a backup is not ported: the backup is made, the log records `offsite=false`.
- Mail: SMTP only; any other driver fails loudly (owner decision).
- Shared Inertia props listed in `auto/known-gaps.json` for a signed-in user are still excluded from comparison.
- 404 for URLs that are not registered in Node stays with Laravel.
- Node does not delete expired session rows (Laravel does it by lottery); expired rows are ignored on both sides by the runner.
- `bell-feed` cache row is not written by Node (LARAVEL-DIFFERENCES C10-7).

## 5. Measured speed
≈ 3.5 hours of active work: 56 routes and ≈ 7,400 lines of TypeScript in `server/app/shell`, i.e. ≈ 16 routes per hour including scenarios and mutants. Response time (median of 15, one client, development servers, so only indicative):

@@SPEED@@

## 6. Findings in Laravel
Security (matched as is, not fixed, details only here):
1. **Account enumeration.** `/recovery/start` redirects differently when the account has a verified recovery mailbox. `/forgot-password` sends mail inside the request, so its timing differs, and a mail failure gives 500 only for real accounts.
2. **Reset link keeps other sessions.** `/reset-password` does not end the user's other open sessions (scenario `link/reset keeps other sessions`); the OTP recovery flow does.
3. **OTP attempt limit is not atomic.** Parallel guesses can pass the attempts check together.
4. **Restoring a backup changes privileges.** `users.permissions` is encoded twice, so an employee with a manual permission list falls back to the role defaults: a restricted employee may gain access after a restore.

Other (in `docs/LARAVEL-DIFFERENCES.md` C10-1…C10-7): shared unnamed throttle counter (10 live-stamp reads make the first archive or addon request 429), support ticket number race gives 500, `identity_confirmed_at` moves 4 hours after a restore, a race can open two cycles of one bell task.

## 7. Needs from others / questions
- **Session layer is stable and importable** (C5 and others): `server/app/shell/{store,cookies,web}.ts`. `web(handler)` takes only the handler; the middleware chain comes from the manifest by route name. Changes will be announced here.
- L-T11: the three WhatsApp / till-health bell sources in §4; add them in `shell/bell.ts` where `NotPorted` is thrown.
- L-T5B: `csrfOk` in `server/app/t4` does not accept `Sec-Fetch-Site: same-origin` as Laravel does.
- L-T5B / C4: a guest's Inertia PUT to `/profile` (C4's route behind the t4 guard) sets only the session cookie in Node; Laravel also refreshes `XSRF-TOKEN`. C10's own PUT routes match.
- C2: please export `invoiceLines`; it is repeated in `shell/alert_metrics.ts`.
- Decision for the owner: the four security findings in §6.

## 8. Hooks needed in shared files
- `server/start/routes.ts`: `import './routes_c10.js'` (after `routes_c2`, `routes_c4`), and remove the `t4.entry.dashboard` line (`/admin/dashboard` is served by C10).
- `server/start/routes_c4.ts`: drop `'language.guest': …`; C10 registers `/language` because it owns the visitor's session.
- `server/package.json`: `bcryptjs@^3` (same request as C4).
- `run-all.sh`: `[ -f c10/run.sh ] && step c10 - bash c10/run.sh`.
- `c10/hooks.py` applies the first three to a test copy. `c10/servers.sh` starts both servers with mail to 127.0.0.1 and `QUEUE_CONNECTION=database`, which the suites need.

## 9. Ported services
| PHP | TypeScript | proof |
|---|---|---|
| `Illuminate\Session\Store`, `MergingDatabaseSessionHandler`, `RejectUnknownSessionId` | `shell/store.ts` | auth, mix, vectors, mutants |
| `CookieJar`, `EncryptCookies` | `shell/cookies.ts` | auth, mix |
| `RateLimiter` + database cache store | `shell/rate_limiter.ts` | auth, mutants |
| `SessionGuard`, `Authenticate`, `CheckTenantStatus`, `PreventRequestForgery`, `Activity::log` | `shell/web.ts` | auth, panel, matrix |
| `PosTerminal` (current, remembered, forget, rememberBusiness) | `shell/pos_terminal.ts` | auth |
| `Signup`, `PricingPolicy::{blockers,forNewMerchant}`, `Sectors::forNew`, `MerchantAccount::provision`, `NewCompanyAgreement::seal`, `BusinessTypes::provision` | `shell/signup.ts` | auth |
| `RecoveryOtp`, `RecoveryEmail`, `AccountRecoveryController`, password broker | `shell/recovery.ts` | auth |
| `Mailer::configured`, SMTP transport, two mail templates | `shell/mail.ts` | auth |
| `Notifications` (kindOf, sift, states), `Demo::buildNotifications` (merchant branch), `notificationFeed`, `BranchAlerts`, `BoutiqueReminders`, `WhatsAppHealth::delivery`, `PaymobRefunds::linkCases`, `NotificationController` | `shell/bell.ts`, `shell/notifications.ts` | bell, mutants |
| `AlertMetrics`, dormant customers | `shell/alert_metrics.ts` | money, bell |
| `DashboardController::{admin,dismissPhoneReview}` | `shell/dashboard.ts` | money |
| `Support` (merchant side), `HelpController`, `SupportAttachmentController` | `shell/help.ts`, `shell/download.ts` | panel |
| `Archives` periods and labels, `BusinessArchiveController` | `shell/archives.ts` | panel |
| Subscription addons page, purchase, renewal; product addon switch | `shell/addons.ts` | panel |
| `BackupService`, backup cipher, tenant tables | `shell/backup*.ts`, `shell/tenant_tables.ts` | backup, vectors |
| Setup, goals, currency, live stamp, search | `shell/pages.ts`, `shell/search.ts` | panel |

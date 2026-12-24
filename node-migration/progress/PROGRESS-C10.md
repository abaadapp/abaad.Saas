# PROGRESS C10 — Authentication, account recovery, merchant shell pages

## 1. Updated
Updated: 2026-12-24 · base `migration/base-2` + merged `c2-reports` (brings main and the new `laravel-ref`), `c7-finance`, `c8-orders`, `c12-platform-accounts`, `c14-products` (ports reused, not repeated) · status: backlog finished except the blocked items in §4; final runs in §2

## 2. Done (verified)
All 66 routes of the scope are registered in Node (`c10/routes.md`, generated): 56 by C10 (`server/start/routes_c10.ts`), the rest by their owners (8 exports and dashboard stats: C2; addons page: L-T5B).

Every scenario runs on live Laravel, then on Node, from one database snapshot, with real cookies. It compares status, location, every Inertia prop / JSON / HTML body, every Set-Cookie (attributes and decrypted value), the session row payload as text, every table, the cache rows and the captured e-mails.

| Check | Result |
|---|---|
| `c10/auth.mjs` login, logout, register, recovery, reset, demo, device, language, support session | 169/169 |
| `c10/auth.mjs --mix=0` / `--mix=1`: one session alternating Laravel→Node and Node→Laravel, request by request | 90/90 and 90/90 |
| `c10/handover.mjs` switch off (default): a suspended user is handed to Laravel, session row untouched | 12/12 |
| `c10/panel.mjs` setup, goals, currency, live stamp, search, help, archives, subscription addons, addon switch | 190/190 |
| `c10/bell.mjs` merchant bell: every source, 13 actors, task life cycle, parallel open/dismiss | 105/105 |
| `c10/money.mjs` dashboard page on C2's ledger data | 9/9 |
| `c10/backup.mjs` backup create/download/restore/upload, files on disk compared, tenant isolation | 46/46 |
| `c10/matrix.mjs` route × actor (`ACCESS-MATRIX.md`) | 1039 decisions, 0 different |
| `c10/vectors.mjs` PHP vectors (backup cipher in both directions) | 14974/14974 |
| `c10/guards.mjs` `APP_ENV=production`, no mail: demo login and recovery stay closed | 12/12 |
| `c10/gen-constants.php --check` | equal to Laravel |
| `c10/mutate.mjs` | 218 mutants: 212 killed, 6 equivalent (reason written in `mutants.json`), 0 survived. Sum of three runs: the full table, the bell part again after its scenarios were strengthened, and the new `setup` mutant |

The suites above were run split over four isolated slots (`--shard=i/4`); the sums are of complete runs. `c10/run.sh` end to end in one slot, at `b61dc8e2e`: **exit 0**, every step above with the same numbers (about 45 minutes). `run-all.sh`, one full run in one slot at the same commit (56 minutes): **exit 1, one step red.**

| Step | Result |
|---|---|
| t4 71 · t4b 85 · **t4c 28/28 (switch off)** · t2 · t3 · t3b · t3c · t3d · t5-0 · t5a · t5b · t5lang · auto-fn · auto-scn · manifest | PASS |
| t12 | skipped by the script (runs only in its own slot) |
| auto-get | **FAIL**: 19,697 requests, 1,188 differences, none on a C10 route. 17 workbook/CSV export routes (file bytes) and `reports/orders` (status list): C2, the same families as in the integration report. `/admin/products/{id}`: 28 answers 501, see §7 |

Two earlier `run-all` attempts do not count: one ran with a hook that removed T4's branches screen (t4, t4b, t4c red; hook corrected), one while PostgreSQL was stopped by my own clean-up command.

## 3. In progress · Next
Nothing in progress. Backlog finished except the blocked items in §4.

## 4. Not complete / debt
- **Bell, partial:** three sources stop with a named 501 (`NotPorted`), only when their data exists: the shop's own WhatsApp number (`WhatsAppSender::bell/news`), `WhatsAppClientLinks::recent`, `TillHealth::bellItems` (switch `POS_TILL_HEALTH_BELL`, off by default). The two WhatsApp ones belong to C16 (took over from L-T11; not ported on any branch today). `TillHealth` is ported by C4 on a newer commit than the one merged here (`settings/till_health.ts`); wiring it is a small step once both are in one tree. **So `/admin/notifications/*` is not complete for a shop with its own WhatsApp number.**
- Archives on a storage disk other than `local`: named 501.
- Off-site copy of a backup is not ported: the backup is made, the log records `offsite=false`.
- Mail: SMTP only; any other driver fails loudly (owner decision).
- Shared Inertia props listed in `auto/known-gaps.json` for a signed-in user are still excluded from comparison.
- 404 for URLs that are not registered in Node stays with Laravel.
- Node does not delete expired session rows (Laravel does it by lottery); expired rows are ignored on both sides by the runner.
- `bell-feed` cache row is not written by Node (LARAVEL-DIFFERENCES C10-7).
- **Session ending (coordinator's decision 1):** `C10_NODE_ENDS_SESSIONS` is off by default. Off: Node hands a suspended user to Laravel (`/session/resume`) and writes nothing; a write gets 409 as in T4C. On (`=1`): Node ends the session itself; the suspended/disabled/support scenarios run with it on.

## 5. Measured speed
56 routes and ≈ 7,300 lines of TypeScript in `server/app/shell`. Time was not logged per item; commits show about 9 hours of active work, more than half of it on proof, integration decisions and tracing, so ≈ 6 routes per hour all included. Response time (median of 15, one client, development servers, so only indicative):

| page | Laravel ms | Node ms |
|---|---|---|
| `/login` | 69 | 14 |
| `/admin/setup` | 116 | 23 |
| `/admin/help` | 121 | 24 |
| `/admin/search` | 70 | 19 |
| `/admin/live/stamp` | 68 | 18 |
| `/admin/notifications/feed` | 68 (kept 20 s in cache) | 73 (built every time) |
| `/admin/subscription/addons` | 121 | 23 |
| `/admin/dashboard` | 257 | 106 |

The feed is the one page where Node is not faster; caching it as Laravel does is possible later.

## 6. Findings in Laravel
Security (matched as is, not fixed, details only here):
1. **Account enumeration.** `/recovery/start` redirects differently when the account has a verified recovery mailbox. `/forgot-password` sends mail inside the request, so its timing differs, and a mail failure gives 500 only for real accounts.
2. **Reset link keeps other sessions.** `/reset-password` does not end the user's other open sessions (scenario `link/reset keeps other sessions`); the OTP recovery flow does.
3. **OTP attempt limit is not atomic.** Parallel guesses can pass the attempts check together.
4. **Restoring a backup changes privileges.** `users.permissions` is encoded twice, so an employee with a manual permission list falls back to the role defaults: a restricted employee may gain access after a restore.

Other (in `docs/LARAVEL-DIFFERENCES.md` C10-1…C10-8): shared unnamed throttle counter (10 live-stamp reads make the first archive or addon request 429), support ticket number race gives 500, `identity_confirmed_at` moves 4 hours after a restore, a race can open two cycles of one bell task.

## 7. Needs from others / questions
- **Session layer is stable and importable** (C5 and others): `server/app/shell/{store,cookies,web}.ts`. `web(handler)` takes only the handler; the middleware chain comes from the manifest by route name. Changes will be announced here.
- C16: `WhatsAppSender::bell/news` and `WhatsAppClientLinks::recent`; add them in `shell/bell.ts` where `NotPorted` is thrown (`t12/panel_props.ts` needs the same ones).
- L-T5B: `csrfOk` in `server/app/t4` does not accept `Sec-Fetch-Site: same-origin` as Laravel does.
- C4 — **traced: "cookie order for a guest PUT" (183/184).** The scenario asked `/profile`, which is C4's route. Both cookies are sent, but in Node the session cookie comes before `XSRF-TOKEN`; Laravel sends them the other way round. C10's own PUT routes send them in Laravel's order (checked by direct requests); the scenario now asks `/admin/subscription/addons/1/renews`. Browsers do not care about the order; it is C4's to decide.
- **Traced: one backup file in a throttled series (45/46).** The file name has one-second resolution (`BackupService.php:323`), so two backups made in the same second overwrite each other, in Laravel and in Node. The number of files left after six quick backups is timing, not behaviour. The scenario now compares the last file, which contains the traces of all earlier ones; all other backup scenarios still compare every file.
- **Traced: `session/expired` with the systems alternating.** Laravel's own behaviour, not Node's: the session sweep (2 of 100 requests) can delete an expired row inside the request that is renewing it, and the new session is lost (LARAVEL-DIFFERENCES C10-8). Proven on a test copy with the lottery at 1/1: the same difference every time. The runner now recognises the sweep, says so in its output and repeats that side; a session lost every time still fails.
- **Device times in a downloaded backup: not reproduced** (46/46 in every run since). A cause was found in the comparator: it folds recent times to "n minutes ago", each side with its own clock, so an identical time on a folding edge looked different; shown with two clocks 60 ms apart. Both sides now share one clock. Please report it again if it returns, with the printed difference.
- `setup` with a setting stored twice: fixed as in Laravel (`Vat::enabled` reads the first row, the steps read the last), with a scenario and a mutant.
- C14 / L-T5B: `/admin/products/{id}` (T5A's page) answers 501 when the session has a display currency ("display currency chosen in the session"). `auto-get` reaches it now because `/admin/currency/{code}/switch` works in Node.
- C2: `METRIC` in `reports/dashboard_page.ts` is private; please export it so that the bell's custom alerts can drop `metricValue` in `shell/alert_metrics.ts`.
- T4 owner: `resume()` in `t4_controller.ts` redirects with the original query string appended after `to=…` (`…?to=%2Fadmin%2Fhelp%3Fpage%3D2&page=2`), because the redirect forwards the query. `to` itself is right, so the user lands correctly.
- **C5 — one copy of the shared classes (coordinator's decision 3), proposal:** C5 already imports `shell/*`, so the single copy lives there. `shell/rate_limiter.ts` is the whole `RateLimiter` (hit, attempts, tooMany, availableIn, clear, key cleaning) and replaces `pos/support/throttle.ts`. For `PosTerminal`, `shell/pos_terminal.ts` now exports `deviceOf(cookieValue)`, which needs no `Web` and returns `bank_account_id` and `last_seen_at` too; it replaces `currentDevice` in `pos/support/terminal.ts`. The till-only parts (`previousDevice`, `touch`, `worksAt`, `supportBranchId`, `bindCookie`, `activate`) stay in C5. **Not agreed yet: it needs C5's confirmation.**
- Decision for the owner: the four security findings in §6.

## 8. Hooks needed in shared files
- `server/start/routes.ts`: `import './routes_c10.js'` (after `routes_c2`, `routes_c4`), and remove the `t4.entry.dashboard` line (`/admin/dashboard` is served by C10).
- `server/start/routes_c4.ts`: drop `'language.guest': …`; C10 registers `/language` because it owns the visitor's session.
- `server/package.json`: `bcryptjs@^3` (same request as C4).
- `run-all.sh`: `[ -f c10/run.sh ] && step c10 - bash c10/run.sh`.
- `c10/hooks.py` applies the first three to a test copy. `c10/servers.sh` starts both servers with mail to 127.0.0.1, `QUEUE_CONNECTION=database` and `C10_NODE_ENDS_SESSIONS=1`, which the suites need. Do not import `routes_c2_dashboard`: C10 keeps `/admin/dashboard` and calls C2's `dashboardPage`.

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
| `DashboardController::{admin,dismissPhoneReview}` (numbers: C2's `dashboardPage`, no copy; phone review: C8's `reviewIds`) | `shell/dashboard.ts`, `shell/pages.ts` | money, panel |
| `Support` (merchant side), `HelpController`, `SupportAttachmentController` | `shell/help.ts`, `shell/download.ts` | panel |
| `Archives` periods and labels, `BusinessArchiveController` | `shell/archives.ts` | panel |
| Subscription addons page, purchase, renewal; product addon switch | `shell/addons.ts` | panel |
| `BackupService`, backup cipher, tenant tables | `shell/backup*.ts`, `shell/tenant_tables.ts` | backup, vectors |
| Setup, goals, currency, live stamp, search | `shell/pages.ts`, `shell/search.ts` | panel |

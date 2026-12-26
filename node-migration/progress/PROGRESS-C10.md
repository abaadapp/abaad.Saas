# PROGRESS C10 — Authentication, account recovery, merchant shell pages

## 0. FINAL READINESS (2026-12-24, on the owner's order: finish, hand over, do not widen the scope)
**C10's part is complete and handed to C13. No work is open in C10.**

| Item | State |
|---|---|
| 86 routes of C10 (66 + the 20 platform routes the owner moved from L-T12) | in Node, merged by C13 into `migration/integration` |
| Platform bell in the platform pages, 501 with a WhatsApp connection (finding 11) | closed: `c13/probe_platform_wa.mjs super`, 50 pages, 0 answer 501 |
| Shared security-header policy (C4-9, owner's decision) | adopted: `shell/web.ts` calls C4's `sealHeaders`; every answer carries the headers, `inside` decides only `Vary`; C6's correction (`private`) is in the shared file |
| Requests between C4, C5, C6 and C10 | closed: C4 uses `checkOtp`, `issueOtp`, `openChallenge`, `withheld`, `flag`; C5 uses `shell/rate_limiter.ts` |
| Laravel PR [abaadapp/abaad.saas#481](https://github.com/abaadapp/abaad.Saas/pull/481) | ready for review, 26 checks pass, **not merged, not deployed: the owner decides** |

**Run on the merged tree (`7c791beed` + C10's test hook), Laravel with the four fixes, strict header comparison. Affected parts only:**
auth 176/176 · platform 105/105 · panel 194/194 (191 in the whole run; two failed because the test copy of Laravel had lost the fixes, cause fixed in `c10/hooks.py`; one is a visitor's redirect after PUT, 303, that C13's comparator did not know and now does; all `roles/` 29/29 afterwards) · dashboard and `/app` 38/38 · bell: actors, actions and races 39/39 · access matrix 1413 decisions, 0 different · guards 12/12 · handover 13/13 · quiet 12/12 · `c13/headers_check.mjs` 514 write routes, 1548 answers: 3 differed, all from the old test hook, 0 after it was corrected.

**Not run after this merge:** the backup suite, the rest of the bell suite, the mutants, the alternating sessions (`--mix`) and `run-all.sh`. C13's next round runs C10's whole suite.

**Left for others or later:** after PR #481 is merged, resync `laravel-ref`, delete `c10/laravel-fix.patch` and `c10/hooks.py`, and regenerate C4's constants (`PERMISSION_LIST_CAST`). `/super-admin/crm/leads` (L-T12) is not in Node, so the sales bell inside a page is not measured. The CLAIMS board belongs to the coordinator.

## 1. Updated
Updated: 2026-12-24 · `migration/integration` is merged into this branch · status: complete (§0)

## 2. Done (verified)
All 86 routes of the scope are registered in Node (`c10/routes.md`, generated): 76 by C10 (`server/start/routes_c10.ts`), the rest by their owners (8 exports and dashboard stats: C2; addons page: L-T5B).

Every scenario runs on live Laravel, then on Node, from one database snapshot, with real cookies. It compares status, location, every Inertia prop / JSON / HTML body, every Set-Cookie (attributes and decrypted value), the session row payload as text, every table, the cache rows and the captured e-mails.

| Check | Result |
|---|---|
| `c10/auth.mjs` login, logout, register, recovery, reset, demo, device, language, support session | 176/176 |
| `c10/auth.mjs --mix=0` / `--mix=1`: one session alternating between the systems, request by request, recovery and reset included | 150/150 and 150/150 |
| `c10/quiet.mjs` recovery answers before anything is looked up or sent (median 19 ms for an account, 21 ms for nobody); two Node processes racing on one code | 12/12 |
| `c10/handover.mjs` switches off (default): a suspended user is handed to Laravel, session row untouched; no till alerts | 13/13 |
| `c10/panel.mjs` setup, goals, currency, live stamp, search, help, archives, subscription addons, addon switch, damaged permission lists | 193/193 |
| `c10/bell.mjs` merchant bell: every source, own WhatsApp number (each state and each waiting reason), till printers, 13 actors, task life cycle, parallel open/dismiss | 172/172 |
| `c10/money.mjs` dashboard page on C2's ledger data (with `/app`: 38/38) | 9/9 |
| `c10/platform.mjs` **platform routes (20, given to C10 by the owner on 2026-12-24; were L-T12's):** bell of the platform manager and of platform sales, every source, both sets of 8 doors, who may enter, search, language | 105/105 |
| `c10/money.mjs --only=^app/` `/app`: today's cards, buttons, money hidden, branch, currency, 13 actors, 7 permission lists | 29/29 |
| `c10/backup.mjs` backup create/download/restore/upload, files on disk compared, tenant isolation, permission lists of old backups | 66/66 |
| `c10/matrix.mjs` route × actor (`ACCESS-MATRIX.md`) | 1413 decisions, 0 different |
| `c10/vectors.mjs` PHP vectors (backup cipher in both directions, permission lists) | 15049/15049 |
| `c10/guards.mjs` `APP_ENV=production`, no mail: demo login and recovery stay closed | 12/12 |
| `c10/gen-constants.php --check` | equal to Laravel |
| `c10/mutate.mjs` | 309 mutants (55 new for the platform routes and `/app`, run now: 53 killed; 2 not killed, with a written reason: no `/app` button has an action rule today, and the bell address of platform sales is only in page props, which Node does not serve to them yet), 0 surviving without a written reason. Not one run: the parts whose code or scenarios did not change were last run on 2026-12-23/24 before the merges; the 58 of recovery, reset, restore and the new bell sources were run now |

Measured after merging C4 and C16, against the fixed Laravel (§6). The suites were run split over isolated slots (`--shard=i/n`); the sums are of complete runs. **`c10/run.sh` end to end and the full `run-all.sh` were not repeated after today's work (owner: targeted tests only)**; `t4c` 28/28 and `manifest` were. Before it, on the morning of 2026-12-24: `c10/run.sh` end to end in one slot, at `b61dc8e2e`: **exit 0**, every step above with the same numbers (about 45 minutes). `run-all.sh`, one full run in one slot at the same commit (56 minutes): **exit 1, one step red.**

| Step | Result |
|---|---|
| t4 71 · t4b 85 · **t4c 28/28 (switch off)** · t2 · t3 · t3b · t3c · t3d · t5-0 · t5a · t5b · t5lang · auto-fn · auto-scn · manifest | PASS |
| t12 | skipped by the script (runs only in its own slot) |
| auto-get | **FAIL**: 19,697 requests, 1,188 differences, none on a C10 route. 17 workbook/CSV export routes (file bytes) and `reports/orders` (status list): C2, the same families as in the integration report. `/admin/products/{id}`: 28 answers 501, see §7 |

Two earlier `run-all` attempts do not count: one ran with a hook that removed T4's branches screen (t4, t4b, t4c red; hook corrected), one while PostgreSQL was stopped by my own clean-up command.

## 3. In progress · Next
**Platform routes (2026-12-24, owner's approval in this session; the CLAIMS board still names L-T12):** `/super-admin/notifications/*` (8), `/super-admin/crm/notifications/*` (8), `/super-admin/search`, `/super-admin/language`, `/super-admin/crm/language`, `/app`: registered and equal to Laravel (§2). After this change the merchant bell, the dashboard page, guards and handover were run whole; of panel and auth only the parts it can reach (115/115 and 24/24). `run-all.sh` was not repeated.

Nothing in progress. See §0.

## 4. Not complete / debt
- Bell: the three missing sources are now ported (own WhatsApp number, links sent by the team, till printers). The till alerts stay behind `POS_TILL_HEALTH_BELL`, off by default as in Laravel.
- Archives on a storage disk other than `local`: named 501.
- Off-site copy of a backup is not ported (owner: no external backup service): the backup is made, the log records `offsite=false`.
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
### Security: fixed on a branch, waiting for the owner's approval to merge
Ordered by the owner on 2026-12-24. **Laravel: `origin/fix/account-recovery-and-restore`** (head `219e9063b`, on main `768068b8e`), **draft PR [abaadapp/abaad.saas#481](https://github.com/abaadapp/abaad.Saas/pull/481)**; nothing merged into main or deployed. **Node: the same fixes on this branch**, compared with the fixed Laravel (`c10/laravel-fix.patch` is applied to the test copy of `laravel-ref` until main contains the fix).

| # | Problem | Fix | Test that fails on main and passes on the branch |
|---|---|---|---|
| 1 | Recovery told which accounts exist: only a real account was sent on to the code screen, with its masked mailbox; mail went out inside the request (time, and 500 on a mail failure) | Every name gets the same door (`RecoveryDoor`): same redirect, screen, refusals, waiting times and expiry. Lookup and mail run after the answer has been sent. No mailbox on the screen | `RecoveryNeverSaysWhichAccountsExistTest` (5; four fail on main, the fifth proves the owner still gets in) |
| 2 | A reset by link left the user's other sessions open | Both ways to reset use `UserSessions::end` (all sessions, "remember me", and support sessions of a platform admin) | `AResetLinkEndsEveryOpenSessionTest` (3; two fail on main) |
| 3 | The limit of five tries could be passed by requests arriving together | Asking and counting are one SQL statement; a right code opens once; one resend per waiting time | `ARecoveryCodeIsTriedFiveTimesTest` (3) and, with 12 real processes on PostgreSQL, `ARecoveryCodeIsTriedFiveTimesWhateverArrivesTogetherTest` |
| 4 | A restore encoded `users.permissions` twice, so a restricted employee got the whole of his role | `App\Casts\PermissionList` decodes a list encoded more than once, on reading and on writing | `ARestoreKeepsEachEmployeesPermissionsTest` (7; six fail on main) |
| 4b | Found while fixing 4: `permissions_known` was not restored, so an employee recreated from a backup could inherit actions withheld from him | It is restored with the list | same file |

Compatibility: old backups need no conversion, including those taken after a damaging restore. An employee already damaged reads as he was before, **without a migration and without writing to the database**: after the deploy a restricted employee who had gained access loses it again. A list that cannot be understood opens nothing. "No list" (role defaults) and "empty list" stay different.

Behaviour the owner will notice: the code screen no longer shows the masked mailbox; the text says "if this account has a verified recovery email". Recovery attempts open during the deploy must be started again.

Tests run on the Laravel branch: the 19 new ones on SQLite and PostgreSQL, 218 existing test files that touch these parts (3,637 tests, all pass; three expectations changed on purpose), 69 front-end tests, type check. After merging the newest main: 129 tests of these parts again, on SQLite and on PostgreSQL, all pass. 

**The whole Laravel suite ran in CI on `219e9063b` (2026-12-24): all 26 checks pass.** SQLite: 14,694 tests, 0 failures, 363 skipped. PostgreSQL: 14,694 tests, 0 failures, 6 skipped. Front end: 1,515 and 1,486 tests pass. `phpunit --list-tests` gives the same 14,694.
`EveryMerchantStillEntersWorksAndRestoresTest` (8) covers three kinds of existing merchant and one who signed up by himself: owner and employees sign in, keep the same permissions before and after a restore, and recover their passwords.
The first CI run (`32884b2da`) failed in `sqlite-shards (0)`. Cause, reproduced on main as well: `AnImportedFileIsReadAsDataNeverRunTest` set a 30-second limit on the PHPUnit process and never lifted it, so the process died inside other test files. The branch lifts it after the read (`219e9063b`, one test file).

### Other
In `docs/LARAVEL-DIFFERENCES.md` C10-1…C10-9: shared unnamed throttle counter (10 live-stamp reads make the first archive or addon request 429), support ticket number race gives 500, `identity_confirmed_at` moves 4 hours after a restore, a race can open two cycles of one bell task, an expired session can be lost while it is renewed.

## 7. Needs from others / questions
- **Session layer is stable and importable** (C5 and others): `server/app/shell/{store,cookies,web}.ts`. `web(handler)` takes only the handler; the middleware chain comes from the manifest by route name. Changes will be announced here.
- **C16 — done here, for your information:** the bell's WhatsApp news is in `shell/whatsapp_news.ts`, on top of your generated `WhatsAppSender.problems/say/paramsOf` and `WhatsAppConnection.kind`. Please keep these in the generator's roots. T12/C12: `senderNews(limit, null, ['merchant', 'abaad'], …)` and `linkedByLink(limit, null)` give the platform bell what `t12/panel_props.ts` still refuses with 501.
- **C4 — the exports you asked for are ready.** `shell/recovery.ts`: `openChallenge(user, token, ip)`, `issueOtp(challengeId, purpose, target)` (returns the code; sending it, and telling the user when mail fails, stays with the caller) and `checkOtp(otp, code)`. `shell/archives.ts`: `withheld(w, path)` and `flag(key)`. `allNotifications` takes `BellReader` instead of the whole `Web`, so the cast in `settings_page.ts` can go; it also needs `http` (with its `logger`): without it a failure while reading the WhatsApp number becomes a TypeError on the settings page. Please drop the copy of the code check in `settings/recovery_email.ts`: `select … usable` and then `attempts + 1` lets requests that arrive together pass the limit of five (problem 3 of §6; the fixed Laravel uses the same `RecoveryOtp::check` for that page).
- **C4 — `permissionList`** in `settings/permissions.ts` (`manualList`), as the fixed Laravel does: C4 answered that it will adopt it when the Laravel fix is in main, because its reading equals main today. C10 agrees. Until then a damaged list reads differently in C10's pages and in C4's. The same holds for `t4/permissions.ts` (L-T5B).
- L-T5B: `csrfOk` in `server/app/t4` does not accept `Sec-Fetch-Site: same-origin` as Laravel does. **Closed by C13, 2026-12-26:** 567 write routes answered 419 where Laravel passes; `c13/same_origin.mjs`, 623 routes, 0 different.
- C4 — **traced: "cookie order for a guest PUT" (183/184).** The scenario asked `/profile`, which is C4's route. Both cookies are sent, but in Node the session cookie comes before `XSRF-TOKEN`; Laravel sends them the other way round. C10's own PUT routes send them in Laravel's order (checked by direct requests); the scenario now asks `/admin/subscription/addons/1/renews`. Browsers do not care about the order; it is C4's to decide.
- **Traced: one backup file in a throttled series (45/46).** The file name has one-second resolution (`BackupService.php:323`), so two backups made in the same second overwrite each other, in Laravel and in Node. The number of files left after six quick backups is timing, not behaviour. The scenario now compares the last file, which contains the traces of all earlier ones; all other backup scenarios still compare every file.
- **Traced: `session/expired` with the systems alternating.** Laravel's own behaviour, not Node's: the session sweep (2 of 100 requests) can delete an expired row inside the request that is renewing it, and the new session is lost (LARAVEL-DIFFERENCES C10-8). Proven on a test copy with the lottery at 1/1: the same difference every time. The runner now recognises the sweep, says so in its output and repeats that side; a session lost every time still fails.
- **Device times in a downloaded backup: not reproduced** (46/46 in every run since). A cause was found in the comparator: it folds recent times to "n minutes ago", each side with its own clock, so an identical time on a folding edge looked different; shown with two clocks 60 ms apart. Both sides now share one clock. Please report it again if it returns, with the printed difference.
- `setup` with a setting stored twice: fixed as in Laravel (`Vat::enabled` reads the first row, the steps read the last), with a scenario and a mutant.
- C14 / L-T5B: `/admin/products/{id}` (T5A's page) answers 501 when the session has a display currency ("display currency chosen in the session"). `auto-get` reaches it now because `/admin/currency/{code}/switch` works in Node.
- C2: `METRIC` in `reports/dashboard_page.ts` is private; please export it so that the bell's custom alerts can drop `metricValue` in `shell/alert_metrics.ts`.
- T4 owner: `resume()` in `t4_controller.ts` redirects with the original query string appended after `to=…` (`…?to=%2Fadmin%2Fhelp%3Fpage%3D2&page=2`), because the redirect forwards the query. `to` itself is right, so the user lands correctly.
- **Done — the platform bell line in `t12/panel_props.ts`** was put in by C13.
- **T12 — session layer of the platform pages (seen while testing the line above, not changed):** the two cookies are sent in the other order than Laravel, and `inertia.clear_history` stays in the session after the first page, where Laravel removes it. Harmless to look at, but every later page keeps clearing the browser's history state. `shell/web.ts` shows how it is taken out (`session.pull`).
- **C2 — small request:** `/app` takes today's cards from `snapshot({ range: 'today' })`, so nothing is copied, but it also computes profit, expenses and the chart, which `/app` does not show. Exporting `cards` from `reports/dashboard.ts` would let it ask for less.
- **C5 — one copy of the shared classes (coordinator's decision 3): accepted, C5 is merging this branch and making the change in its own files (2026-12-24).** `shell/rate_limiter.ts` replaces `pos/support/throttle.ts`; `shell/pos_terminal.ts` exports `deviceFromCookies(cookies)`, with the signature of C5's `currentDevice`, and `deviceOf(value)`. The till-only parts (`previousDevice`, `touch`, `worksAt`, `supportBranchId`, `bindCookie`, `activate`) stay in C5. The same limiter exists twice more: `orders/support/throttle.ts` (C8) and `website/throttle.ts` (C9).
- **C13 — bell `source/custom` (round 5):** that round ran on older code. On this head `source/custom` passes for both users, and the whole bell 172/172. If it fails again in the merged tree, please send the printed difference.
- **For whoever runs Node in production:** `bcryptjs` blocks its process for about 350 ms per password, so logins queue behind each other. Run several processes, or approve a native `bcrypt` package. Laravel has one process per request and does not have this.
- Decision for the owner: merge `fix/account-recovery-and-restore` into main (§6).

## 8. Hooks needed in shared files
None. All of them are in `migration/integration`. `c10/hooks.py` now only applies the four Laravel fixes to a test copy of `laravel-ref`; `c10/servers.sh` starts both servers with mail to 127.0.0.1, `QUEUE_CONNECTION=database` and `C10_NODE_ENDS_SESSIONS=1`, which the suites need.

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
| `Demo::buildNotifications` (platform manager and sales), `CrmWebsiteInquiries::unreadLeads` | `shell/platform_bell.ts`, `shell/platform_feed.ts` | platform, mutants |
| `SearchController::super`, `LanguageController::update`, `CheckRole` | `shell/search.ts`, `shell/auth.ts`, `shell/web.ts` | platform, matrix |
| `DashboardController::app`, `Demo::todayCards` (on C2's figures) | `shell/app_home.ts` | money |
| `AlertMetrics`, dormant customers | `shell/alert_metrics.ts` | money, bell |
| `DashboardController::{admin,dismissPhoneReview}` (numbers: C2's `dashboardPage`, no copy; phone review: C8's `reviewIds`) | `shell/dashboard.ts`, `shell/pages.ts` | money, panel |
| `Support` (merchant side), `HelpController`, `SupportAttachmentController` | `shell/help.ts`, `shell/download.ts` | panel |
| `Archives` periods and labels, `BusinessArchiveController` | `shell/archives.ts` | panel |
| Subscription addons page, purchase, renewal; product addon switch | `shell/addons.ts` | panel |
| `RecoveryDoor`, `PermissionList` (cast), `UserSessions::end` for any account | `shell/recovery_door.ts`, `shell/permission_list.ts`, `shell/user_sessions.ts` | auth, quiet, backup, vectors, mutants |
| `WhatsAppSender::bell`, `WhatsAppClientLinks::recent` (on C16's classes), `TillHealth::bellItems` (on C4's `assess`) | `shell/whatsapp_news.ts`, `shell/bell.ts` | bell, mutants |
| `BackupService`, backup cipher, tenant tables | `shell/backup*.ts`, `shell/tenant_tables.ts` | backup, vectors |
| Setup, goals, currency, live stamp, search | `shell/pages.ts`, `shell/search.ts` | panel |

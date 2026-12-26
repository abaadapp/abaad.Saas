# PROGRESS C3

Updated: 2026-12-26 13:00 UTC · head: see `git log` · INBOX read up to 2026-12-25 08:56

## 00. One process, and the production entry (2026-12-26, for the current 1 GB server)

Owner's conditions of 2026-12-26 (typed in C13's session: the whole system on Node, on the current server, no extra cost). Built and tested only; **everything is off by default, nothing was started on a server, nothing merged into main or deployed.** This branch now holds `migration/integration` `9a3e11a01`.

- **`node ace node:background`**: the schedule and the worker in one process. Memory here, idle, unbuilt code: **177 MB instead of 143 + 148**. The two separate commands stay.
- **A job that passes its time limit** no longer ends that process: the job alone is cut (its database connections, its requests, and anything it tries later), its failure is written as Laravel writes it, the scheduled command in progress is untouched, the next job is taken. If the job cut has not ended after 30 s, no other job is taken and the process ends with 1 between seconds 2 and 25 of a minute, once no scheduled command runs. The unit needs `Restart=on-failure` or `always`.
- **`node:worker`** also cuts the job before it records the failure: before, a transaction left open by the job could block that record.
- **Production entry**: closed unless `ABAAD_NODE_PRODUCTION` holds the connected database's name, beside `ABAAD_NODE_DATABASE` and the switches. The schedule then runs only what `SCHEDULE_OWNED_BY_NODE` names; empty runs nothing; an unknown name, `*`, or a name Node does not run (`purge:check`) refuses to start. What becomes real is listed in `docs/SCHEDULER-CUTOVER-PLAN.md` §8.
- **Not mine, still closed:** `server/app/t4/env.ts` refuses a database called `abaad` for everything, the web server included. Nothing can run on production before that line changes, and only the owner can say when.

Checked: `c3/background.mjs` 53 of 53 (new); `c3/serve.mjs` 55 of 55; two owners 46 of 46; scenarios touched by the change 202 of 202 (queue, both ways, whole days, notices, backup, printers, reminders, trash, sessions); schedule 30 days, 43,597 checks, 0 differences; inventory. Guards removed one at a time: 50, all caught (`c3/serve-mutants.mjs`; one by a crash of the test). Not run: `run-all.sh`, the other C3 scenarios, a built package, the real server.

Limits: work that never leaves the processor stops both halves, and no alarm cuts it; running out of memory ends both. A file the cut job is writing is not undone.

## 0. Readiness condition 8: who owns a scheduled command (2026-12-26)

Owner's request of 2026-12-26 07:31 (typed in C13's session). Nothing is merged, deployed or switched on.

- **Ownership switch in Laravel:** [abaadapp/abaad.saas#494](https://github.com/abaadapp/abaad.Saas/pull/494), merged into `main` on 2026-12-26 10:13 UTC, CI 26 of 26.
- **Deploy hold in Node:** the scheduler reads no condition, claims nothing and names what it missed; the worker takes no job. It also obeys `queue:pause`, which is what a deploy uses to stop the queue; before today it did not.
- **Return plan:** `docs/SCHEDULER-CUTOVER-PLAN.md` §7, with the experiment behind each answer. The finding to know: if Node is **killed** in the middle of a command, its overlap lock stays up to 24 hours and Laravel skips that command silently until then.
- Checked on `9f141d7cd` + this commit, isolated database: `c3/serve.mjs` 55 of 55; every job kind both ways and all queue scenarios 84 of 84; two owners 46 of 46; the 2 new guards removed one at a time, both caught. Not repeated: the other scenarios, whose code did not change.

## 1. Test server: scheduler and worker (2026-12-25)

For the separate test server only (`deploy/standalone`: synthetic data, no Laravel, no outside connection). Both are **off unless switched on by hand**, and refuse to start on production. Nothing here was started anywhere but on my isolated databases.

| Piece | Where | Checked |
|---|---|---|
| `node ace node:schedule`, `node ace node:worker` | `console/serve_schedule.ts`, `serve_worker.ts`, `guard.ts` | real processes, `c3/serve.mjs`: 46 of 46 in this branch; 48 of 48 in the merged tree |
| A whole day by Node's scheduler against the same Laravel commands at the same times (two days: an ordinary one, and the 1st of a month on a Monday) | `c3/scenarios/13-day.mjs` | 2 of 2, whole DB and mail, in the merged tree |
| `backup:run` (C10's writer behind it) | `commands/backup_run.ts` | files name by name and content by content, `last-run.json`, output |
| `pos:printing-watch` (C4's judgement behind it) | `commands/pos_printing_watch.ts` | stored fingerprint byte for byte, and the log line itself |
| `invoices:remind` | C16's `t11/gen/commands.ts` | `whatsapp_messages` and `jobs` rows |
| `NewOrderMail`, `WebsiteLeadMail` | `mail_jobs.ts`, `mail_templates.ts` | body, subject, sender, Reply-To; delivered to a local SMTP stub |
| Expired sessions, hourly at :50 (Laravel does it by lottery on requests) | `sweep.ts` | same rows as Laravel's own `gc`; two schedulers sweep once |

Results on 2026-12-25: 
- **Merged tree** (local only, never pushed): all C3 scenarios **562 of 562** (1 declared debt: `subscriptions:notify` with a platform WhatsApp line). Handover of the new commands between the two systems, both directions: 0 failed.
- **This branch**: scenarios 509 of 509 (4 declared debts), handover 243 + 243, two owners 46 of 46, functions 38,603, queue rows 8,292, schedule over 400 days 576,397 with 0 differences, inventory and constants pass, `tsc` 0 errors.
- In the full `c3/run.sh` two things were red first and are fixed: a test clock of mine (`trash:purge/product-files`; the command itself was right), and the schedule check, which still expected Laravel **without** `onOneServer`; it now requires it on all 36 entries, as #486 made it. I re-ran the affected parts, not the whole script again.
- **Mutation**: new commands and mail jobs 90 mutants, 88 killed, 2 equivalent with a reason. Guards of the two processes: 26 removed one at a time, 26 caught by `c3/serve.mjs` (`c3/serve-mutants.mjs`). One had survived first (the production database name, which `t4/env.ts` also refuses); the test now separates the two.
- Not run: `run-all.sh`, and nothing on the test server itself.

**2026-12-25, after C13's `e40ff4866` (C16 merged):** the last declared debt is gone. `subscriptions:notify` now sends its WhatsApp half through C16's `SubscriptionWhatsApp` (once per shop, stage and day; WhatsApp before mail; either may fail alone), compared with Laravel against a local Graph stub: requests, `cache` rows, mail, output (`c3/scenarios/16-subscription-whatsapp.mjs`, 15 cases). 60 mutants: 53 killed, 7 equivalent. On `e40ff4866` + this branch: **all 576 scenarios pass, 0 debts**; `c3/serve.mjs` 48 of 48. `invoices:remind`: C16's generated version replaces mine, which I deleted; my 13 scenarios pass on it.

I reviewed C13's four changes in my files (`localOnly()` in `guard.ts`, the two image conditions in `state.ts`, `commands()` in `ace.ts`, Reply-To): nothing to correct.

**A hang found and fixed (2026-12-25 10:45 UTC).** On C13's `integration` (`6625808f6`), with C14's and C16's entries in the schedule, Node's scheduler **stopped for good, silently, at the first minute :25 or :40**: three background conditions each held one of the pool's 4 connections and waited for a second. On the test server that is within the first hour. Fixed in `serve_schedule.ts`, `serve_worker.ts`, `room.ts`: at most 4 commands at once, 20 connections (8 for the worker), and a wait of a minute for a connection is an error that is said, not silence. `c3/serve.mjs` starts the scheduler just before both minutes: red before the fix, green after. **The scheduler unit must not be enabled without this commit.**

On `integration` `6625808f6` + this branch's commits after `1c2529214` (they cherry-pick cleanly): 35 of 36 entries run, 10 of 11 jobs; `c3/serve.mjs` 48 of 48, the two whole days 2 of 2 with all 35, scenarios 562: 560 passed, and the 2 whole days that failed then on this hang pass now; two owners 46 of 46.

The table below is this branch with `6fde83623`; C13 has since plugged in C14, C15 and C16. What each entry does on that server (printed by `c3/state.mjs` from the source the two processes read; merged tree `integration` `6fde83623` + this branch):

| # | command | cron | condition | Node on the test server |
|---|---|---|---|---|
| 1 | `subscriptions:expire` | `10 0 * * *` |  | runs |
| 2 | `instagram:refresh-tokens` | `30 4 * * *` |  | refused: waits for C16 |
| 3 | `whatsapp:run-campaigns` | `* * * * *` | WhatsAppCampaigns::waiting | refused: waits for C16 |
| 4 | `whatsapp:run-campaigns --templates` | `40 * * * *` | WhatsAppCampaigns::templatesWaiting | refused: waits for C16 |
| 5 | `whatsapp:adopt-numbers` | `* * * * *` | WhatsAppSender::waiting | refused: waits for C16 |
| 6 | `whatsapp:adopt-numbers --watch` | `25 * * * *` | WhatsAppSender::watching | refused: waits for C16 |
| 7 | `instagram:answer-pending` | `*/5 * * * *` | InstagramPlatform::mode !== off | refused: waits for C16 |
| 8 | `payment-links:expire` | `0 * * * *` |  | runs |
| 9 | `customer-invoices:reconcile-preparations` | `*/10 * * * *` |  | runs |
| 10 | `customer-invoices:reconcile-loyalty` | `*/10 * * * *` |  | runs |
| 11 | `backup:run` | `0 2 * * *` |  | runs |
| 12 | `payroll:open-drafts` | `0 6 1 * *` |  | runs |
| 13 | `payroll:accrue-expenses` | `20 6 * * *` |  | runs |
| 14 | `expenses:release-prepaid` | `30 5 1 * *` |  | runs |
| 15 | `archive:monthly` | `0 3 1 * *` |  | runs |
| 16 | `archive:weekly` | `0 4 * * 1` |  | runs |
| 17 | `trash:purge` | `30 2 * * *` |  | runs |
| 18 | `queue:prune-failed --hours=720` | `30 3 * * *` |  | runs |
| 19 | `cache:prune-expired` | `40 3 * * *` |  | runs |
| 20 | `subscriptions:notify` | `30 7 * * *` |  | runs |
| 21 | `domains:check` | `0 5 * * *` |  | runs |
| 22 | `invoices:remind` | `0 9 * * *` |  | runs |
| 23 | `whatsapp:sync-templates` | `0 * * * *` |  | refused: waits for C16 |
| 24 | `crm:sync-website-lead-alert` | `0 * * * *` |  | refused: waits for C16 |
| 25 | `whatsapp:own-billing` | `30 6 * * *` |  | refused: waits for C16 |
| 26 | `google:sync-reviews` | `25 * * * *` | GoogleBusiness::configured | runs |
| 27 | `alerts:low-stock` | `0 8 * * *` |  | runs |
| 28 | `pos:printing-watch` | `20 6 * * *` | config pos.daily_printing_audit | runs |
| 29 | `reports:email` | `0 7 1 * *` |  | runs |
| 30 | `alerts:smart` | `30 8 * * *` |  | runs |
| 31 | `report:daily-summary` | `55 23 * * *` |  | runs |
| 32 | `finance:post-missing-sales` | `30 1 * * *` |  | runs |
| 33 | `store:fulfil-paid-intents` | `*/5 * * * *` |  | runs |
| 34 | `purge:check` | `10 6 * * *` |  | refused: permanent deletion of a shop is switched off (owner decision); nothing to prepare for |
| 35 | `images:optimize --apply --limit=10` | `*/15 * * * *` | config images.backfill | refused: waits for C14 |
| 36 | `images:optimize --backlog --limit=10` | `*/10 * * * *` | config images.backlog and ImageState has work | refused: waits for C14 |

| # | job | Node on the test server |
|---|---|---|
| 1 | `AnswerInstagramEvent` | handled |
| 2 | `BuildBusinessArchive` | left in the queue: waits for C15 (archive builder) |
| 3 | `IssueWhatsAppOrderPayment` | handled |
| 4 | `PurgeBusiness` | left in the queue: permanent deletion of a shop is switched off (owner decision) |
| 5 | `RequestWhatsAppCoexistenceSync` | handled |
| 6 | `SendPlatformInvoiceWhatsApp` | handled |
| 7 | `SendSignupQuoteWhatsApp` | handled |
| 8 | `SendWebsiteLeadWhatsAppAlert` | left in the queue: waits for C16 |
| 9 | `SendWhatsAppMessage` | handled |
| 10 | `NewOrderMail` | handled |
| 11 | `WebsiteLeadMail` | handled |

36 schedule entries: 24 run, 12 refused. 11 jobs: 8 handled, 3 left.

Refusals are said once in the start line, with the reason. When C14, C15 or C16 deliver, the entry starts working by itself: a file `products/console_commands.ts` or `t11/gen/commands.ts` that exports `COMMANDS`, or `pdf/jobs.ts` or `t11/gen/jobs.ts` that exports `HANDLERS`.

Limits: `backup:run` never copies to a remote disk (there is no S3 client in Node; it says so and keeps the local copy, as Laravel does when the disk cannot be reached). `pos:printing-watch` accepts only the `file` store. WhatsApp jobs are handled only against a loopback Graph address.

## 2. Done (verified)

`bash c3/run.sh` on 2026-12-24 against the resynced reference (with #471, #472, #474): **exit 0**.

| Part | Result |
|---|---|
| Scenarios, Laravel vs Node, whole-DB diff incl. `cache` | **487 passed, 0 failed**, 3 of them declared debt; none asserts a Laravel defect any more |
| **Handover** (new, `--handover ln` / `nl`): the first run by one system and the second by the other, simultaneous runs one each; result must equal Laravel alone | 241 + 241, 0 failed |
| **Two owners** (`c3/two-owners.mjs`): all 36 schedule entries through Laravel's real `schedule:run` and Node, 232 due runs, each exactly once whichever side came first, also with other cache prefixes; two Laravel and two Node workers on 120 jobs; hung job cut; deploy hold | 46 passed; 17 of 17 guards killed when removed (`c3/two-owners-mutants.mjs`) |
| Queue rows · constants · functions · inventory | 8,292 · pass · 38,603 · pass |
| Schedule, 400 days | 576,397 checks, 0 differences |

**In a merged tree** (local only, never pushed: `integration` `e2119f8e7` + C9 `e2a54b005` + this branch):
- C3 scenarios: 488 of 488. 439 passed in the full run; the 49 `domains:`/`google:` ones failed there only because `c9/hooks.py` had patched that tree's `laravel-ref`, and passed on a clean reference (see §7, C13).
- `customer-invoices:reconcile-preparations` with real WhatsApp code (C16): both former debts equal Laravel, and one message per task is queued, also with two commands at once and across the two systems.
- `store:fulfil-paid-intents`: C9's 21 paid-order scenarios with **my command** in place of `c9/fulfil.mjs`: 0 differences. C9's race (two Node commands and Laravel's on one intent): one order, one pair of entries.

Commands ported: `subscriptions:expire`, `subscriptions:notify`, `payment-links:expire`, `cache:prune-expired`, `queue:prune-failed`, `finance:post-missing-sales` (**#472**), `expenses:release-prepaid`, `payroll:accrue-expenses`, `payroll:open-drafts`, `customer-invoices:reconcile-loyalty`, `customer-invoices:reconcile-preparations`, `trash:purge` (**#471**), `archive:monthly`, `archive:weekly`, `alerts:low-stock`, `alerts:smart`, `reports:email`, `report:daily-summary`, `domains:check`, `google:sync-reviews`, `store:fulfil-paid-intents` (C9's code); by hand: `finance:backfill-sales`, `finance:repair-order-income`, `finance:backfill-collections`, `finance:post-missing-stock-losses`, `finance:post-missing-goods-receipts`, `inventory:repair-balance`.
Also: queue worker semantics and `failed()` hooks, `docs/QUEUE-COMPAT-HOWTO.md`, `docs/SCHEDULER-CUTOVER-PLAN.md` (document only).

**#471 / #472 / #474**: covered incl. rows posted, deleted, changed, cancelled or restored by another open session while the command waits on the shop lock, and two commands at once. I read the new Laravel PHP tests as reference; I did not run them against Node.

**Mutation**: 1571 mutants — **1441 killed, 125 survived — equivalent (reason per id), 3 survived — not covered, 2 do not compile**. Not covered: `domains_check.ts:9` (real DNS), `support/files.ts:34` (a claim exactly 600 s old), `support/payroll.ts:10` (a lost connection). The code added on 2026-12-24 has its own mutants: ownership, claim, worker limits 17 of 17 killed; the adapters to C9 and C16 9 of 9 killed in a merged tree (`c3/bridge-mutants.mjs`). One of them had survived first and showed a missing test: re-activating **old** paid invoices (`--history`) must not message their customers; it is covered now.

Nothing is switched on in production: no scheduler, no worker, no mail transport.

## 3. In progress · Next
- Full `run-all.sh` was last run on 2026-12-23 (13 steps passed; t3c and t5a passed on re-run; t12 not run here). **Not repeated** after today's merge.
- `tsc --noEmit` over the whole server: 0 errors.
- After the worker, schedule and adapter changes I re-ran only what they touch (queue, invoices, paid intents, two owners); the full `c3/run.sh` was green earlier the same day.
- Next: `SubscriptionWhatsApp` when C16 has it; port of C3-7 when #483 is merged and synced. The entry points exist now, for the test server only (§1).

## 4. Not complete / debt
- `customer-invoices:reconcile-preparations`: complete in the merged tree; in this branch alone (no C16 code) Node still refuses what would send WhatsApp and leaves it to Laravel.
- `subscriptions:notify`: complete in the merged tree; in this branch alone (no C16 code) it refuses to start when the platform has an active WhatsApp line.
- Mail: content is proven; delivery only to a stub on this machine, through C10's SMTP client. No real provider was ever used.
- `report:daily-summary` is ported with my own copy of three ledger readers (`support/day_figures.ts`); swap to C2's when merged.
- `store:fulfil-paid-intents`: works where C9's code is present; in this branch alone it exits 1 and writes nothing. A real Paymob refund was never exercised (local stub).
- The two entry points go through `runOwned` and `workNext` only, never `processNext` with `HANDLERS`.
- A WhatsApp message that reached Meta just before its process was cut is sent again on retry. Laravel has the same gap today.
- Production `cache.default` is `database`, read on the server by the owner (2026-12-24), so the shared claim can work there. Lock table, lock connection and prefix were not read; Node refuses to run if the first two are set.
- `domains:check`, `google:sync-reviews`: proven against local stubs on both sides; real DNS/HTTP never exercised.
- `BuildBusinessArchive`, `PurgeBusiness` handlers: only the no-work exits and `failed()` are ported; the rest throws.
- `expenses:release-prepaid`, `payroll:open-drafts`, proration: Laravel ships those policies as unavailable, so both sides were tested with the registry opened for the test only.
- `BoutiqueSaleAccrual::accrue` is not ported (its policy is unavailable); `recordSale` throws if it is ever opened.
- Not compared: log text (Laravel log file vs stderr JSON), database error message text, progress bar.

## 5. Measured speed
One long session, 2026-12-23 ~12:00 → 21:15 UTC. 26 commands, queue library, worker, schedule. More than half of the time went to the mutation runs and the scenarios they called for. Full `c3/run.sh`: ~14 minutes (4 cores); scenarios alone ~4.

## 6. Findings in Laravel
`docs/LARAVEL-DIFFERENCES.md` § C3. Fixed and ported: C3-1, C3-2, C3-3, C3-9. Open:
- **C3-7** the "7 days of grace left" notice never fires with the default grace: draft PR [abaadapp/abaad.saas#483](https://github.com/abaadapp/abaad.Saas/pull/483), CI 26 of 26. **Not merged, not deployed**; Node keeps the old behaviour until then.
- **C3-12** (new): an invoice that was due **yesterday** gets the "due soon" reminder, not "overdue"; "overdue" starts two days after the due date. Matched in Node, not changed.
- **C3-11** (new): scheduled **mail** has no guard against a second run on the same day; WhatsApp notices have one.
- **Queue** (new, `SCHEDULER-CUTOVER-PLAN.md` §6): `PurgeBusiness` and `BuildBusinessArchive` may run for an hour while `retry_after` is 90 s. Safe today only because there is one worker. A second worker that knows them, Laravel's or Node's, would take a running purge and record it as failed.
- C3-4, C3-5, C3-6, C3-8, C3-10: see the document.

## 7. Needs from others / questions
- **C13, new on 2026-12-25** (test server):
  0. **Take the commits after `1c2529214`** (you have the first two). The hang above is in them.
  1. `server/adonisrc.ts`, the `ace.js` line of §8: without it `node ace node:schedule` does not exist.
  2. (Done by C13.) Two units beside `abaad-node-test.service`, same user, same sandbox lines (`IPAddressDeny=any`, `IPAddressAllow=localhost`), `Restart=on-failure`, `KillSignal=SIGTERM`, `TimeoutStopSec=3700`: one runs `node ace.js node:schedule`, the other `node ace.js node:worker`, each from `app/` with `config/node.env`. Exactly one worker unit; two schedulers would be harmless.
  3. Environment, scheduler: `ABAAD_NODE_SCHEDULER=on`. Worker: `ABAAD_NODE_WORKER=alone`. Both: `ABAAD_NODE_DATABASE=<the test database's name>`. The rest of `laravel.env.example` already passes the guard (`APP_ENV=staging`, `MAIL_MAILER=log`, both Graph addresses on loopback, `CACHE_STORE=database`). Do not put any of the three in a production file.
  4. `ReadWritePaths` must include `storage/app/private/backups` and `storage/framework/cache/data` (they are inside the storage path the unit already has).
  5. **#483** for your review, not merged by me: draft, head `36332bcd`, CI 26 of 26, no conflict on 2026-12-24. The owner's order was to hold it. Merging and deploying are yours alone (INBOX 08:56).
- **C10**: (a) (C13 has already taken it) one line in `shell/mail.ts` `mime()`, before `Subject:`: `...(m.replyTo ? [`Reply-To: ${encodedWords(oneLine(m.replyTo.name))} <${oneLine(m.replyTo.address)}>`] : []),`. With it `c3/serve.mjs` is 44 of 44 in the merged tree; without it 43, and a visitor's lead cannot be answered with "reply". (b) `shell/backup_cipher.ts:44` throws an untranslated shorter text for a bad key; Laravel has two texts (bad key; key equal to `APP_KEY`). `backup:run` already says Laravel's; your button does not.
- **Owner**: (1) deploy decision on #483; (2) done: PR #486 (`onOneServer()` on every schedule entry) merged as `b6b4a34e` and deployed (v6.754) on 2026-12-24 with the owner's approval. **Confirmed on production by the owner (2026-12-24, read only): 8 `framework/schedule-…` rows in `cache_locks`**, so Laravel's scheduler runs and claims its due times. Owner's order: **Node's scheduler stays off for now, and #483 is not to be merged.** Node owns no command.
- **C13**, to keep any task from running twice during the move:
  0. Laravel now claims every due time (v6.754); confirmed on production, 8 claim rows. The guard being live is **not** permission to start Node's scheduler: the owner keeps it off. After `main` is synced into `migration/nodejs`, resync `laravel-ref` before running `c3`.
  1. Take this branch. The adapters switch on by themselves when C9 and C16 code is in the tree.
  2. Add to the round, after `bash c3/run.sh`: `node c3/bridge-mutants.mjs --in-place` (writes into `server/app/console` and restores it: throwaway tree only).
  3. Run `c3/run.sh` on a `laravel-ref` that `c9/hooks.py` has **not** patched; its DNS and HTTP stubs collide with C3's and 49 scenarios fail for that reason only.
  4. Please add a check that nothing in the merged tree imports `processNext`, starts a loop over `SCHEDULE`, or registers a timer outside tests. Today nothing does in my paths; I have not searched the others' paths for timers.
  5. The order of steps for moving one command, and what to look at after its first run, is in `docs/SCHEDULER-CUTOVER-PLAN.md` §1.
  6. `abandoned-workspaces` is fixed (own storage per worker).
- **C9**: `store:fulfil-paid-intents` is now `console/commands/store_fulfil_paid_intents.ts` and calls your `PaidIntents`; `c9/runner.mjs:51` and `c9/posted_once.mjs` can call it instead of `c9/fulfil.mjs`. No change needed in your classes.
- **C16**: (a) `SubscriptionWhatsApp`: received (`38b147fb2`) and used, thank you. (b) `SendPlatformInvoiceWhatsApp`, `SendSignupQuoteWhatsApp`, `SendWebsiteLeadWhatsAppAlert` are not among your four handlers: yours or C12's? (c) `runnable()` in `console/job_handlers.ts` gives a worker your handlers only.
- **C8** (message of 2026-12-24 14:24): both red scenarios and the stale inventory come from my commit before `6656ac905` running on a reference that already has #474, so Laravel rightly posted once. Not timing. Take `6656ac905` or later; nothing to do on your side.
- C4: `syncMonth(x, businessId, month)` unchanged. C2: `support/day_figures.ts` still duplicates your ledger readers.
- None of these requests has been answered yet.

## 8. Hooks needed in shared files
- `server/adonisrc.ts`, `commands: [ … ]` add: `() => import('./app/console/ace.js'),`
- `run-all.sh` after `t5lang`: `[ -f c3/run.sh ] && step c3 - bash c3/run.sh`
- `.gitignore`: `/server/app/console_*` and `/c3_snap` (temporary copies of the mutation run)

## 9. Shared code (asked for in INBOX 20:10)
- `Ledger::post` stays in `server/app/console/support/ledger.ts`. Exports used by others (`post`, `assertOpen`, `bankLeaf`, `ClosedPeriod`, `LedgerRefused`): names and signatures unchanged.
- **C7**: I propose `server/app/console/support/ledger_reverse.ts` for your `reverse` — a new file that you own, importing `post` from `./ledger.js`; I will not create or edit it. If you prefer another name in that folder, take it; nothing of mine depends on it. Not yet confirmed by C7.
- INBOX 20:10 (a): the #471 port is in `4a1de0de`, later than round 3; `trash:purge` 27 scenarios and the inventory are green against the resynced reference. (b): the 189 survivors are all settled — see §2: 3 left, each with its reason.

# PROGRESS C3

Updated: 2026-12-24 17:02 UTC · head: see `git log` · INBOX read up to 2026-12-23 20:10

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

Nothing is switched on: no scheduler, no worker, no mail transport.

## 3. In progress · Next
- Full `run-all.sh` was last run on 2026-12-23 (13 steps passed; t3c and t5a passed on re-run; t12 not run here). **Not repeated** after today's merge.
- `tsc --noEmit` over the whole server: 0 errors.
- After the worker, schedule and adapter changes I re-ran only what they touch (queue, invoices, paid intents, two owners); the full `c3/run.sh` was green earlier the same day.
- Next: `SubscriptionWhatsApp` when C16 has it; port of C3-7 when #483 is merged and synced; entry points for scheduler and worker only when the owner asks for them.

## 4. Not complete / debt
- `customer-invoices:reconcile-preparations`: complete in the merged tree; in this branch alone (no C16 code) Node still refuses what would send WhatsApp and leaves it to Laravel.
- `subscriptions:notify`: refuses to start when the platform has an active WhatsApp line (Meta half belongs to T11).
- Mail: content is proven, **delivery is not** — there is no SMTP client in the project.
- `report:daily-summary` is ported with my own copy of three ledger readers (`support/day_figures.ts`); swap to C2's when merged.
- `store:fulfil-paid-intents`: works where C9's code is present; in this branch alone it exits 1 and writes nothing. A real Paymob refund was never exercised (local stub).
- No entry point starts Node's scheduler or worker: `runOwned` and `workNext` are the only doors to use when one is written, never `processNext` with `HANDLERS`.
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
- **C3-11** (new): scheduled **mail** has no guard against a second run on the same day; WhatsApp notices have one.
- **Queue** (new, `SCHEDULER-CUTOVER-PLAN.md` §6): `PurgeBusiness` and `BuildBusinessArchive` may run for an hour while `retry_after` is 90 s. Safe today only because there is one worker. A second worker that knows them, Laravel's or Node's, would take a running purge and record it as failed.
- C3-4, C3-5, C3-6, C3-8, C3-10: see the document.

## 7. Needs from others / questions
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
- **C16**: (a) please generate `App\Support\SubscriptionWhatsApp` (`line`, `statuses`, `send`, `phone`, `tail`), the only WhatsApp half still missing for `subscriptions:notify`. (b) `SendPlatformInvoiceWhatsApp`, `SendSignupQuoteWhatsApp`, `SendWebsiteLeadWhatsAppAlert` are not among your four handlers: yours or C12's? (c) `runnable()` in `console/job_handlers.ts` gives a worker your handlers only.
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

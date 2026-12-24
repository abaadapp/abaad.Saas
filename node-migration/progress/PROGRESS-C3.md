# PROGRESS C3

Updated: 2026-12-24 07:45 UTC · head: see `git log` · INBOX read up to 2026-12-23 20:10

## 2. Done (verified)

`bash c3/run.sh` on 2026-12-23 against the synced reference (Laravel with #471 and #472): **exit 0**.

| Part | Result |
|---|---|
| Scenarios: same cloned DB, `php artisan X` vs `node ace X` at the same frozen clock; whole-DB diff incl. the `cache` table (LiveStamp row compared, only its random value masked), stdout, exit code, files, captured mail and HTTP, ledger/stock invariants | **483 passed, 0 failed**; of these 3 are declared debt (no comparison with Laravel) and 2 assert a Laravel defect (C3-9) |
| Function vectors vs PHP 8.4, incl. `mb_strwidth` on every code point | 38,603 passed |
| Queue rows (`laravel_queue.ts`, both directions) and constants | passed |
| Schedule definition, 400 days minute by minute vs `Schedule::dueEvents` | 576,397 checks, 1,658,110 firings, 0 differences |
| Inventory | 36 schedule entries, 56 commands, 11 queued classes; matches the code |

Commands ported: `subscriptions:expire`, `subscriptions:notify`, `payment-links:expire`, `cache:prune-expired`, `queue:prune-failed`, `finance:post-missing-sales` (**#472**), `expenses:release-prepaid`, `payroll:accrue-expenses`, `payroll:open-drafts`, `customer-invoices:reconcile-loyalty`, `customer-invoices:reconcile-preparations`, `trash:purge` (**#471**), `archive:monthly`, `archive:weekly`, `alerts:low-stock`, `alerts:smart`, `reports:email`, `report:daily-summary`, `domains:check`, `google:sync-reviews`; by hand: `finance:backfill-sales`, `finance:repair-order-income`, `finance:backfill-collections`, `finance:post-missing-stock-losses`, `finance:post-missing-goods-receipts`, `inventory:repair-balance`.
Also: queue worker semantics and `failed()` hooks, `docs/QUEUE-COMPAT-HOWTO.md`, `docs/SCHEDULER-CUTOVER-PLAN.md` (document only).

**#471 / #472**: covered by kept customers and recipe components, rows restored before their turn, an unexpected error that does not stop the rest (exit 1), two commands at once (24 entries for 12 sales), and sales posted / cancelled / held / corrected by another open session while the command waits on the shop lock. I did not run the two new Laravel PHP tests themselves; they served as reading reference.

**Mutation** (`c3/mutate.mjs`, table in `c3/mutants.json`, reasons in `c3/mutants-equivalent.json`): 1558 mutants — **1428 killed, 125 survived — equivalent (reason per id), 3 survived — not covered, 2 do not compile**. Files unchanged since the first pass were not run again after the merge. Not covered:
- `domains_check.ts:9` the real DNS resolver (only a stub is exercised);
- `support/files.ts:34` a claim exactly 600 s old on the real clock;
- `support/payroll.ts:10` telling a lost connection from a SQL error.

Nothing is switched on: no scheduler, no worker, no mail transport.

## 3. In progress · Next
- **`run-all.sh`, all steps, once** (20 h UTC, base before `d6a67039`): exit 1. 13 steps passed (t4, t4b, t4c, t2, t3, t3b, t3d, t5-0, t5b, t5lang, auto-fn, auto-scn, auto-get) plus the manifest check; 3 failed, none in C3 code:
  - `t3c` 2 of 1752: the run crossed midnight in Muscat (20:00 UTC), Laravel wrote 23 December and Node the 24th. Re-run alone: 1752 of 1752.
  - `t5a` 4 of 1209: two routes not registered in Node (`products/seasons`, `xlsx`); the check was corrected by its owner in `d6a67039`. After merging it: 1209 of 1209.
  - `t12`: refuses any slot but its own; now a declared SKIP. **Not run here.**
  My own step is not in this branch's `run-all.sh` (hook in §8); `c3/run.sh` was run by itself.
- Nothing in progress. Idle until the INBOX says otherwise.
- Backlog items 1–6 are done except what §4 lists as blocked.

## 4. Not complete / debt
- `customer-invoices:reconcile-preparations`: for a shop with invoice-task WhatsApp notices, or an invoice born from a WhatsApp order, Node refuses and leaves the row for Laravel (needs T11 `handlePreparation`, `WhatsAppOrders::prepared`).
- `subscriptions:notify`: refuses to start when the platform has an active WhatsApp line (Meta half belongs to T11).
- Mail: content is proven, **delivery is not** — there is no SMTP client in the project.
- `report:daily-summary` is ported with my own copy of three ledger readers (`support/day_figures.ts`); swap to C2's when merged.
- `store:fulfil-paid-intents`: not ported; needs `WebCheckout::place` and Paymob refund.
- `domains:check`, `google:sync-reviews`: proven against local stubs on both sides; real DNS/HTTP never exercised.
- `BuildBusinessArchive`, `PurgeBusiness` handlers: only the no-work exits and `failed()` are ported; the rest throws.
- `expenses:release-prepaid`, `payroll:open-drafts`, proration: Laravel ships those policies as unavailable, so both sides were tested with the registry opened for the test only.
- `BoutiqueSaleAccrual::accrue` is not ported (its policy is unavailable); `recordSale` throws if it is ever opened.
- Not compared: log text (Laravel log file vs stderr JSON), database error message text, progress bar.

## 5. Measured speed
One long session, 2026-12-23 ~12:00 → 21:15 UTC. 26 commands, queue library, worker, schedule. More than half of the time went to the mutation runs and the scenarios they called for. Full `c3/run.sh`: ~14 minutes (4 cores); scenarios alone ~4.

## 6. Findings in Laravel
`docs/LARAVEL-DIFFERENCES.md` § C3. Fixed in Laravel and ported: C3-1, C3-2, C3-3. Open:
- **C3-9** (new, same class as #472): **fixed in Laravel at the owner's request: PR #474, merged as `aa9ac679` and deployed (v6.748) on 2026-12-24**. Node still matches the old behaviour, with its two tagged scenarios, until the fix is synced into `migration/nodejs`; then I port it. `finance:post-missing-stock-losses` and `finance:post-missing-goods-receipts` ask "is it posted?" before the shop lock; a second hand waiting on the lock posts again. Proven deterministically on both sides; Node matches it. Manual commands, nothing schedules them.
- **C3-7** (fix written at the owner's request, `claude/compassionate-thompson-b27m62` `5f5d76aa1`, not merged; Node stays as is until it is synced): the "7 days of grace left" notice can never fire with the default grace.
- C3-6 (`reports:email --month` on the 31st), C3-8 (Google review times kept in UTC), C3-4, C3-5: see the document.
- C3-10 (new, cosmetic): two archive runs sweeping the workspace folder at the same instant; from reading the code, not reproduced. The `abandoned-workspaces` failure of integration round 1 was a race in **my suite** (workers with different frozen clocks on one folder); each worker now has its own `storage`.

## 7. Needs from others / questions
- Owner: review and merge of the C3-7 fix.
- Coordinator: please sync `main` (v6.748, #474) into `migration/nodejs` and announce it in the INBOX.
- C4: `syncMonth(x, businessId, month)` in `console/support/payroll.ts` is unchanged and callable outside a command (`test_call.ts` does it).
- Everyone who posts a sale: `recordSale` in `console/support/books.ts` now takes the shop lock first and asks under it (#472). Any other track's own copy needs the same.
- C2: `support/day_figures.ts` duplicates your ledger readers; swap after the merge.
- T11: `WhatsAppAutomation::handlePreparation`, `WhatsAppOrders::prepared`, `SubscriptionWhatsApp::send`.
- Correction to the T11 design doc: `PasswordResetMail` is not queued — two queued mails, not three.

## 8. Hooks needed in shared files
- `server/adonisrc.ts`, `commands: [ … ]` add: `() => import('./app/console/ace.js'),`
- `run-all.sh` after `t5lang`: `[ -f c3/run.sh ] && step c3 - bash c3/run.sh`
- `.gitignore`: `/server/app/console_*` and `/c3_snap` (temporary copies of the mutation run)

## 9. Shared code (asked for in INBOX 20:10)
- `Ledger::post` stays in `server/app/console/support/ledger.ts`. Exports used by others (`post`, `assertOpen`, `bankLeaf`, `ClosedPeriod`, `LedgerRefused`): names and signatures unchanged.
- **C7**: I propose `server/app/console/support/ledger_reverse.ts` for your `reverse` — a new file that you own, importing `post` from `./ledger.js`; I will not create or edit it. If you prefer another name in that folder, take it; nothing of mine depends on it. Not yet confirmed by C7.
- INBOX 20:10 (a): the #471 port is in `4a1de0de`, later than round 3; `trash:purge` 27 scenarios and the inventory are green against the resynced reference. (b): the 189 survivors are all settled — see §2: 3 left, each with its reason.

# PROGRESS C3

Updated: 2026-12-23 15:35 UTC · head: see `git log` · INBOX read up to 14:40 (owner decision 14:20 taken in: C3-1/C3-3 → PR #471, C3-2 → `fix/sale-posted-once-under-shop-lock`; not ported until announced)

## 2. Done (verified)

| Unit | How verified |
|---|---|
| Inventory (backlog 1) | `c3/inventory.{json,md}` generated from the running Laravel schedule/kernel: 36 schedule entries (33 distinct commands), 56 commands, 11 queued classes. `php c3/inventory.php --check` fails when the code changes. |
| Runner | `c3/run-scenarios.mjs`: same cloned DB, `php artisan X` vs `node ace X` at the same **frozen clock** (no "now" normaliser: times are compared literally), whole-DB diff, stdout, exit code, files on disk, captured mail, ledger/stock invariants, vacuity guard. |
| `subscriptions:expire`, `payment-links:expire`, `cache:prune-expired`, `queue:prune-failed` | 21 scenarios |
| `finance:post-missing-sales`, `expenses:release-prepaid` (full `Ledger::post`, `Books::recordSale`, chart seeding, closed periods, banks, Paymob clearing) | 58 scenarios |
| `payroll:accrue-expenses`, `payroll:open-drafts`, `customer-invoices:reconcile-loyalty` (incl. plan/add-on/agreement feature gates) | 53 scenarios |
| `trash:purge` (incl. image files under Laravel's own flock) | 15 scenarios |
| `archive:monthly`, `archive:weekly` (rows, jobs, unique locks, expired files, workspaces) | 23 scenarios |
| `alerts:low-stock`, `alerts:smart`, `reports:email`, `subscriptions:notify` (subject, sender, full HTML vs what Laravel is about to send) | 51 scenarios |
| `customer-invoices:reconcile-preparations` | 22 scenarios, 2 of them declared debt |
| Queue row compatibility (`laravel_queue.ts`, `php_serialize.ts`; `docs/QUEUE-COMPAT-HOWTO.md`) | 8292 checks: payload byte-equal to Laravel's own dispatch, both directions, encrypted mail, unique locks; Laravel's `queue:work --once` reaches the same DB state from a Node row (10 scenarios) |
| Worker semantics (`queue_worker.ts`) + `failed()` hooks of the two jobs | 13 scenarios against Laravel's worker: backoff 60/300, failed_jobs, dead worker, unique lock release, queue order |
| Schedule definition (`schedule.ts`) | every entry field by field, then 400 days minute by minute against `Schedule::dueEvents`: 576,397 checks, 1,658,110 firings, 0 differences; the overlap mutex is the same row Laravel takes (both directions) |
| Cutover plan (backlog 6) | `docs/SCHEDULER-CUTOVER-PLAN.md` (document only) |

Nothing is switched on: no scheduler, no worker, no mail transport.

## 3. In progress · Next
- **Mutation run, first complete pass** (1631 mutants over all of `app/console`, 2 h 45 min budget spent on the tooling, 46 min per pass): **killed 1293, survived 189, not judged 149** (about 100 of those: `archive:monthly/typical` and `trash:purge/product-files` flaked because the worker's folder name entered a compared column — fixed, being re-run; the rest do not compile). No mutant is counted equivalent yet: each survivor gets either a new scenario or a written reason in `c3/mutants-equivalent.json`. List per id: `c3/mutants.json`.
- The survivors already found one real defect of mine: `strLimit` used hand-written East-Asian width ranges that differ from PHP for some emoji/CJK. Being replaced by PHP's exact table, compared over every code point.
- Done since 13:05 (each group run green, **the full suite has not been re-run since**): `report:daily-summary`, `domains:check`, `google:sync-reviews`, and the six manual repair commands.
- Next: rerun of the affected files, full `c3/run.sh`, then full `run-all.sh`.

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
- `finance:post-missing-sales/two-at-once` compares a property, not row counts: Laravel itself double-posts there (C3-2).

## 5. Measured speed
~55 minutes: 16 commands, queue library, schedule. (To be restated at the end.)

## 6. Findings in Laravel
`docs/LARAVEL-DIFFERENCES.md` § C3. Worth a decision: **C3-1** `trash:purge` aborts every night once a trashed customer with an invoice/payment passes 90 days; **C3-2** two simultaneous `finance:post-missing-sales` double-post sales; **C3-7** the "7 days of grace left" subscription notice can never fire with the default 7-day grace.

## 7. Needs from others / questions
- C2: please keep `cogsFor`, `operatingExpenses`, `netRevenue` usable without an HTTP context; `report:daily-summary` will use them.
- T11: `WhatsAppAutomation::handlePreparation`, `WhatsAppOrders::prepared`, `SubscriptionWhatsApp::send`.
- Correction to the T11 design doc: `PasswordResetMail` is not queued (imports `ShouldQueue`, does not implement it) — two queued mails, not three.

## 8. Hooks needed in shared files
- `server/adonisrc.ts`, `commands: [ … ]` add: `() => import('./app/console/ace.js'),`
- `run-all.sh` after `t5lang`: `[ -f c3/run.sh ] && step c3 - bash c3/run.sh`
- `.gitignore`: `/server/app/console_m*` (temporary copies of the mutation run)

# Decision Log

This file records durable product and engineering decisions so future work does not repeatedly reopen settled questions without new evidence.

## Format

### DEC-XXX — Title
- Date:
- Status: Proposed / Approved / Superseded
- Context:
- Decision:
- Why:
- Consequences:
- Revisit when:

---

### DEC-001 — AI collaboration model
- Date: 2026-08-30
- Status: Approved
- Context: Abaad uses both ChatGPT and Claude Code during product development.
- Decision: ChatGPT acts as planning/advisory/architecture lead through `AI_COMMAND_CENTER`; Claude Code acts primarily as implementation executor.
- Why: Separate strategic planning and implementation while keeping decisions and instructions versioned with the codebase.
- Consequences: Approved implementation work should be captured in `ACTIVE_TASK.md`; Claude should read the command-center instructions before execution.
- Revisit when: The development workflow or tooling changes materially.
### DEC-002 — Frontend behaviour is tested in a browser, not read from source
- Date: 2026-09-08
- Status: Approved
- Context: The suite is PHPUnit only. It reaches what the server sends and stops there. Behaviour that exists only in the browser — keyboard navigation, whether a dialog stays open, whether an empty value is rendered as "no attachment" and therefore offered a destructive replace button — was guarded by PHP tests that read the `.tsx` file and asserted a substring (`e.key === 'ArrowDown'`). Those guards prevent deletion but prove nothing about behaviour, and at least one mutation survived under them (the catalog window's counter drifting from its list).
- Decision: Add Vitest + jsdom + Testing Library. Frontend tests live in `tests/js/`, run with `npm test`, and are part of the release pipeline alongside `php artisan test`, `tsc --noEmit`, `pint --test` and `npm run build`. Source-reading guards are removed wherever a real test replaces them.
- Why: Two guards saying the same thing drift; the weaker one gives false confidence. A user-visible defect shipped in v6.141 (a receipt the viewer may not read was rendered as "no receipt", exposing an upload button that overwrites the stored file) was invisible to every PHP test and would have been caught by one render.
- Consequences: `vitest.config.ts` is separate from `vite.config.js`, so the production build carries none of the test toolchain. Components that need rendering are exported from their page module (`ProductDialog`, `ReceiptCell`); extracting a cohesive piece for testability is acceptable, contorting a screen to satisfy the runner is not. Missing jsdom APIs (`scrollIntoView`) are stubbed in `tests/js/setup.ts` rather than removed from the screen. `npm test` runs in CI's `frontend` job alongside `tsc --noEmit` and the build, and by hand before every release like the rest of the pipeline. (An earlier draft of this entry said the repository had no CI. It does — `.github/workflows/ci.yml`, running the suite on SQLite and on PostgreSQL plus a frontend job.)
- Revisit when: Full-page rendering is needed often enough that mocking `AdminLayout` becomes worth a shared harness.

### DEC-003 — An expected unique-key collision must be caught inside a savepoint
- Date: 2026-09-08
- Status: Approved
- Context: Four places write a row and expect a unique index to reject it sometimes, catch the violation and carry on: a duplicate WhatsApp event, a branch-stock row created twice, a document token two tills request at once, and an order number another cashier reached first. That is correct on SQLite and MySQL. It is invalid on PostgreSQL: the first failing statement aborts the whole transaction, and every statement after it is rejected with `25P02` until rollback — so catching the exception saves nothing, the transaction is already dead. Production runs PostgreSQL. Changing an order's status while a duplicate WhatsApp message was recorded aborted the status change itself, not just the message; and `PosController::createNumbered`'s five-attempt retry loop was inert, because attempts 2–5 ran inside the transaction attempt 1 had killed.
- Decision: All four call sites go through `App\Support\Contention` (`attempt()` returns null on collision, `retry()` re-tries), which runs each write via `DB::transaction($write, 1)`. Nested inside an open transaction that emits a `SAVEPOINT` and rolls back only to it; outside one it is an ordinary transaction. A test greps `app/` and `routes/` for `catch (UniqueConstraintViolationException` outside `Contention` itself and fails on any new occurrence.
- Why: This was the entire cause of CI's PostgreSQL job failing — 19 of its 20 failures — and it was a live production defect, not a test artifact. It was invisible locally because the development engine is SQLite.
- Consequences: A local PostgreSQL 16 (`brew install postgresql@16`) is now the way to reproduce engine-specific failures; iterating through CI at ~11 minutes a round is not. The twentieth failure was separate: `SilentDataLossTest` asserted the order of a `pluck` with no `orderBy`, which PostgreSQL does not guarantee — assume no order unless one is requested.
- Revisit when: A fifth call site genuinely needs different collision handling, or the development engine changes.

### DEC-004 — A document's history is derived from its documents, not stored beside them
- Date: 2026-09-08
- Status: Approved
- Context: The purchase-order detail page (the last unbuilt item of the purchase-order brief, §31) shows a workflow timeline: created, each goods-receipt note submitted/approved/rejected, each supplier invoice raised/approved/rejected/cancelled, with the person who signed each. The obvious implementation is an `events` table written at every transition.
- Decision: No new column and no events table. Every entry is built at read time from timestamps that already exist — `created_at`, `approved_at`, `rejected_at` — plus `approval_status` to tell a cancellation from a rejection (both are written to the same `rejected_at`/`rejection_reason` pair). An event with no timestamp is dropped rather than given a guessed date.
- Why: A second record of what happened drifts from the documents themselves, and the document is the truth. It also costs nothing to backfill: notes migrated from before the approval workflow already carry their stamps.
- Consequences: The page cannot show transitions that were never stamped — "sent to the supplier" has no column, so it is not claimed. Building it exposed that `approved_at`/`rejected_at` were not cast on `GoodsReceiptNote` or `SupplierInvoice`: `optional($n->approved_at)->format(...)` was being called on a string, and `optional()` returns null on a non-object without throwing, so the goods-receipt screen had shown "approved" with no approval date since it was written, silently. The casts are added and pinned by a test.
- Revisit when: A transition that must be shown has no timestamp of its own — then give that transition a column, not the page an events table.

### DEC-005 — Who changes a password, and no recovery by mail or phone for now
- Date: 2026-12-28
- Status: Approved (owner); not yet fully in code
- Context: Recovery by mail depends today only on whether mail is configured. Recovery by phone does not exist. A signed-in employee can change their own password (a cashier cannot), and an employee who holds the staff section can reset the password of someone who is not above them.
- Decision: Recovery by mail and by phone is off for all merchants for now. A password is changed only by the shop's owner, for themselves and for their staff, and by the platform's administrator within their permissions. The first password of a new employee is also the owner's to issue: someone else with the staff section may enter the details, and the account opens once the owner has issued it.
- Why: The owner's word.
- Consequences: Mail is not turned on for merchants before recovery has a switch of its own, off by default. The code for it is written once, by session C13 (`feature/one-password-policy` for Laravel, `migration/password-policy` for Node). It goes in before phase 2 of the move (owner, 2026-12-28); its merge still waits for the owner's word.
- Revisit when: The owner wants recovery back.

### DEC-006 — Node only, and five minutes at most
- Date: 2026-12-29
- Status: Approved (owner)
- Context: Every change was tried on Laravel and on Node, and the long comparisons took up to twenty minutes each. The owner waited for them.
- Decision: From now on work is made for Node and tried on Node, and the owner waits five minutes at most, where that is possible. Longer checks run in the background and do not hold the answer.
- Why: The owner's word: Node serves every shop.
- Later the same day, to session C13: «اعتمد Node وحده». Laravel is frozen as the way back until 5 January 2027, no change of the database's shape before then, and the comparison with Laravel ends with the round then running (recorded in `node-migration/progress/SESSION-STATE-C13.md`, `81b7a7139`).
- Consequences: Node has almost no tests of its own yet. A server change is proven on the area it touches and by a short regression of selling, money and permissions. What did not finish in five minutes is named as not finished; money, stock and isolation do not go live before their long check ends. No test was removed.
- Revisit when: Node has tests that stand alone; then the comparison goes.

### DEC-007 — Every session merges its own work into Node, in turn
- Date: 2026-12-30
- Status: Approved (owner)
- Context: Session C13 alone took every piece of work into Node, so sessions waited for it and the owner carried messages between them.
- Decision: Each session merges its own finished work into `migration/integration` with `node-migration/merge.sh`. Who finishes first goes first; the next is put on top, checked again and sent, without coming back to the owner. The checks take five minutes at most.
- Why: The owner's word.
- Consequences: Merging changes nothing for the shops: installing a package stays the owner's act. What needs his word (prices, plans, accounting, policies, Saud's shop, deleting data, `main`) still needs it before the merge.
- Revisit when: Node has a road to production of its own.

### DEC-008 — Each session releases its own work, in one queue, by the level of its risk
- Date: 2026-12-31
- Status: Approved (owner, 2026-12-31, by the merge of request 536); `alone_at_night` is off. He asked for it the same day («فعله»); the review before it showed that no tool can tell a harmless change of a screen or a word, so low was cut down to documents and new tests, and the switch went back to him
- Context: Sessions merged into `migration/integration` by themselves (DEC-007), but a release to the shops was made by hand by one session, requests to `node-production` were not tested on Node before their merge, and a second waiting deploy cancelled the first.
- Decision: One road, a pull request to `node-production`. Levels low, medium, high, worked out from the change by the policy that stands on that branch. A queue made of labelled requests; one release at a time; a failure halts it. ABAAD Verify before the merge, in a real browser too.
- Why: The owner's word of 2026-12-31: every session independent, development side by side, releases one after another.
- Consequences: DEC-007 stays only for work that began on `migration/integration`. Every install passes the shops to the way back for a minute or two, so many small releases in working hours have a price. GitHub's own Merge Queue is not offered to a repository owned by a personal account.
- Later the same day, the owner: what goes without his word goes in the night only (00:15 to 01:15, Muscat).
- Revisit when: Laravel is removed (what serves during an install changes), or the repository moves to an organization.

### DEC-009 — The trial of who signs up from the website opens the whole system
- Date: 2027-01-01
- Status: Asked for by the owner; in force once its request is merged at his word
- Context: A merchant who signed up by himself had fourteen days on Basic alone: no till, no add-ons, no integrations. He could not see what he was asked to pay for.
- Decision: Everything is open to him for the fourteen days, the integrations too; then the account closes as before, with its data kept. Once he pays, what his plan and his bought add-ons hold stays, and the rest goes.
- Why: The owner's word.
- The same day he added: once the days are over the same email opens nothing, neither by signing in nor by signing up again, and one trial for a device; in Node, without PHP.
- Consequences: New sign-ups only. A device is known by a cookie, which a person can clear; a network address or a print of the browser was not taken, since thousands share one on the telephone networks. The owner set its room at 1 branch and 3 employees, and on 2027-01-02 at 4 employees beside the owner of the shop; the session chose 2000 products and a platform setting that turns it off. The switches that hold an integration for the whole platform (Instagram, campaigns, automations) still decide.
- Revisit when: the owner sets another length or another room.

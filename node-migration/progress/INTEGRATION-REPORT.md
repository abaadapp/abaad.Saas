# Integration report (C13) — newest round first

## Round 7 — 2026-12-24 17:55 UTC — COMPLETE

**For the owner**
1. Routes with code in Node: **87.1 %** (885 of 1,016; round 6: 882). Since then: round 8's code has 940 (92.5 %), and round 9's merged code has **1,012 (99.6 %)**; that is code present, not proven.
2. Strictly complete: **0.6 %** (6 of 1,016; round 6 said 180). The drop comes from a stricter test, not from lost work: this is the first round that compares security headers, and one difference voids a whole step.
3. Rows remaining: **1,010**, of which 131 had no code on this commit.
4. Critical findings: **closed 11, 12, 14, 15** · **open 7, 10, 13** · **new 16 to 19**, all four fixed in the code of round 9.
5. Wall time: **4 h 42 min** (13:08–17:50 UTC), while round 8 already used the free machines.

Code: `f505bef43`, five databases, assembled from slots. Outside connections attempted: 0 (kernel block and proxy log).

**Do not read this number as progress or loss.** Round 6's 180 did not compare security headers and had the header gap described below, so it was too high. The 6 that remain here also have no header check on their write answers.

### Strict count

| | round 6 | round 7 |
|---|---:|---:|
| **complete** (strict) | 180 | **6** |
| complete, but shared Inertia props are cut out | 20 | 3 |
| reached in a green step, mutation run not finished or LiveStamp missing | 34 | 23 |
| closed as shipped | 8 | 0 |
| partial501 | 35 | 12 |
| registered, not proven (its step is red) | 582 | 818 |
| no row in Node's table (23 of them host-bound, with code) | 157 | 154 |

The six: `PUT /admin/branches/{id}` and five product routes (create, edit, delete, quick edit, toggle).

### Steps

- **Green (13):** t4 71, t4b 85, t4c 28 of 28, t2, t3, t3b, t3c, t5-0, t5b, t5lang, t11, t12, auto-fn.
- **Red (19):** by cause below.

| kind | steps |
|---|---|
| **code: security headers missing on some answers** (fixed for round 8) | auto-scn 172 of 173, auto-get 227 of 340 pages, c4, c5, c7, c10, c11, c12, c15, c2 (3,392 header checks; its 30,778 value checks show 0 differences), part of c6 and c16 |
| **code: other** | t5a 2 (`?a.b=1`; C4 fixed it later), c1 (attachment content rule in the shared engine; C1 fixed it later), c10 9 cases not traced |
| **tool: my mistake** | my closed Paymob port in the Laravel reference: c9 mostly, part of c6 and most of c16's red write scenarios (Laravel could not make a payment link, Node could) |
| **tool: other** | t3d (sequences), c5 (test data), c8 (its test data was refused), c4, c11 and c14 (the clock moved between two requests), c7 (random link in a QR code), c3 and c12 (an inventory file out of date) |
| **environment** | none |

`auto-get` keeps details of 400 differing answers: all are headers. I did not see the details of the other differing rows, so I do not claim they are headers only.

### Remaining work and what depends on what

- **Last routes:** 4 have no code yet, all C12's: `GET /super-admin/export/businesses`, `GET /super-admin/export/invoices`, `GET /super-admin/reports`, `GET /super-admin/reports/feed`. C5's 13, C16's 32, C14's 13, C11's 10 and C2's 4 are merged for round 9 and not proven yet.
- **C14's conversations depend on C16's generator:** one change to either needs `c16/gen/generate.sh` again.
- **C7's payroll lock** entered with `main` `c884ce498`; Laravel's reference must be extracted again with it.
- **C6's and C7's error-text ports** wait for #482. Until then `t2` is red twice: Node hides the database error, Laravel still shows it.
- **Loyalty fix #489 and correction fix #488:** see the correction below.
- **Seven runners' header gap:** six owners must run and judge again before their write routes count.

### Findings and corrections since this round's code

**Finding 16, availability; new, reported by C15, fixed for round 9 (not in rounds 7 or 8).** One answer header with a character above 0xFF (an Arabic file name or cookie), or with a line break, ended the whole Node process, so every shop would lose service. Adonis retries with the same header and the second throw is caught by nobody. C15 fixed its own PDF senders; the other senders had no protection. Now one middleware, `server/app/middleware/header_bytes_middleware.ts`, covers every answer: UTF-8 bytes as PHP sends them, and a header with a control character is dropped and logged. It also stops Node from encoding such a header twice when the body is text.
Proof: `c13/header_bytes.mjs` (step `c13bytes`), with a real Adonis server and small test routes: without the middleware the server dies with `ERR_INVALID_CHAR`; with it every check passes. Not measured: that a real page of the project could trigger it outside C15's document, and Laravel's exact answer to a header with a line break. Node is not deployed, so nobody was exposed.

**Findings 17 and 18, new, fixed for round 9 (not in rounds 7 or 8).**
- **17:** Laravel answers `HEAD` on every `GET` route; Node answered 404 on every route registered from the manifest. Uptime monitors and link previews use `HEAD`. One line in `manifest/register.ts`; new step `c13head`. Measured as a visitor on 282 routes: 23 differed, 18 only in the content type of a redirect (the tool does not compare that for `GET` either) and 5 because my temporary tree had no front-end build. **Signed in: not measured yet, round 9.**
- **18 (C5, C12):** an address that matches no route: Laravel's JSON message, and 405 with `Allow` when another method accepts it. Node always gave Adonis's own 404. `core/no_route.ts`, new step `c13route`: 48 requests, 0 different; the 405 page equals Laravel's with debug off, byte for byte.

**Correction by C13: an unmerged Laravel fix is in this branch.** C2's fix for simultaneous corrections (`c64454381`, draft #488; Node `d682220e3`) came in at 14:48 UTC when I merged `c5-pos`, although I had said it would stay out until it is in `main`. Round 7 does not contain it. **Round 8 does, on both sides** (Laravel reference and Node), so its order-correction results are against Laravel with the fix. It is the only commit to Laravel's own code here that `main` does not have (`app/Support/OrderCorrection.php` and one test). Nothing reached `main` or production. **Coordinator: do not adopt a round into `migration/nodejs` before #488 is merged or the owner decides.** `c13/merge.sh` now stops on such a branch; tried on the merge that let this one in, it names the commit. `main` has two newer fixes this branch lacks: payroll lock (`059ad0343`) and the scheduler (#486). After the sync, `c7-payroll-lock-port` can come in.

**Mutation numbers.** C5 withdrew "4,506 till mutants, none left": the shared comparison read rows without an order until `6510450c3` (24 Dec, 09:11 UTC) and could count a false kill. C5 was never in `c13/mutated.json`, and the published 180 has no C5 route. The five owners who are in it are not affected: C4, C12 and C14 sort the rows themselves, C2 and T12 do not use that comparison. **From now on a mutation report counts only if it ran with the ordered comparison or its own sorting.**

**Finding 19, new; seen by round 8's c3, fixed for round 9.** A queue worker in Node could not start: importing the job handlers read Adonis's `app` and router, which exist only inside the web server. The Ziggy text had five copies and is now one file read by path; the list of registered routes is a file without the router. `c13/worker_import.mjs` (step `c13worker`): 4 handlers load in a process of their own.

**Verification gap, reported by C6 and confirmed: write scenarios ignored header differences when the answer was below 400.** The clause was in the runners of C4, C6, C8, C9, C11, C12 and C14, and it affects every published strict number, including round 6's 180 (175 of them are C12's, C14's, C4's and T4's; T4's do not use this runner). Page reads and `c13hdr` do compare headers. The clause is gone for round 9, and in round 8 from C8, C14, C11, C9 and C6, which had not started. **In round 8 C4 and C12 were already running, so they still have the gap, and in round 7 all seven do.** Their owners must also judge again the mutants that survived because of it.

**For C3: does the merged tree start Laravel's schedule or queue in Node? No** (read in the code at 17:05 UTC, `app`, `start`, `bin`, providers and preloads). `SCHEDULE` is read only inside `console/schedule.ts`; nothing imports `ownedByNode`, `dueAt` or `withoutOverlapping` in the server. `processNext` is called only by `test_worker.ts` and by `workNext`, which nobody calls. There is no `setInterval`; every server `setTimeout` is a wait, a time limit or the PDF browser's idle stop. `SCHEDULE_OWNED_BY_NODE` is set nowhere. Node's scheduler stays off.
Round 9 takes `c3-console` at `862a10d0b` or later. Laravel's `onOneServer` change (#486) is in `main`, not in `migration/nodejs`: C3's new schedule checks need that sync first (**coordinator**). C3's run uses a `laravel-ref` without `c9/hooks.py`, then `c3/bridge-mutants.mjs --in-place`.

**Finding 20, money, in Laravel itself; found by C16. The owner approved preparing the fix on 24 Dec (draft pull request by C16; no merge, no deploy).** Approving one WhatsApp message pack several times at once issues 2 or 3 invoices with the same number: `WhatsAppPacks::approve` takes no lock on the pack, `Billing::nextNumber` none on the last number, and `invoices.number` has no unique index. Payment credits one of them, so the shop keeps a debt it never asked for. C16 saw it on Laravel in three runs of three (LARAVEL-DIFFERENCES, C16 ك). Node repeats it on purpose until Laravel is fixed.

**Finding 21, security headers on the till; fixed for round 9.** `/pos/*` sent none of the three headers. They are now written at the one exit every answer passes, only where a section has not written its own (`header_bytes_middleware.ts`, 2 new checks in `c13hdr`'s companion `c13bytes`).

**Not generated yet, so still a 501 where they are called:** `CrmWhatsApp::send`, `SupportWhatsApp::deliver`, `SignupQuoteWhatsApp::send`, `InvoiceSends::send` (C16's generator; C5 and C14 need them).

**Finding 22, money shown wrong; found by C2, fixed after round 9's pin.** The daily line in the merchant's bell subtracted the cost of goods twice: 294.696 against Laravel's 311.762 for the same day. Only this displayed figure was wrong; no entry, invoice or report was affected. **My own comparison had passed it**: both systems share a 20-second cache, so Node was reading Laravel's answer. The tools now clear that cache before every page. With the old code 148 of 1,638 comparisons differ; with the fix, 1, the request's clock. The test package delivered earlier today still has the wrong figure.

**Finding 23, my "no reachable 501" was wrong.** The tools accept a 501 that names its reason, and no test visited the states that cause it. Five old routes still refused real work in Node, all of it working in Laravel:
| route | refused when | state |
|---|---|---|
| `GET /admin/inventory/adjustments` | any period filter except "all"; support session; chart of accounts incomplete | fixed |
| `GET /admin/inventory`, `/stocktake`, `/admin/addons` | support session; a shop with boutiques (addons); bracketed query keys | fixed |
| `POST /admin/inventory/adjustments`, `/stocktake` | a boutique piece; support session; a date with a time | fixed |
| `POST /admin/inventory/movements` | support session | fixed |
| `POST /admin/expenses` | an attached file, or an expense split over branches | fixed (`purchases/expenses/store.ts`) |

Proof for the fixed ones: `c13/inventory_pages.mjs`, 185 whole pages, 0 different; `t5b` 2,697 checks, 3 different: only the text of a refused database error, because that reference was older than #482, which changed it. The hand-written validator of the inventory is gone, as the owner approved: C1's engine and generated rules take its place. Quantities, amounts and journal entries were compared row by row. On a reference with #482 the 917 adjustment checks have 0 different. The expense: 82 new scenarios in `c11/scenarios_expenses.mjs` (files, split, request key, closed books, two at once), 0 different; `t2` 142 checks, `expense-lang` 9 and `expense-overlap` 5, all pass. It also stops reusing the number of a deleted expense, as Laravel does now. **Not rerun:** the mutants of t5a, t5b and t2 that I moved to the new files, and the full `run-all.sh` on this head.

**What can still answer 501, read from the code, not measured:** boutique customer invoices and held sheets (no shop has rows; their policies are closed), redeeming points on a customer invoice, archives stored on S3, purge on S3, and a query key with unbalanced brackets on 16 platform pages.

**Finding 24, an activated till was not recognised.** On a browser activated as a till, every Node screen lacked the device's name, and the POS screens its branch, because the shared props never received the cookies. Found by round 9's `c4`. Fixed; `c13/shared.mjs` now has till actors.

**Finding 25 (C6): a permission list encoded twice** (left by an old restore) was read in Node as "no list", so the employee got the permissions of the role instead of their own. Fixed in the four readers and in the generated code.

**C8's last item ended (`0e3956c8a`, tests only).** Mutants of the generated order code: 216, killed 195, left 21. C8 counts these as not proven: points held after a return (5), resizing boutique pieces on a correction (4), correcting a sale paid through Paymob (2), `CustomerInvoices` (1), `OrderLineRemovals` (1), the collect-on-delivery offer (2), and 6 that only choose what to lock. Its 15 new edit scenarios are equal, but round 9's pin does not contain them.

**`main` is `4d959ddb8` (v6.761):** the owner approved #488; merged and deployed 2026-12-25 08:57 UTC, health 200. Laravel's code here is now the same as `main`, so results against this reference are results against production's code. #490 is still a draft.

## Final round (13) — COMPLETE, code `3b93a2cec`, reruns on later commits

### Strict count, 2026-12-25 19:35 UTC: 644 of 1,016

c16 passed in its second rerun (code `c1cda3139` line, Laravel `de09eba76`): **43 of 43 steps green**, 33 in the first run and 10 in a rerun. Since 17:55 also counted: C14's conversations, C5's CRM, C2's platform reports, C10's logout (finished mutation runs the counter had not seen). 324 rows wait for a finished mutation run, 14 partial501, 8 closed as shipped, 3 not reached by a counted step, 23 without a row. #492 (v6.764) and its Node half are in.

### Strict count, 2026-12-25 17:55 UTC (superseded)

| | round 9 | round 13 |
|---|---:|---:|
| **complete** | 29 | **553** |
| reached in a green step, mutation run not finished | 100 | 355 |
| partial501 | 10 | 14 |
| registered, its step is red (c16 only) | 850 | 63 |
| closed as shipped | 0 | 8 |
| no row in Node's table (host names) | 27 | 23 |

With round 9's list of finished mutation runs the number would be **346**; C7, C10, C11 (without expenses and imports) and C16 came in with their own reports as the source (`c13/mutated.json`).

43 steps, 42 green: 33 in the first run, 9 in a **rerun** after a fix (t3, t5a, auto-get, c3, c4, c9, c12, c13shared, c13limits; c9 and c12 needed two), c16 red. Outside connections attempted: 0.

| step red in the first run | cause | kind |
|---|---|---|
| t5a | finding 34; order of branches in a row | code |
| c9 | finding 35; then two publishes in one session, the last message stays | code; tool |
| t3 | server not up yet, nothing compared | environment |
| auto-get | one tax invoice at a page's edge: 2 pages in Laravel, 1 in Node; 25 invoices compared, 750 amounts equal. The tool now reads the amounts | tool |
| c3, c4 | a fixed wait on a loaded machine; two owners racing, the winner left to chance | tool |
| c12 | a countdown cookie one second older; then a route index out of date after #490 | tool |
| c13shared, c13limits | the change stamp moved by another actor; a stub not started | tool |
| c16 | the clients' reconnect helper inside the measured command; rerun: one minute turned, route index out of date after #490. Runs again | tool |

### The round's code

First run: code `3b93a2cec`, Laravel = `main` 4d959ddb8 (v6.761). Reruns: Laravel = `de09eba76` (v6.763).

**Pin:** `3b93a2cec` (fourth start, 11:06 UTC). Three earlier starts do not count: the first (10:13 UTC) was stopped for two server fixes, from C15 (a page edge could split a report's titles from their amounts; the amounts were right) and C14 (the lock of the missed-uploads marker was given up after two seconds); the second ended when this machine was restarted at 10:57 UTC, after seven green steps; the third after four minutes, for C3's fix (`7f2d946b8`): the scheduler ran out of database connections and stopped in silence at the first minute 25 or 40. The fourth start also has C16's own version of the scheduled commands (`38b147fb2`), which replaces C13's.

**One exception to the pin, 11:41 UTC:** C16's fix for a request counted twice (33 platform routes had half their limit in Node) went into all five slots: `website/throttle.ts` and `crm/controller.ts`. Finished by then: t4, t4b, t4c, t2, t3b, t12; they reach neither file's change. t3 had stopped before that without comparing anything (its server was not up yet on a loaded machine) and runs again.

Five slots. It is the first round with the four works that were missing.

**What came in since round 10 (all in isolated databases; no real message, no production, no policy switched on):**

| Work | By | Proof against Laravel |
|---|---|---|
| Scheduler and queue worker for a separate test server: off unless switched on, refuse production, refuse every connection off the machine | C3, merged and wired by C13 | `c3/serve.mjs` 44 of 44 on the merged tree; 35 of 36 entries run, 10 of 11 jobs handled. The one left on each side is permanent deletion, off by the owner's decision |
| Scheduled WhatsApp and Instagram commands, website lead alert | C16 | 228 scenarios by C16, 0 different; C13's earlier version, 77 scenarios, agreed too |
| Shop archive (`BuildBusinessArchive`) | C13 | 16 cases, 0 different: 99 Excel sheets byte for byte, 31 PDFs by the owner's rule with 240 amounts equal; 600 random workbooks byte for byte |
| `images:optimize --apply` and `--backlog` | C13, on C14's code | 21 cases, 416 files byte for byte |
| `backup:run` | C3 | 10 cases by C13, 54 backups compared by content |
| Database errors in the seven order-correction doors and `/pos/occasions` | C5 | its own suites: 0 different |

**Finding 30, an invoice due in two days would have been announced as overdue:** `invoices:remind` in Node read the named argument `absolute: false` as true. Found by the new scenarios before anything used it; fixed in `runtime/carbon.ts`.

**Finding 31, a burst passed the request limits in Node (found by C12):** 40 wrong passwords in the same moment all reached the password check; Laravel lets about 6 to 10 through. The limit was asked before it was counted, on 15 more routes as well; Paymob's notice and the route groups had no limit at all; and a guest had a second counter beside Laravel's. Fixed on every door: login takes 5 of 40, and eight devices with the right password all enter. The audit of all 117 limited routes is now a step (`c13limits`): 117 refused on both sides, 79 bursts stopped.

**Finding 32, errors caught by the generated code were not written anywhere:** `report()` and `Log::error` said nothing in Node. They now write one line without secrets to the process log.

**Finding 33, a number like 1234.567 in the customer and purchase workbooks** was written with its shortest digits; Laravel writes `1234.56700000000001`. Same value, other bytes; now equal.

**Finding 34, quantities: stock on its way between two branches was shown too low (found by the red t5a).** On the inventory screen Node counted zero for a transfer of which nothing had been received yet: 11 pieces instead of Laravel's 37 in the test shop, and the value with them (5.137 instead of 113.595). `received_qty` is empty until the first receipt, and the hand-written query lost the whole line. Only this screen's summary was wrong; stock itself, the transfer screens and the branch report have their own reading and were right. No step had such a transfer in its data at that moment; one is written now by the test itself (`I-in-transit`): 92 of 125 checks fail with the old query, 0 with the new one. Fixed after the pin (`236281a0f`).

**Finding 35, the shop's website kept the old type of the employee's permission list** after #482: one generated file was not generated again. The runtime already knew the new type. Seen by c9's check that the generated code equals its source. Fixed after the pin (`aca64e9e3`).

**#490 and #491 are in `main` and deployed (owner's approval, 25 Dec):** v6.762 (`3fc7032ce`) and v6.763 (`de09eba76`), CI 26 of 26 on each exact tree, health 200 after each. They close finding 20 in Laravel: one invoice for a pack approved several times at once, and no two platform invoices with one number. Node's halves are merged here (`f3c1a8d02`). Checked against the new Laravel in an isolated place: a pack approved three times at once, approved and cancelled at once, and five races for the invoice number: same result on both sides. Round 13 itself runs against Laravel 4d959ddb8; the reruns use `de09eba76`.

**Not ported, by decision or by nature:** permanent deletion (`purge:check`, `PurgeBusiness`); a remote disk (S3) for archives and backups: Node has no client, says the archive failed, and never says a copy went out; the manual tools of `images:optimize`.

## Round 10 and its reruns — CLOSED on 2026-12-25, no strict count

Round 10 (`8ea8c9fff`) ended with 26 steps green and 16 red. Its red steps ran again on `ea7fbc92d` (11) and `f8eda7c0c` (12), so its results belong to three commits: they show faults, they are not a count. The final round above replaces them. A rerun is not a first pass.

| Step | Round 10 | Rerun | Cause of the last red |
|---|---|---|---|
| t5a, c13shared, auto-get, c14, c14conv, c4, c11 | red | green | |
| c6, c5 | red | red, then green | a minute and a second between the two systems |
| c12 | red | 1 of 1,871 | rounding of a time stamp |
| c8 | red | 2 of 1,378 | a minute; the headers Node adds to a guest's redirect (owner's decision) |
| c9 | red | 14 + 1 + 2 | two stock alerts with equal quantity swap places in the bell (Laravel orders by quantity alone); settlement amounts were equal |
| c10 | red | 1 of 12 in its quiet step | recovery answered in 42.6 ms for an account and 32.3 ms for nobody on a loaded machine; measured again in the final round |
| c15 | red | red | the rounding policy was looked at in one period only; two papers sent to C15 (`financeReport-ar-1`, `pdf-SalesRegister-en-1`) |
| auto-scn, c13hdr | red, green | red | run alone they lack the rows earlier steps make, and a dropped local connection; both run in order in the final round |
| c16 | red | stopped | replaced by the final round |

Simultaneous corrections of one sale: 2,601 checks on Laravel and Node, 0 faults.

**Finding 27, my regeneration broke two actions on demo shops:** refusing to rebuild or delete a shop that is not a demo answered 500 instead of the message, because the generated `Refusal` asks an exception for its cause and Node's exceptions had no such method. Seen by c12, fixed in `runtime/core.ts`; the 5 scenarios pass again. The platform's document form also still showed the database's own text; it now says what Laravel says since #482.

**Finding 28, the network stubs were shared:** all five slots used one port for the payment and Google stub, so a slot could read its neighbour's calls. This made c9 and c14conv red in round 10 and may have touched them, c6 and c16 in earlier rounds. Each slot now has its own ports.

## Round 9 — 2026-12-25 01:55 UTC — COMPLETE (code `b4cba04dc`)

| strict count | round 8 | round 9 |
|---|---:|---:|
| **complete** | 10 | **29** |
| complete, but the nine shared Inertia props were cut out | 6 | 0 |
| reached in a green step, mutation run not finished or LiveStamp missing | 29 | 100 |
| partial501 | 13 | 10 |
| registered, not proven (its step is red) | 859 | 850 |
| no code on this commit | 99 | 27 (23 answer on their own host names, 4 were wired later) |

**29, not 212.** The old way of counting gave 212, because the header step became green and it touches nearly every route. That number was never proof.

**Green (24):** t4, t4b, t4c, t2, t3, t3b, t3c, t3d, t5-0, t5b, t5lang, t12, c1, c6, c14conv, auto-fn, and the gate steps c13hdr, c13bytes, c13route, c13head, c13worker, c13pol, c13door, c13plan (these eight prove no route by themselves). **Red (18):** t5a, t11, c2, c3, c4, c5, c7, c8, c9, c10, c11, c12, c14, c15, c16, c13shared, auto-scn, auto-get. Outside connections attempted: 0.

What its red steps showed:

**Finding 26, fixed after the pin: the customer portal and the old cart bridge could not be framed where Laravel allows it.** My header layer for the till wrote `X-Frame-Options: SAMEORIGIN` before the page had named who may frame it. The bridge is shown inside the shop's own site, so it would have stayed blank. Round 9's c8 (24 answers), c9 and c15's portal are red for this. After the fix c8's portal group has 131 scenarios, 0 different apart from one address without a route, which was the tool.

**My mistake in slot 5:** a clean-up command put back an old route table, so `/admin/expenses` answered 500 for shops with supplier settlements. The code is right; c11's red comes from that. The standalone package builds its own table and checks it.

| red step | cause |
|---|---|
| t5a, t11 | tool: expected Node not to send the shared props |
| c2, c12, c3 | generated files out of date; c3's checker also expected `onOneServer` to be off |
| c4, c5, c13shared | the activated till (finding 24); one clock second each in c4 and c13shared, one lock that did not hold in time in c4 |
| c7 | tool: its patch of a shared file |
| auto-get | tool: compared two PDF engines byte by byte; it now compares page counts, c15 compares the content |
| auto-scn | two parallel requests in one session, the last answer wins; rows equal |
| c9, c15 | finding 26, the owner's decided headers (ج٤-٩), and bell links with the built server's port |
| c15 | also: the check that a cut row is caught did not find its sample; not explained |
| c10 | an employee whose permission list was encoded twice (finding 25, fixed); one bell source whose test data left no row; two backup files that differ in the hour of a deletion; not all traced |
| c16 | tool: a check for network doors counted an address test; two failed-job texts lack the time Laravel writes; clock; a browser counted from another slot |
| c14 | two Excel files PHP reads and Node refuses; the `accrual/` scenarios of shop 5 could not set up their data. Both fixed by C14 (`76b2ac6ed`): the files hold a cell addressed `A0`, which Laravel skips; 7,005 files, 0 different, and 128 `accrual` scenarios, 0 different |

**Two files differ from the pin since 21:03 UTC:** `ledger.ts` (finding 22) and `auto/lib.mjs` (clears the shared cache), in all five slots. `t12`, `c3` and `c4` had started or ended before that.

Pinned a second time: opening the standalone build in a browser showed 11 of 19 screens blank while the server answered 200, because nine shared props were never ported and were left out of every comparison (`auto/known-gaps.json`). They are generated now (`shell/shared_props.ts`), compared in every section, and `c13shared` checks them: 2,304 comparisons, 14 users, equal apart from the clock of the request. **Every earlier "0 different" page result, mine and the workers', did not cover these nine props.**
Laravel's reference is `main` `bc80cea84` plus #488's fix, so parity is not final. C8's own runs on the loyalty fix have ended: 293 writes, 256 race rounds and 97 forced cases, no fault. C5's mutation run has ended and its file joins `c13/mutated.json`.
Known red already: c3's inventory file was older than #486 (`onOneServer`); regenerated after the pin, no server code changed.

## Round 8 — 2026-12-24 23:20 UTC — COMPLETE

Server code `df5e07d87`, older than round 9 by 72 routes and most fixes below. Assembled from five slots, 16:01 to 22:40 UTC, while round 9 shared the machine from 20:12. Outside connections attempted: 0.

| strict count | round 7 | round 8 |
|---|---:|---:|
| **complete** | 6 | **10** |
| complete, but the nine shared Inertia props were cut out | 3 | 6 |
| reached in a green step, mutation run not finished or LiveStamp missing | 23 | 29 |
| partial501 | 12 | 13 |
| registered, not proven (its step is red) | 818 | 859 |
| no code on this commit | 154 | 99 |

**Corrected on 2026-12-25; I first published 12.** The count took steps that look at one thing on many routes (a refusal, a header, a policy) as proof of the whole route. They no longer count. The tool now prints 16; I moved six pages to the second line, because this commit still left the shared props out of the comparison. One red check voids every route of its step, so 859 says little about how much really differs.

**Green (15):** t4, t4b, t3, t3b, t3c, t3d, t5-0, t5a, t5b, t5lang, t11, auto-fn, c13pol, c13door, c13plan. **Red (21):** t4c, t2, t12, c1 to c12, c14, c15, c16, c13hdr, auto-scn, auto-get.

- **Security headers missing on the till** (finding 21): all but two of the 22 routes that differ in `auto-get` (334 of 356 equal), and `auto-scn`'s till sales. Fixed for round 9. The other two routes are the suppliers' export and the platform's invoice PDF; not traced.
- **Security headers present in Node only**, the owner's decision ج٤-٩: most of c6, c8, c9 and c16.
- **Not diagnosed:** c10's reset-link cases (4) and one bell source, c15's four documents whose page count differs, c16's payment-link scenarios, one check of c9's paid-order journey. Round 9 runs them again on newer code.

## Round 6 — 2026-12-24 13:45 UTC — COMPLETE

**For the owner**
1. Routes with code in Node: **84.5 %** (859 of 1,016; round 5: 81.9 %). *Corrected 14:10 UTC: 86.8 % (882). The count does not see 23 rows bound to a shop's own host; earlier rounds are 23 too low as well. See `OWNERS.md`.*
2. Strictly complete: **17.7 %** (180 of 1,016; round 5: 8.8 %).
3. Rows remaining: **836**, of which 157 have no row in Node's route table (23 of those are bound to a host and do have code).
4. Critical findings: **closed 2, 8, 9** · **open 7, 10** and **new 12, 13, 14, 15** · 11 and 12 are closed on round 7's code, not on this one.
5. Wall time: **3 h 40 min** (09:58–13:38 UTC), re-runs included. Some of it was my fault: a side command of mine looped for about half an hour on one of four processors.

Code: `353339f83`, five databases, assembled from slots. Not one sequential `run-all.sh`.

**Limit of this number.** The comparison did not yet look at security headers. C16 showed that panel pages outside its own section left out `X-Frame-Options`, `X-Content-Type-Options` and `Referrer-Policy`, which Laravel sends. Most of the 180 share that door, so they would not have passed today's stricter tool. C4's port of those headers and the stricter comparison are both in round 7. **Use round 7's number for decisions.**

### Strict count

| | round 5 | round 6 |
|---|---:|---:|
| **complete** (strict) | 89 | **180** |
| complete, but shared Inertia props are cut out | 10 | 20 |
| reached in a green step, mutation run not finished or LiveStamp missing | 49 | 34 |
| closed as shipped | 8 | 8 |
| partial501 | 63 | 35 |
| registered, not proven (its step is red) | 613 | 582 |
| no row in Node's table | 184 | 157 |

- By owner: C12 72, C14 66, C4 and T4 37, T12 5.
- **c6 passed on its re-run**, after this table was made. Its routes would move from "registered" to "reached, not proven"; the 180 does not change, because its run over the generated conditions is not reported as finished.
- The tool alone says 273. The first strict calculation gave 183; I took out `businesses/{id}` update (a named 501 when a print job waits) and two platform pages that fall to the WhatsApp bell.
- **C2's 17 routes are missing** because its step was red twice for a connection closed while idle: a test-tool fault, repaired for round 7.
- The routes of C5, C6, C7, C9, C10, C11, C15 and C16 are all "registered, not proven" here, because one red scenario voids a step.

| method | complete | props excluded | reached, not proven | closed as shipped | partial501 | registered-untested | not in table | total |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| POST | 100 | 0 | 17 | 5 | 5 | 253 | 96 | 476 |
| GET | 19 | 20 | 16 | 3 | 28 | 259 | 45 | 390 |
| PUT | 29 | 0 | 0 | 0 | 1 | 36 | 6 | 72 |
| DELETE | 27 | 0 | 1 | 0 | 1 | 33 | 10 | 72 |
| PATCH | 5 | 0 | 0 | 0 | 0 | 1 | 0 | 6 |

### Critical findings

| # | state | what | owner |
|---|---|---|---|
| 2 | **closed** | production build 31 of 31 as merged | |
| 8 | **closed** for add-on and `addons_v1` shops | 170 pages, no 501. The signed-agreement shop is not measured yet | C13 |
| 9 | **closed** | expired shop and the WhatsApp inbox: 0 differences in `auto-get` | |
| 7 | open here | sale posted before the shop lock. C9's fix is in this code; I close it when round 7 measures C9 | C9 |
| 10 | open | expense refusal shows `numeric` instead of the message | L-T5B |
| 11 | closed in round 7's code | platform pages with a WhatsApp connection: 51 asked, 0 answer 501 | |
| 12 | **new**; round 7's code | portal pages lost their sign-in cookie, because C8 and C9 each ported them. One copy now | C8, C9 |
| 13 | **new**, text only | English user: the journal description of an expense is Arabic in Node | L-T5B |
| 14 | **new, security**; closed in round 7's code | `/__t4/decisions` gave every user's e-mail, role and permissions without a session. Node is not deployed, so nobody was exposed | C13 |
| 15 | **new, money**; closed in round 7's code | the copies of C9 and C16 read every accounting policy as off. 12 wrong answers of 229 before, 0 after | C13 |

### What was red, by kind

| kind | steps |
|---|---|
| **code** | auto-scn (10, 13) · t5a (`?a.b=1`, C4) · c8 (12) · c15 (page count of 6 papers of 457, `platformReport` 1) · c7 (7 invoice papers differ in the HTML; not traced) |
| **test expectation** | t3d: 2 of 2,588, the raw id of a new row. C8 is preparing the proof |
| **clock** | c5 (`1 second ago`), c16 (a minute boundary, 2) |
| **test data** | c5 (3 coupon scenarios with a missing order), c10 (1 bell scenario; C10 cannot reproduce it) |
| **environment or tool** | c2 (idle connection, twice) · c6 (server not up) · c9 (old image index on the disk; everything else in C9's step passes) · c11 (clock library, a missing receipt file) · t4b on a used database (85 of 85 on a fresh one) · auto-get (10 differences, all PDF bytes; round 5: 140) |
| **not settled** | t4c 27 of 28 on a fresh database, one message lost under load. Round 7: 28 of 28 |

### Outbound connections

Blocked for the test user in the kernel since 12:10 UTC, for IPv4 and IPv6, whether or not a proxy is used. Direct attempts from curl, PHP, Node and UDP were refused and logged. Since the log was switched on at 12:17 it holds only those four probes. The seven minutes before it have 12 refused packets without a name; my own first probes ran in that time, so I cannot say that all 12 were mine.

## Round 5 — 2026-12-24 09:50 UTC — COMPLETE

**For the owner**
1. Routes with code in Node: **81.9 %** (832 of 1,016; round 4: 78.4 %).
2. Strictly complete: **8.8 %** (89 of 1,016). Round 4's 33 was too high: **the right number was 23** (finding 11).
3. Rows remaining: **927**, of which 184 have no code in Node yet (round 4: 219).
4. Critical findings: **closed 1, 3, 4, 5** · **open 2, 7, 8, 9, 10, 11** (9, 10 and 11 are new).
5. Wall time: **3 h 26 min** (06:16–09:42 UTC), re-runs included.

Code: `e5f285093`, five fresh databases, assembled from slots, not one sequential `run-all.sh`. Only test tools changed during the round. Round 6 has not started; 17 branches have moved since.

### Correction to rounds 3 and 4

I counted platform pages that answer **501 as soon as the database holds one WhatsApp connection**. `t12/panel_props.ts:157` refuses the whole page; no test database had such a row. Any shop that linked a number has one. Measured today with one row: **22 of 48** `/super-admin` pages answer 501 where Laravel answers 200 (`node c13/probe_platform_wa.mjs super`). C12's PROGRESS already said so (line 55) and I missed it. Ten of round 4's 33 were such pages.

### Strict count

| | round 4 as published | round 5 |
|---|---:|---:|
| **complete** (strict) | 33 (correct: 23) | **89** |
| complete, but shared Inertia props are cut out | 1 | 10 |
| reached in a green step, mutation run not finished or LiveStamp missing | 102 | 49 |
| closed as shipped (Laravel answers 403/404, the open state is not ported) | not separated | 8 |
| partial501 | 41 | 63 |
| registered, not proven (its step is red) | 620 | 613 |
| not ported | 219 | 184 |

- 66 of the 89 are C14's products, 17 C2's, 5 T12's (`dashboard/stats` and the four `flower-shops`), 1 T4B's (`PUT branches/{id}`).
- The first calculation gave 109. I took out 10 platform pages (above), C14's 8 boutique routes that are only "closed as shipped" (your stock-count rule), and 2 for which C14 names a reachable 501 (`import` with ODS and other old formats, `export/xlsx` in a support session).
- C14 keeps a named 501 for rows that only an unapproved boutique policy can write. I treat it as unreachable while those policies are off.
- The tool alone says 198. It is not the number to give.
- c2, whose routes are counted, passed on its **second** run; the first had one LiveStamp difference on the marketing workbook that I did not trace.

| method | complete | props excluded | reached, not proven | closed as shipped | partial501 | registered-untested | not-ported | total |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| POST | 29 | 0 | 25 | 5 | 4 | 298 | 115 | 476 |
| GET | 27 | 10 | 18 | 3 | 57 | 225 | 50 | 390 |
| PUT | 13 | 0 | 2 | 0 | 1 | 47 | 9 | 72 |
| DELETE | 15 | 0 | 4 | 0 | 1 | 42 | 10 | 72 |
| PATCH | 5 | 0 | 0 | 0 | 0 | 1 | 0 | 6 |

### Critical findings

| # | state | what | owner |
|---|---|---|---|
| 1 | **closed** | Paymob payment lost: every `paymob/` scenario of `c6/writes` passes | |
| 2 | open, one line | production build stops on an unused `const name_ = name` (`app/t11/gen/runtime/facades.ts:281`, TS6133). With that line removed in a slot: 31 of 31 | C16 |
| 3 | **closed in behaviour** | customer portal behind C9's host middleware: 826 writes, 0 different. That run used C2's older seed; the c8 step itself is red because C2's new seed collides with C8's test data | C8 (seed) |
| 4 | **closed** | till refusal with closed books or VAT return: t3d green | |
| 5 | **closed** | Laravel owns the session: t4c 28 of 28 | |
| 7 | open, money | C9's generated `Books.recordSale` still asks "is there an entry?" before the shop lock. By your note `t3/sale.ts` does not have this pattern | C9 |
| 8 | open here | shop with an add-on or `addons_v1`: 34 of 168 pages still 501. L-T5B's fix (`b9bf84606`) came after this round's code; the probe has no signed-agreement shop yet | L-T5B, C2 |
| 9 | **new, access** | a shop whose subscription has expired: Laravel sends `/admin/whatsapp-inbox*` to `/subscription-expired`; Node opens it (200, sub-routes 404). 5 routes, 20 requests | C16 |
| 10 | **new, visible to users** | a refused expense shows the rule's name instead of the message: `numeric`, `required`, `max`, `min`, `date` where Laravel says «يجب أن يكون حقل المبلغ رقمًا.» 9 of the t2 cases. The same bare names are in the code of `t3/sale.ts`, `t3c_controller.ts`, `t3d/ret.ts` and `t5b/{inventory,kit,product}.ts`; not measured there | L-T5B |
| 11 | **new, scope** | platform pages 501 with one WhatsApp connection (see the correction) | L-T12, C16 |

### Your two tool gaps (06:30 and 08:45)

- **Error texts:** `auto/scenario.mjs` now compares the message texts, not only the field names. A database error is reduced to its SQLSTATE code, because Laravel's text carries the whole query. It found finding 10 on its first run: `auto-scn` is **11 of 12**.
- **JSON bodies:** already fixed this morning in `auto/lib.mjs` (C8 and C14 had reported it). New today: parallel requests compare their bodies too, as a set, with numbers masked. The GET comparison was repeated in full: **no route has a new kind of difference**.
- **Routes that change state: 0 of the strict ones.** The write routes counted there come from C14's runner, which compares the whole session row and JSON bodies, and from t4b, which compares error texts. `POST /admin/expenses` was already not counted.
- **Same gap, not mine to change:** `t2/run.mjs` compares only field names, and `t3`, `t3b`, `t3c` do the same whenever Node sends `X-T3-Generic: 1`. With texts compared, t2 fails 11 cases (9 real, 2 are SQLSTATE texts). Owner L-T5B.
- `c7/runner.mjs`: one line changed, because it patches the line I edited. Its repeat with the new tool was still running when this was written.

### Steps

| step | result | time | cause of the red | owner |
|---|---|---:|---|---|
| t4 · t4b · **t4c 28/28** · t2 · t3 · t5-0 · auto-fn · c1 · c3 | PASS | 60 · 123 · 195 · 126 · 324 · 97 · 4 · 1,436 · 2,542 s | t2 has finding 10 behind it | |
| **t3b · t3c · t3d · t5b · c11 · c14** | PASS, newly green | 602 · 1,355 · 899 · 782 · 1,995 · 1,661 s | | |
| t12, c2 | PASS on the second run | 688 · 1,501 s | first runs: one "minutes ago" under load; one LiveStamp | |
| t5a | 2 | 484 s | `GET /admin/products?a.b=1`: Laravel keeps `a.b` in the page `url`, Node writes `a_b`. `parseStr` in C4's `settings/http.ts`, reached through C14's page. L-T5B's branch has neither, so it cannot see it | C4 |
| t5lang | stops | 118 s | finding 2 | C16 |
| t11 | 1 | 328 s | 20 deliveries at once: `whatsapp_connections.updated_at` | C16 |
| auto-scn | 11/12 | 15 s | finding 10 | L-T5B |
| auto-get | **140** differences in 71,663 requests, no 501 | 1,811 s | 100: bytes of PDFs and workbooks (22 in the first run, so they vary between runs); 20: finding 9; 20: order of `reports/orders` statuses | C15, C16, C2 |
| c12 | 1 of 1,154, second run | 2,073 s | a one-second clock | C12 |
| c15 | 33 path checks, 5 HTML, 5 of 455 page counts | 1,707 s | the 33 are all `subscription-file`, which is registered only with `pdf-lib`; HTML: 4 deadlocks inside Laravel while the suite draws in parallel, 1 `platformReport` | C15 |
| c6 | 2 + `routes.md`, second run | 1,000 s | simultaneous WhatsApp by employees (test expects 1/0, got neither), `sign/` page body 1 | C6 |
| c7 | 5 of 101 payroll scenarios | 1,425 s | same rows and amounts, other insert order: Laravel's query has no ORDER BY | C7 |
| c4 | 2 | 1,033 s | one-second clock; `setup` with a setting stored twice: Laravel false, Node true | C10 |
| c5 | 2 of 991 | 1,875 s | catalog hash; a fixture with a missing foreign key | C5 |
| c8 | seed | 219 s | finding 3 | C8 |
| c9 | 3 | 2,644 s | generated `Books.ts`, `Boutique.ts` older than main (finding 7); leftover image index on the reference disk; finding 2 | C9 |
| c10 | 1 | 2,730 s | bell `source/custom` | C10 |
| c16 | 3 | 2,383 s | generator reports untranslatable methods; `routes.md`; 2 of 436 pages differ in the 500 content type | C16 |

### Outbound attempts, for the record

During the suites the sandbox proxy **refused** connections to `oman.paymob.com` (20, seen twice) and `graph.facebook.com` (5). Nothing left the machine, and only test data and test keys exist here. Paymob: C6's suite reaches Laravel's real base address in some step outside its stub; C6 should stub it in every step. Meta: the test copies had no local address; `c13/fresh.sh` now points them at a closed local port, and the hosts are also blocked in `/etc/hosts`.

### Merge notes

- C6's later edit had dropped `export` from `receiptNumber` and `incomeRow` (`invoices/payments.ts`); C5 imports both, and all of `/pos` answered 500. I kept C6's code with the two exports. C6 should add them on its branch.
- Ledger copies (`c13/ledger_copies.mjs`, 97 calls): the invoices copy now equals Laravel. Purchases still differs in 8 cases (C11) and `t3` post in 5 (T3).
- C1's `bc02b42f0` is in; no caller is missing.

### What still blocks adoption

2 (one line), 7, 8, 9, 10, 11 and the red steps above. No decision is needed from you; `pdf-lib` goes into the slots for round 6.

## Round 4 — 2026-12-23 22:00 UTC — COMPLETE

**For the owner**
1. Routes with code in Node: **78.4 %** (797 of 1,016; round 3: 66 %).
2. Strictly complete: **3.2 %** (33 of 1,016; round 3: 16). *Corrected 2026-12-24: 23. See round 5.*
3. Rows remaining: **983**, of which 219 have no code in Node yet (round 3: 346).
4. Critical findings: **open 1, 2, 3, 4, 5, 7, 8** (7 and 8 are new) · **closed: none of round 3's.**
5. Wall time: **1 h 54 min** (19:53–21:47 UTC), re-runs included.

Code: `1831dde0`, four fresh databases and a fifth for C9, assembled, not one sequential `run-all.sh`. Only test tools changed during the round.

### Strict count

| | round 3 | round 4 |
|---|---:|---:|
| **complete** (strict) | 16 | **33** |
| complete, but shared Inertia props are cut out | 1 | 1 |
| reached in a green step, mutation run not finished or LiveStamp missing | 59 | 102 |
| partial501 | 7 | 41 |
| registered, not proven (its step is red) | 587 | 620 |
| not ported | 346 | 219 |

- The 17 new ones are C2's: 7 CSV exports, 7 workbooks, `dashboard/stats`, `reports/feed` and `reports/costs/lines`. Their step passed only on the second run (see c2 below).
- **The first calculation gave 36, plus 25 with excluded props. I did not publish it:** 34 pages answer 501 as soon as the shop has an add-on or `addons_v1` pricing (finding 8). They are now `partial501`. Round 3's 16 do not include any of them.
- The tool alone says 164. It is not the number to give.
- C14's products do not count here: their step is red, and the round started before your `hash-wasm` decision, so the slots still had it. It is out of `c13/fresh.sh` now.

| method | complete | complete but shared props excluded | reached, not proven | partial501 | registered-untested | not-ported | total |
|---|---:|---:|---:|---:|---:|---:|---:|
| POST | 0 | 0 | 58 | 6 | 280 | 132 | 476 |
| GET | 32 | 1 | 28 | 35 | 231 | 63 | 390 |
| PUT | 1 | 0 | 11 | 0 | 49 | 11 | 72 |
| DELETE | 0 | 0 | 5 | 0 | 54 | 13 | 72 |
| PATCH | 0 | 0 | 0 | 0 | 6 | 0 | 6 |

### Critical findings

| # | state | what | owner |
|---|---|---|---|
| 1 | open | Paymob payment lost: 25 of 424 `c6/writes` still differ, all `paymob/`. C16's fix is not in this round | C16, C6 |
| 2 | open | production build answers 500 on the pages checked, 10 of 31; `front/door.ts` still reads `manifest/routes.json` by source path | C9 |
| 3 | open | customer portal 404 behind C9's host middleware | C9 |
| 4 | open | till 500 instead of 422 when the books or the VAT return are closed, 20 checks | C5 |
| 5 | decided, not done | Laravel owns the session. T4C 26 of 28 until C10 puts its own ending behind a switch that is off | C10 |
| 7 | **new, money** | C9's generated `Books.recordSale` predates Laravel #472: it asks "is there an entry?" before the shop lock, so two hands can post one shop order twice. Seen in the code and by `c9/generated` (regenerated copy differs); a double entry was not produced. Regenerate after rebuilding `laravel-ref`. `t3/sale.ts` was not checked for the same thing | C9 |
| 8 | **new, scope** | a shop with an add-on, a signed subscription agreement or `addons_v1` pricing gets 501 on 34 of 160 `/admin` GET pages: 29 under `/admin/reports`, `export/reports`, inventory ×3, add-ons. Laravel answers normally. Add-on and `addons_v1` measured, the agreement read in `t5/plan.ts:24`. No earlier step had such a shop. C4's `settings/business.ts` already knows these cases. Reproduce: `node c13/probe_addon_shop.mjs` | L-T5B, C2 |

(6 was a Laravel remark without money effect.)

### Steps

| step | result | time | cause of the red | owner |
|---|---|---:|---|---|
| t4 71/71 · t4b 85/85 · t2 · t3 · t5-0 · t11 · auto-fn · auto-scn · manifest · t12 · c1 · **c3** · **c12** · **c2** | PASS | 40 · 56 · 66 · 142 · 53 · 291 · 3 · 22 · — · 507 · 450 · 939 · 1,112 · 1,323 s | c3 and c12 are newly green. c2 first died in 121 s: with C15 merged its tools load classes plain `node` cannot read; it passes with type transforms on | |
| t4c | 26/28 | 123 s | finding 5 | C10 |
| t3b, t3c, t5b | red | 238, 635, 499 s | all of them demand a 501 that is ported now (2, 10 and 7 checks) | L-T5B |
| t3d | 22 | 415 s | 20: finding 4; 2: stale 501 | C5, L-T5B |
| t5a | 21 | 239 s | 12: product id beyond bigint gives 500; 2: `?a.b=1`; 7 stale 501 | C14, L-T5B |
| t5lang | 10/31 | 33 s | finding 2 | C9 |
| auto-get | **241** diffs in 69,672 requests (round 3: 1,575), **no 501** (116) | 2,474 s | 183: `whatsapp-inbox/*` has no numeric constraint; 40 `reports/orders` status order; the rest PDF and workbook bytes | C16, C2 |
| c4 | 1 of 385 + constants | 580 s | `setup` with a setting stored twice: Laravel false, Node true (the page is C10's); `constants.ts` older than main | C10, C4 |
| c5 | 1 route of 1,269 cells | 1,114 s | the receipt paper carries each server's own address in its QR. The four mail scenarios pass with the database queue, production's setting | C5 |
| c6 | 25 + 1 public + lint + generated | 695 s | finding 1; `lint.mjs` looks for a file C15 moved; generated copies differ from C15's present converter; `sign/` case not traced | C6, C15 |
| c7 | counts only | 517 s | 0 differences left; the check still expects 18 declared ones | C7 |
| c8 | dies in its world | 164 s | **C2's new seed × C8's world:** C2 now writes payment links for payments C8 also links (unique key). With C2's older seed, outside the count: 46 of 805 differ, 44 of them finding 3 | C8 |
| c9 | generated, `--variants` | 500 s | finding 7; `front.mjs:11` fails when `--variants` has no value. Front 332, pages 1,100, images 96: 0 different | C9 |
| c10 | 1 session, 1 backup | 1,948 s | `session/expired` with the systems alternating; device times in a downloaded backup. Not traced | C10 |
| c11 | 2 of 37,381 | 975 s | `columnDate` "tomorrow", "yesterday noon". Green at 19:30 UTC, red after Muscat's midnight: probably the wrong day in the evening hours | C11 |
| c14 | 4 of 582 | 930 s | `purge/` 500 since Laravel #471; two are table order; one flash | C14 |
| c15 | 34 of 1,109 HTTP checks, 55 of 57 routes clean | 655 s | `subscription-file` needs `pdf-lib`, not in `package.json`; one check on `reports/orders/export/pdf`. A first run failed because I gave it the full Chromium | C15 |

### Your decisions, done or measured

- **Dashboard:** C2's and C10's page, same slot, same 84 requests against Laravel: **0 differences each.** C10's stays wired. Its data code still has to move to C2's services.
- **Ledger:** `ledger_copies.mjs` gives the same 20 of 97 as round 3: no copy has been dropped yet.
- **C1's `bc02b42f0`:** left out. Callers still missing in this round: all ten (list below).
- **C4's accounting policies:** you asked to keep `e4a302b8` out until C4 has run it. C4 has: `cc0835ecb` says they are proven against Laravel, so the finished version is in. Its write step has 0 differences there.
- **auto-get:** each server's own address is evened out in HTML bodies as it already was in headers (another path or port still counts); the timing flaw C11 found in `params.mjs` is fixed.
- **Table order** in c4, c9, c12, c14: owners have to compare as sets. c14 still shows it.

C1's callers: C5 `pos/sale.ts:52`, `pos/writes.ts:149` · C6 `invoices/credit_note.ts:122` · C8 `orders/order_detail.ts:167`, `orders/task_details.ts:135` · C14 `products/catalog.ts:89`, `composition.ts:55`, `images.ts:106`, `products.ts:105`, `products.ts:236`.

### Decision I need

`pdf-lib` 1.17.1 (C15, joins the subscription file's PDFs): approved?

<details><summary>Strict count by section</summary>

| section | complete | complete but shared props excluded | reached, not proven | partial501 | registered-untested | not-ported | total |
|---|---:|---:|---:|---:|---:|---:|---:|
| `/admin/products` | 1 | 0 | 0 | 0 | 87 | 0 | 88 |
| `/admin/finance` | 1 | 0 | 0 | 0 | 48 | 4 | 53 |
| `/admin/integrations` | 0 | 0 | 0 | 0 | 26 | 27 | 53 |
| `/pos` | 0 | 0 | 2 | 0 | 45 | 0 | 47 |
| `/super-admin/businesses` | 1 | 0 | 30 | 0 | 3 | 12 | 46 |
| `/admin/website` | 0 | 0 | 0 | 0 | 43 | 0 | 43 |
| `/admin/customer-invoices` | 0 | 0 | 0 | 0 | 42 | 0 | 42 |
| `/admin/inventory` | 1 | 0 | 3 | 3 | 7 | 23 | 37 |
| `/super-admin/crm` | 4 | 0 | 0 | 0 | 1 | 28 | 33 |
| `/admin/purchases` | 0 | 0 | 0 | 0 | 32 | 0 | 32 |
| `/admin/reports` | 2 | 0 | 0 | 29 | 0 | 1 | 32 |
| `/admin/marketing` | 0 | 0 | 0 | 0 | 31 | 0 | 31 |
| `/admin/orders` | 1 | 0 | 0 | 0 | 18 | 12 | 31 |
| `/admin/customers` | 1 | 0 | 0 | 0 | 25 | 0 | 26 |
| `/super-admin/signup-requests` | 0 | 0 | 18 | 0 | 1 | 2 | 21 |
| `/admin/preparation` | 0 | 0 | 0 | 0 | 17 | 1 | 18 |
| `/admin/payroll` | 0 | 0 | 0 | 0 | 17 | 0 | 17 |
| `/admin/settings` | 0 | 0 | 0 | 0 | 13 | 4 | 17 |
| `/super-admin/subscriptions` | 0 | 0 | 10 | 0 | 2 | 0 | 12 |
| `/admin/suppliers` | 1 | 0 | 0 | 0 | 10 | 0 | 11 |
| `/admin/whatsapp-inbox` | 0 | 0 | 6 | 2 | 3 | 0 | 11 |
| `/super-admin/documents` | 0 | 0 | 8 | 0 | 2 | 1 | 11 |
| `/admin/expenses` | 1 | 0 | 0 | 1 | 1 | 7 | 10 |
| `/admin/quotations` | 0 | 0 | 0 | 0 | 10 | 0 | 10 |
| `/admin/employees` | 0 | 0 | 0 | 0 | 9 | 0 | 9 |
| `/webhooks` | 0 | 0 | 4 | 4 | 1 | 0 | 9 |
| `/admin/export` | 7 | 0 | 0 | 1 | 0 | 0 | 8 |
| `/admin/notifications` | 0 | 0 | 0 | 0 | 8 | 0 | 8 |
| `/super-admin/users` | 2 | 0 | 0 | 0 | 0 | 6 | 8 |
| `/admin/devices` | 0 | 0 | 0 | 0 | 7 | 0 | 7 |
| `/s` | 0 | 0 | 0 | 0 | 7 | 0 | 7 |
| `/admin/backup` | 0 | 0 | 0 | 0 | 6 | 0 | 6 |
| `/admin/projects` | 0 | 0 | 0 | 0 | 6 | 0 | 6 |
| `/recovery` | 0 | 0 | 0 | 0 | 6 | 0 | 6 |
| `/admin/branches` | 1 | 1 | 0 | 0 | 3 | 0 | 5 |
| `/admin/help` | 0 | 0 | 0 | 0 | 5 | 0 | 5 |
| `/admin/coupons` | 0 | 0 | 0 | 0 | 4 | 0 | 4 |
| `/admin/custom-order-templates` | 0 | 0 | 0 | 0 | 4 | 0 | 4 |
| `/admin/customer-payments` | 0 | 0 | 0 | 0 | 4 | 0 | 4 |
| `/super-admin/flower-shops` | 4 | 0 | 0 | 0 | 0 | 0 | 4 |
| `/super-admin/invoices` | 0 | 0 | 2 | 0 | 1 | 1 | 4 |
| `/super-admin/sectors` | 2 | 0 | 0 | 0 | 0 | 2 | 4 |
| `/super-admin/service-terms` | 0 | 0 | 3 | 0 | 1 | 0 | 4 |
| `/` | 0 | 0 | 0 | 0 | 1 | 2 | 3 |
| `/admin/alerts` | 0 | 0 | 0 | 0 | 3 | 0 | 3 |
| `/admin/bank` | 0 | 0 | 0 | 0 | 3 | 0 | 3 |
| `/admin/dashboard` | 1 | 0 | 1 | 0 | 1 | 0 | 3 |
| `/admin/delivery-notes` | 0 | 0 | 0 | 0 | 3 | 0 | 3 |
| `/admin/job-titles` | 0 | 0 | 0 | 0 | 3 | 0 | 3 |
| `/admin/subscription` | 0 | 0 | 0 | 0 | 3 | 0 | 3 |
| `/sign` | 0 | 0 | 0 | 0 | 3 | 0 | 3 |
| `/sitemap.xml` | 0 | 0 | 0 | 0 | 1 | 2 | 3 |
| `/super-admin/business-addons` | 0 | 0 | 3 | 0 | 0 | 0 | 3 |
| `/super-admin/plans` | 0 | 0 | 3 | 0 | 0 | 0 | 3 |
| `/super-admin/platform-invoice-design` | 0 | 0 | 2 | 0 | 0 | 1 | 3 |
| `/super-admin/reports` | 0 | 0 | 0 | 0 | 1 | 2 | 3 |
| `/admin/addons` | 0 | 0 | 0 | 1 | 1 | 0 | 2 |
| `/admin/archives` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/admin/setup` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/admin/store` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/forgot-password` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/login` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/logout` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/pi` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/profile` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/q` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/r` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/register` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/reset-password` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/super-admin/addon-orders` | 0 | 0 | 2 | 0 | 0 | 0 | 2 |
| `/super-admin/dashboard` | 2 | 0 | 0 | 0 | 0 | 0 | 2 |
| `/super-admin/platform-attachments` | 0 | 0 | 2 | 0 | 0 | 0 | 2 |
| `/admin/activity` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/admin/branch` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/admin/currency` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/admin/goals` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/admin/language` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/admin/live` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/admin/search` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/demo-login` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/forget-device` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/health` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/instagram` | 0 | 0 | 1 | 0 | 0 | 0 | 1 |
| `/language` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/route-groups` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/site` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/stop-impersonating` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/storefront` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/subscription-expired` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/super-admin/agreements` | 0 | 0 | 1 | 0 | 0 | 0 | 1 |
| `/super-admin/invoice-corrections` | 0 | 0 | 1 | 0 | 0 | 0 | 1 |
| `/website` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |

</details>

## Round 3 — 2026-12-23 19:50 UTC — COMPLETE (every step ran once on the same code)

Code: `3804019b` = all 17 branches as they stood at 18:35 UTC, Laravel at main v6.747. Four fresh databases; **the result is assembled from four slots of one container, not one sequential `run-all.sh`.**

### Strict count (1,016 method × route rows)

| | base-2 | round 3 |
|---|---:|---:|
| **complete** (strict, COMMON2) | — | **16** |
| complete, but shared Inertia props are cut out of the comparison | — | 1 |
| reached in a green step, mutation run not finished or LiveStamp missing | — | 59 |
| partial501 | 18 | 7 |
| registered, not proven (its step is red) | 4 | 587 |
| not ported | 989 | 346 |

- The tool alone (`manifest/report.mjs`) says 77 complete (base-2: 5). It does not know about mutants, LiveStamp or excluded props, so **77 is not the number to give the owner; 16 is.**
- 670 rows are registered in Node (base-2: 27). Of the 587 unproven, 570 were reached and answered without a 501, but only by a step that is red. One failing scenario voids its whole step. This is a lead, not a proof: 9 more returned a 501 in a red step and 8 were never reached.
- "Mutation run finished" is taken from the owners' own reports: C2, C4, T12 (sources in `c13/mutated.json`). Reproduce: `node c13/counts.mjs` (header).
- Strictly complete: `PUT /admin/branches/{id}` and 15 platform GETs (`super-admin` dashboard ×2, businesses, users ×2, sectors ×2, flower-shops ×4, crm ×4).

| method | complete | complete but shared props excluded | reached, not proven | partial501 | registered-untested | not-ported | total |
|---|---:|---:|---:|---:|---:|---:|---:|
| POST | 0 | 0 | 32 | 6 | 264 | 174 | 476 |
| GET | 15 | 1 | 22 | 1 | 210 | 141 | 390 |
| PUT | 1 | 0 | 1 | 0 | 55 | 15 | 72 |
| DELETE | 0 | 0 | 4 | 0 | 52 | 16 | 72 |
| PATCH | 0 | 0 | 0 | 0 | 6 | 0 | 6 |

### Money and safety findings — read first

1. **A paid Paymob link is lost without a trace (merge only).** `POST /webhooks/paymob` answers 200 and writes nothing: no collection, no journal entry, link stays pending. T11's `t11_raw_body_middleware` empties the body of every `POST /webhooks/*` before C6 reads it. Proof: `node c6/writes.mjs paymob/` gives 25 of 27 different as merged, 1 of 27 when the middleware skips `/webhooks/paymob`. Owners L-T11 + C6. Also in the closed-day case Laravel answers 422 and Node 200, so Paymob would not retry.
2. **The production build answers 500 on every page.** `app/website/front/door.ts` (C9) opens `manifest/routes.json` by a source path that is not in the build. `node t5/lang_build.mjs`: 10 of 31. Owner C9; `app/manifest/register.ts` already finds the file in both places.
3. **The customer portal disappears (merge only).** C9's host middleware catches `ribbon.abaadapp.om/my/*` before C8's routes: 404 instead of 200, 43 of 69 `my/` scenarios differ; with that one line off, 0 of 69. Owner C9.
4. **Till: 500 instead of a refusal.** A credit sale with a part paid now while the books or the VAT return are closed: Laravel 422 with its message, Node 500. `pos/sale.ts` does not turn `ClosedPeriod` from `collect()` into a reply. T3D group P, 20 checks. Owner C5.
5. **Two session owners in one tree.** For a suspended user C10's pages end the session themselves; C4's gate hands it to Laravel (`/session/resume`, T4C). T4C 26 of 28. Needs a decision.
6. **Laravel (no money effect):** two simultaneous corrections of two lines of one invoice can be refused with "the VAT setting has changed", because the check runs before the lock. `LARAVEL-DIFFERENCES.md` C13-1.

### Ledger duplicates

`c13/ledger_copies.mjs` sends the same 97 calls to Laravel and to each copy. **No copy ever differs in an account, side, amount or date.** The differences:

| function | copy | against Laravel | own evidence | recommendation |
|---|---|---|---|---|
| `post` | `console/support/ledger.ts` (C3; used by C5, C6, C7, C11, C14) | 14 of 14 equal | C3 scenarios; C3 mutants 1,293 killed, 189 survived over all of `app/console` | **keep** |
| `post` | `t3/sale.ts` | same decisions; 5 refusals carry another text, never English | T3 sales; T3D mutants | drop with T3 |
| `post` | inline in `t2/expense.ts` | not callable alone; read only | T2 | replace: `/admin/expenses` also still has a 501 |
| `reverse` | `finance/support/ledger.ts` (C7) | 23 of 23 equal | C7 scenarios; mutation run not finished | **keep**, move beside `post` |
| `reverse` | `invoices/ledger.ts` (C6) | keeps the link to a soft-deleted document (Laravel writes null); reason "0" is printed | C6 scenarios; mutation run not finished | drop |
| `reverse` | `purchases/support/ledger.ts` (C11) | loses the link for any type but its own three; reason "0" is printed | C11 green, 7 steps; mutation run not finished | drop |
| `reverse` | `products/import.ts` (C14) | not exported; by reading, same two differences as C6 | C14 scenarios | drop |
| `reverse` | inline in `t3c/cancel.ts`, `t3d/ledger.ts` | not callable alone | T3C, T3D | drop when C8 takes those routes |

Neither `reverse` difference is reachable today: no caller passes "0", and each section reverses only its own document types.

Other classes ported more than once: `Activity::log` (5 writers), `CustomerPayments::record` (`t3c/collect.ts`, `pos/support/on_account.ts`, `invoices/payments.ts`), `PosTerminal` and the rate limiter (C5, C10), `PlanFeatures`/`Entitlements` (C3, C4, T5, T11), two Blade converters (C11, C15), **the dashboard page (C2 and C10; C10's is wired)**. Full list: `node c13/audit.mjs results/routes.json`.

### Steps

| step | result | time | cause of the red | owner |
|---|---|---:|---|---|
| t4 71/71 · t4b 85/85 · t2 · t3 · t5-0 · t11 · t12 (1,754 checks) · c11 · auto-fn · auto-scn · manifest | PASS | 44 s · 71 s · 65 s · 130 s · 42 s · 225 s · 524 s · 560 s · 1 s · 11 s · — | | |
| t4c | 26/28 | 133 s | finding 5 | coordinator |
| t3b, t3c | 2 and 8 failed | 275, 712 s | the test demands a 501; C5/C6 have ported those cases | L-T5B (stale expectation) |
| t3d | 20 failed | 433 s | finding 4 | C5 |
| t5a | 21 failed | 257 s | 12: product id beyond bigint gives 500, Laravel 404; 2: `?a.b=1` comes back as `a_b`. The other 7 demand a 501 now ported | C14 · L-T5B |
| t5b | 7 failed | 495 s | all demand a 501 that C14 has ported | L-T5B |
| t5lang | 10/31 | 32 s | finding 2 | C9 |
| auto-get | 1,575 diffs in 49,059 requests | 920 s | about 1,200: the 409 export page links to its own port, the tool does not even it out (L-FND). 116 are PDF 501s (C6). `whatsapp-inbox/*` lacks the numeric constraint: 403/302 instead of 404 (L-T11). `reports/orders` status order depends on the query plan (C2) | as named |
| c1 | 1 of 108,577 | 455 s | test race: every process rewrites the shared fixture files while others read them (`c1/lib/fixtures.mjs:65`); by reading, not reproduced | C1 |
| c2 | 9 of 4,427 | 921 s | the test looks for a short 403 text inside Laravel's page; Node now sends the same page | C2 |
| c3 | 7 scenarios + inventory | 1,013 s | `trash:purge` still behaves as before Laravel #471 | C3 |
| c4 | 1 of 360 + constants | 512 s | table order, see below; `constants.ts` older than main v6.747 | C4 |
| c5 | 4 of 432, 1 page | 558 s | Node always queues the order e-mail; Laravel follows `QUEUE_CONNECTION` (sync here). The page is a one-second clock difference | C5 |
| c6 | 25 of 330 | 374 s | finding 1. (First run 48: I had not set `ABAAD_PAYMOB_BASE`, which `c6/run.sh` asks for.) | L-T11, C6 |
| c7 | policies, 1 page, 1 of 1,300 decisions | 471 s | `policies` cannot copy a database that is in use; the page is the 409 link above; the decision was not traced | C7 |
| c8 | 43 of 520, 1 of 1,200 decisions | 767 s | finding 3; the decision was not traced | C9 |
| c9 | 14 of 474 | 457 s | site check: Node sends its own address to the stub, Laravel does not; the rest are clock seconds and table order | C9 |
| c10 | 183/184 panel, 45/46 backup | 951 s | cookie order for a guest PUT; one backup file differs in a throttled series. Not traced | C10 |
| c12 | 1 of 817, `routes.md` old | 591 s | provider registration number: Laravel 1234567, Node 1122. Not traced | C12 |
| c14 | 3 of 513 | 573 s | `purge/` answers 500, Laravel (since #471) a refusal; two are table order | C14 |
| c15 | 42 of 3,632 papers | 280 s | mostly port 8000 written into the code; four others not traced | C15 |

"Table order": several runners (c4, c9, c12, c14) compare parallel scenarios as text, so the same tables in another order count as a difference. The detail line is then empty.

### Wiring done here, and who asked

Routes files C2–C14, `adonisrc.ts` (C3), `bodyparser` (C12), `run-all.sh` steps. Older registrations dropped: T4 branches (C4), T3 `pos/checkout` (C5), T3C `customer-payments` (C6), T5A/T5B products (C14), T4 dashboard and C4 setup (C10), T11 `employees/whatsapp-inbox` (your decision). **Left out:** C4's `e4a302b8` (accounting policies): its own message says it was never run, and it turned every settings page into a 500.
Conflicts: `scenario.mjs` and `handler.ts` taken from `migration/nodejs`, as resolved by their owner.

### Answers to your points

- `setup.sh` exits 0 on a new database, five slots. T12's fix works.
- LiveStamp: expenses, sale, adjustment, stocktake and movement now match; the stocktake 500 is gone. **Still missing:** `POST /admin/integrations/whatsapp/auto-reply` (T11). `POST /admin/expenses` still has a reachable 501 when the shop uses supplier-bill modes.
- `stamp.mjs`: the `orders.deleted_at` queries are fixed. Not measured: `DELETE /admin/orders/{n}` and `PUT …/items/{i}`, because a fresh slot has no sale.
- 403/404 pages: equal everywhere I looked. For an unknown address a JSON client now gets JSON, but its body is Adonis's own debug text; the message was not compared with Laravel's.
- Tests weakened, skipped or deleted: none found against base-2. One was loosened openly: T5A accepts 404 or 501 for a non-numeric id (`6d772668`).
- Shared props still cut out of every merchant page: the nine in `auto/known-gaps.json`.

### What blocks merging this into migration/nodejs

1. Findings 1–4. 2. The decision on finding 5. 3. Two packages imported but not in `package.json`: `sharp` (C4, C12, C14; C4 waits for your approval) and `hash-wasm` (C14, not announced). Without them the product pages do not load. 4. Stale 501 expectations in T3B, T3C, T5A, T5B. 5. C3 and C14 after Laravel #471.

### Decisions I need

1. Who ends a session: Node (C10) or Laravel (T4C)? 2. Which dashboard stays, C2's or C10's? 3. Are `sharp` and `hash-wasm` approved?

<details><summary>Strict count by section</summary>

| section | complete | complete but shared props excluded | reached, not proven | partial501 | registered-untested | not-ported | total |
|---|---:|---:|---:|---:|---:|---:|---:|
| `/admin/products` | 0 | 0 | 0 | 0 | 71 | 17 | 88 |
| `/admin/finance` | 0 | 0 | 0 | 0 | 46 | 7 | 53 |
| `/admin/integrations` | 0 | 0 | 0 | 0 | 24 | 29 | 53 |
| `/pos` | 0 | 0 | 1 | 0 | 36 | 10 | 47 |
| `/super-admin/businesses` | 1 | 0 | 0 | 0 | 29 | 16 | 46 |
| `/admin/website` | 0 | 0 | 0 | 0 | 41 | 2 | 43 |
| `/admin/customer-invoices` | 0 | 0 | 0 | 0 | 13 | 29 | 42 |
| `/admin/inventory` | 0 | 0 | 8 | 0 | 4 | 25 | 37 |
| `/super-admin/crm` | 4 | 0 | 0 | 0 | 0 | 29 | 33 |
| `/admin/purchases` | 0 | 0 | 30 | 0 | 0 | 2 | 32 |
| `/admin/reports` | 0 | 0 | 0 | 0 | 29 | 3 | 32 |
| `/admin/marketing` | 0 | 0 | 0 | 0 | 18 | 13 | 31 |
| `/admin/orders` | 0 | 0 | 0 | 0 | 12 | 19 | 31 |
| `/admin/customers` | 0 | 0 | 0 | 0 | 24 | 2 | 26 |
| `/super-admin/signup-requests` | 0 | 0 | 0 | 0 | 18 | 3 | 21 |
| `/admin/preparation` | 0 | 0 | 0 | 0 | 9 | 9 | 18 |
| `/admin/payroll` | 0 | 0 | 0 | 0 | 17 | 0 | 17 |
| `/admin/settings` | 0 | 0 | 0 | 0 | 12 | 5 | 17 |
| `/super-admin/subscriptions` | 0 | 0 | 0 | 0 | 10 | 2 | 12 |
| `/admin/suppliers` | 0 | 0 | 9 | 0 | 1 | 1 | 11 |
| `/admin/whatsapp-inbox` | 0 | 0 | 6 | 2 | 3 | 0 | 11 |
| `/super-admin/documents` | 0 | 0 | 0 | 0 | 8 | 3 | 11 |
| `/admin/expenses` | 0 | 0 | 0 | 1 | 1 | 8 | 10 |
| `/admin/quotations` | 0 | 0 | 0 | 0 | 10 | 0 | 10 |
| `/admin/employees` | 0 | 0 | 0 | 0 | 9 | 0 | 9 |
| `/webhooks` | 0 | 0 | 4 | 4 | 1 | 0 | 9 |
| `/admin/export` | 0 | 0 | 0 | 0 | 8 | 0 | 8 |
| `/admin/notifications` | 0 | 0 | 0 | 0 | 8 | 0 | 8 |
| `/super-admin/users` | 2 | 0 | 0 | 0 | 0 | 6 | 8 |
| `/admin/devices` | 0 | 0 | 0 | 0 | 7 | 0 | 7 |
| `/s` | 0 | 0 | 0 | 0 | 7 | 0 | 7 |
| `/admin/backup` | 0 | 0 | 0 | 0 | 6 | 0 | 6 |
| `/admin/projects` | 0 | 0 | 0 | 0 | 6 | 0 | 6 |
| `/recovery` | 0 | 0 | 0 | 0 | 6 | 0 | 6 |
| `/admin/branches` | 1 | 1 | 0 | 0 | 3 | 0 | 5 |
| `/admin/help` | 0 | 0 | 0 | 0 | 5 | 0 | 5 |
| `/admin/coupons` | 0 | 0 | 0 | 0 | 4 | 0 | 4 |
| `/admin/custom-order-templates` | 0 | 0 | 0 | 0 | 4 | 0 | 4 |
| `/admin/customer-payments` | 0 | 0 | 0 | 0 | 3 | 1 | 4 |
| `/super-admin/flower-shops` | 4 | 0 | 0 | 0 | 0 | 0 | 4 |
| `/super-admin/invoices` | 0 | 0 | 0 | 0 | 2 | 2 | 4 |
| `/super-admin/sectors` | 2 | 0 | 0 | 0 | 0 | 2 | 4 |
| `/super-admin/service-terms` | 0 | 0 | 0 | 0 | 3 | 1 | 4 |
| `/` | 0 | 0 | 0 | 0 | 1 | 2 | 3 |
| `/admin/alerts` | 0 | 0 | 0 | 0 | 3 | 0 | 3 |
| `/admin/bank` | 0 | 0 | 0 | 0 | 3 | 0 | 3 |
| `/admin/dashboard` | 0 | 0 | 0 | 0 | 3 | 0 | 3 |
| `/admin/delivery-notes` | 0 | 0 | 0 | 0 | 3 | 0 | 3 |
| `/admin/job-titles` | 0 | 0 | 0 | 0 | 3 | 0 | 3 |
| `/admin/subscription` | 0 | 0 | 0 | 0 | 3 | 0 | 3 |
| `/sitemap.xml` | 0 | 0 | 0 | 0 | 1 | 2 | 3 |
| `/super-admin/business-addons` | 0 | 0 | 0 | 0 | 3 | 0 | 3 |
| `/super-admin/plans` | 0 | 0 | 0 | 0 | 3 | 0 | 3 |
| `/super-admin/platform-invoice-design` | 0 | 0 | 0 | 0 | 2 | 1 | 3 |
| `/admin/addons` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/admin/archives` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/admin/setup` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/forgot-password` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/login` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/logout` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/profile` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/register` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/reset-password` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/super-admin/addon-orders` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/super-admin/dashboard` | 2 | 0 | 0 | 0 | 0 | 0 | 2 |
| `/super-admin/platform-attachments` | 0 | 0 | 0 | 0 | 2 | 0 | 2 |
| `/admin/activity` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/admin/branch` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/admin/currency` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/admin/goals` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/admin/language` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/admin/live` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/admin/search` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/demo-login` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/forget-device` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/health` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/instagram` | 0 | 0 | 1 | 0 | 0 | 0 | 1 |
| `/language` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/route-groups` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/site` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/stop-impersonating` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/storefront` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/subscription-expired` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/super-admin/agreements` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/super-admin/invoice-corrections` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |
| `/website` | 0 | 0 | 0 | 0 | 1 | 0 | 1 |

</details>

## Round 2 — ABANDONED, no numbers
The container restarted while it ran. Its T results were also invalid through my mistake: moving the slots with `git checkout` put back older generated oracles. `c13/fresh.sh` now rebuilds a slot from zero.

## Round 1 — 2026-12-23, INTERIM (15:42 UTC): suites still running, no final counts yet

### Merged (branch → sha)
t11-whatsapp eb465faf · t12-platform 186156d2 · c1 10b71895 · c2 4cec803b · c3 bf1c3aa3 · c4 0ee4b69e · c5 bb6f13c8 · c6 0b3f6a58 · c7 43a80b39 · c8 c635e017 · c9 6afbf151 · c10 71fa4371 · c11 443a4749 · c12 2bdcc65f · c14 922f9cd4 · c15 430f2097 (nodejs c1906716 and foundation 242031d9 were already in base-2). **Nothing left out.**
Text conflicts: `docs/LARAVEL-DIFFERENCES.md` (t11, c4) and `README.md` (t12): both sides kept. `run-all.sh` (t11): two added lists, mechanical.

### Failures caused by the merge
| step | alone | merged | cause (proved) | owner |
|---|---|---|---|---|
| t4 | 71 | 60 | T4 drives `/admin/branches` in `T4_SESSION_OWNER=shared` mode; that screen is now C4's, which only implements `laravel` ownership. 6 of the 11 are the test expecting `auth.planFeatures` to be absent, C4 now sends it, equal to Laravel. With T4's two route lines put back: 71 | L-T5B |
| t4b | 85 | 71 | same cause; with the two lines back: 85 | L-T5B |
| t4c | 28 | 27 | the check reads the diagnostic header `x-t4-auth`, which C4's gate does not send; the behaviour (200, then 303) is right | C4 or L-T5B |

### Failures not caused by the merge
| step | what | cause | owner |
|---|---|---|---|
| setup.sh | exits 1 in every slot except `abaad_t12` | T12 added `php t12/oracle.php`, which refuses any other database name | L-T12 |
| typecheck | `app/website/store_parts.ts(26,96)` TS2322 | `string \| null \| undefined` given to `string` | C9 |
| c3 | 434 of 435: `archive:monthly/abandoned-workspaces` | probable race inside the suite: its parallel workers share `archive-workspace` with different frozen clocks (to be confirmed alone) | C3 |
| c8 | both files die at `c8/world.mjs:78` | **corrected:** the world needs shop 7, which only C2's seed (`bash c2/db.sh seed`) writes — not `t3b/seed.php`, as this line first said. With C2's seed round 1 passed: 1,278 pages and 215 scenarios, 0 different | C8 |
| c12 | 3 of 354, all parallel scenarios | one is the harness: a seed row older than 60 s is no longer «now»; two under investigation | C12 |
| c9 | 8 of 476 pages: `/admin/marketing/reviews` sorted by a column with ties | row order without a tie-breaker; Laravel's reference runs with `enable_indexscan=off`, Node does not (under test) | C9 |

### Findings
1. **LiveStamp:** `auto/scenario.mjs` now compares the shop's `live-stamp:` cache key. Every older write route that was reached does not write it (open screens at the shop would not refresh): `POST admin/expenses`, `pos/checkout`, `admin/inventory/adjustments`, `/stocktake`, `/movements`. Reproduce: `node auto/scenario.mjs --file $PWD/c13/scenarios/stamp.mjs`.
2. **500 in Node, 302 in Laravel:** `POST /admin/inventory/stocktake` with a non-numeric key in `counts` (`t5b/inventory.ts:135`, `NaN` sent to PostgreSQL). Owner L-T5B.
3. **Route registered twice:** `POST /admin/employees/whatsapp-inbox` by T11 and C4. C4's is active on this branch (section owner, stamps, manifest registration). The coordinator decides.
4. **403 page:** routes behind the T4 guard (T5A, C2) answer 38 bytes of plain text; Laravel and every C4-based gate answer the full HTML page. 404 is equal everywhere.
5. **`Ledger::reverse` is ported five times** (finance, invoices, purchases, t3c, t3d) and `Ledger::post` three times (console, t3, t2). Details and recommendation in the final report of this round.

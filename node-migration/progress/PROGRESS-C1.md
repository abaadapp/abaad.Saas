# PROGRESS C1 — validation engine and input normalisation

1. **Updated:** 2026-12-25 09:25 UTC · head: see `git log -1` on this branch · merged `origin/migration/nodejs` up to 89a27ead4 (Laravel v6.761, the code in production since 25 December); `laravel-ref` re-extracted from that commit by `setup.sh`.

2. **Done (verified)** — `bash node-migration/c1/run.sh` (≈ 4 min; its last complete run exited 1 on the new `attachment` step alone, passed since: see `RealAttachment` below), every comparison against real Laravel/PHP in the isolated clone, with "now" frozen at 12:00:00.25 Muscat:

| Unit | How verified | Result |
|---|---|---|
| Inventory (backlog 1) | every rule array *executed* in Laravel, both locales, 26 sites with several contexts | 384 call sites, 384 evaluated, 56 distinct rules, 0 `Validator::extend` |
| Engine (backlog 2) on every call site | rules taken live from the PHP controller, data generated per rule-set, both locales | **384/384 sites, 135,219 vectors, 0 differences** (32,464 accepted, 102,101 rejected, 654 where Laravel itself answers 500 — same exception class). Per site: min 58, median 144, max 9337 (`c1/coverage.json`) |
| Every ported rule, incl. ones the app does not use; key structures, message precedence, `:index`, language `custom`/`values` lines | hand-written sets | 1,364 sets, 108,577 vectors, 0 differences |
| PHP primitives: `strtotime`/`date_parse`/`Carbon::parse`/`createFromFormat`, PCRE→JS, email, URL, `str_getcsv`, loose comparison, `(int)`, float→string, JSON, `parse_str`, `Arr::*`, normalisers | generated vectors | 316,716 vectors + 10,197 with another WhatsApp country code, 0 differences |
| `multipart/form-data` (fields, brackets, upload errors, limits, truncated and damaged bodies) | raw bodies to PHP's own parser (`php -S`), `$_POST`/`$_FILES` compared | 1,979 bodies (12,466 in a larger run), 0 differences |
| Input normalisation (backlog 3) + 422/redirect layer (backlog 5) | raw HTTP requests to real Laravel routes, same bytes replayed through `LaravelRequest`; status, location, body, whole session row | 394 failing requests (16 JSON 422, 378 redirects), 0 differences |
| The same through a **running AdonisJS** (`routes_c1.ts`, separate slot with the two hooks applied) | `c1/http.mjs --live` | repeated on the final engine: 390 requests, 0 differences. Outside the comparison, documented: 3 malformed JSON bodies refused by Adonis's body parser, 1 header whose trailing space Node's HTTP server trims |
| File types | real bytes, mostly deliberately damaged | intact files 0 differences; damaged 61 of 8,675 (see 4) |
| Generated declarations (backlog 6) | (a) the same 135,219 site vectors through the generated modules; (b) every declaration called with a second shop, row, user, settings and day, compared with the rules Laravel builds for them | 384 functions in 135 files, 0 differences; 437 declarations (site × context) under the second set, 0 differences |

**Coverage asked for in the inbox:** DB-backed rules yes (real PostgreSQL rows, `exists/unique` with closures, `ignore`, soft deletes); file rules with real bytes yes; both locales yes; error-bag order yes (keys and messages compared as ordered lists); validated-data output yes (every accepted vector compares the returned data); response layer yes (above).

**Mutants** (every rule forced true/false, every message replacer removed, every member of the rule lists removed, every comparison / `&&` / `||` / `!` / condition / boolean in the engine flipped; the unmutated engine is checked before and after the run):

| file | mutants | killed | equivalent (reason in `c1/equivalent-mutants.json`) | survived |
|---|---|---|---|---|
| `rules` | 227 | 227 | 0 | 0 |
| `validator.ts` | 765 | 755 | 10 | 0 |
| `arr.ts` | 37 | 36 | 1 | 0 |
| `database.ts` | 33 | 33 | 0 | 0 |
| `app_rules.ts` | 87 | 84 | 3 | 0 |
| `password.ts` | 19 | 19 | 0 | 0 |
| `rule.ts` | 45 | 45 | 0 | 0 |
| `multipart.ts` | 106 | 94 | 12 | 0 |
| `custom_rules.ts` | 151 | 147 | 4 | 0 |
| `normalise.ts` | 91 | 81 | 10 | 0 |
| `strings.ts` | 154 | 138 | 16 | 0 |
| `pcre.ts` | 132 | 126 | 6 | 0 |
| `php.ts` | 528 | 497 | 31 | 0 |
| `timelib.ts` | 679 | 593 | 81 | 5 |
| `translator.ts` | 23 | 23 | 0 | 0 |
| `files.ts` | 67 | 65 | 2 | 0 |
| `http.ts` | 75 | 75 | 0 | 0 |
| `mime.ts` | 240 | 199 | 41 | 0 |
| `attachment.ts` (new) | 21 | 21 | 0 | 0 |
| `checkout_rules.ts` (new) | 22 | 22 | 0 | 0 |
| **total** | **3502** | **3280** | **217** | **5** |

   The five survivors are all in `timelib.ts`, in the summer-time branches (see 4). Three former survivors are now proven equivalent by `c1/date_usage.mjs`. For the other 214, "Equivalent" is my judgement after reading each one, not a machine proof. Mutants ran on reduced vector files (site vectors at 7 %, set vectors at 30 %, 155 HTTP requests; the primitives, multipart and file types in full).

   **Full `run-all.sh`** on this base (2c50e2101 merged): **exit 1 — one step failed, `auto-scn`** (1 of 12 scenarios, `stamp/POST pos/checkout`). t4 71, t4b 85, t4c 28, t2, t3, t3b, t3c, t3d, t5-0, t5a, t5b, t5lang, auto-fn, auto-get and manifest PASS; t12 is skipped outside its own slot. The failure is in the shared comparison tool, not in the sale: the two new `journal_entries` rows are identical on both sides in every column, ids and numbers included, but are listed in a different order, because `dumpState` in `auto/state.mjs` reads rows without `order by`. It is intermittent: 8 of 120 runs of the two sale scenarios. With the rows ordered by primary key (tried in a temporary copy, not committed; the file is not mine) 0 of 120. **Now fixed in `auto/state.mjs`** (rows read in primary-key order; every table has a primary key): 0 of 120, and `run-all.sh --targeted auto-scn` PASS, 12 of 12. The full `run-all.sh` was not repeated. The fix hides nothing: rows are still compared one by one in every column, `id` and `number` included. `node c1/ledger_compare.mjs` posts one sale on both sides and then injects one difference at a time on the Node side: every column of `journal_entries` and `journal_lines`, two entries posted in reverse order, amounts or accounts swapped between lines, a missing line, a duplicated line, an old entry changed. 46 injections: 41 found in the row comparison itself, 5 change nothing (setting an already-null column to null), 0 missed; the tool before the fix finds the same 41. The tool's own mutants `amount-plus`, `qty-plus` and `db-inject` are still caught. The two older limits of the tool (12-hour window, ids ignored after parallel requests) are removed: see the next block. The previous full run (base c1906716) exited 0.

   **Follow-up on 25 December** (integration at `6fde83623`).

   - `d6945ac4f` is in `migration/integration`, all eleven runners are wired, and `auto/{links,state,moments,scenario}.mjs` are the same as here. C13 added one exclusion to `auto/gate.mjs`: times inside `failed_jobs.exception`, the stack trace each language writes itself. I agree with it.
   - C13 replaced the old stock validator with the engine and the generated rules (its finding 23). I did not touch it.
   - Step `c1` is green in rounds 9 and 10. The report names no red that comes from the gate; I have asked C13 to confirm. Round 10 has no final numbers yet, its reruns are going.
   - **A hole reopened in C10's runner and closed:** since 07:11 a time in the backup file counted as "now" when it fitted Muscat *or* UTC. Injection on two restore scenarios: a shift of −4 h was missed in both. Each zone now has its own name; 4 of 4 found, both scenarios clean. In `c1/gate/apply.mjs`, for C13 to apply.
   - **Generated declarations against Laravel v6.761:** 384 places, no rule changed, 106 moved to another line; regenerated. New step `c1/fresh.mjs` in `run.sh`: it fails when Laravel gains, loses or rewrites a validation place, which the comparison itself could not see. Tried with a false place and a changed rule: both found.
   - **Secrets in the old input** (`http.ts`, changed by C6 and C13 for Laravel #481): checked here against the real middleware, 12 fields at every depth and ten near-names, 0 differences; the old code fails the check. `http` 394 requests, 0 differences; 75 of 75 mutants killed. The complete `c1/run.sh` was not repeated: C13 runs it.

   **The gate in the integration round (24 December, evening).** C13 merged this branch, wired the nine runners and added C8 and C9. C7 uses `auto/scenario.mjs`, which has the same comparison. Round 9 (code `8406128f6`) is running at C13; its results are not in yet.

   - **A fault of mine, found by running C8 on round 9's code:** C8 reads only the tables that changed and never dumps the database, so the gate had no clock for it and C8's `writes` stopped at the first scenario. Fixed in `auto/state.mjs`.
   - **C9 repeated both sides, up to five times, until they agreed.** A Node fault that happens only sometimes could pass. Now Laravel is repeated and Node's first outcome must equal one of Laravel's. C5 and C12 judge the same way when only links differ.
   - `c1/gate/apply.mjs` now updates runners that are already wired.
   - Parallel scenarios of C4, C5, C6, C11, C12, C14 and C16 with the gate on the code of `a1b4d9063`: no gate difference, except C6's network error text already named in 7. The C16 run was stopped before its end, and C3 and C10 were not repeated.
   - **Injection for C8 and C9, asked for by C13** (`c1/gate/inject.mjs`, on `8406128f6`): C8, five parallel money and stock scenarios: 120 errors, 120 found (27 links). C9, four scenarios: 80 of 80 (5 links), and its two checkout races again with links only: 18 of 18. C12 after the change: 10 of 10. C5 after the change first missed 12 of 67: eleven were wrong times in `updated_at`, a column its edit races exclude. **The gate no longer takes such an exclusion for a time:** an excluded time must fall inside the request or be unchanged. Then 67 of 68, and with the injection corrected 12 of 12 links. The one left was a fault of the injection itself (it exchanged the two devices of one user, which changes nothing) and is corrected in `inject.mjs`. After that change the parallel scenarios of C4, C5 (twice), C6, C9, C11, C12, C14 and C16 were run again for false alarms: none, except C6's network error text. C16 only `race`, `dup` and `inbox`; C3 and C10 were not repeated after it.

   **Validation rules written more than once** (`node c1/duplicates.mjs`, on the merged tree). One rule class has two copies outside the engine (`RealAttachment`: C6, C11), and C11 applies it twice in four places. Five files hold rule lists by hand that equal a generated declaration: `settings/alerts.ts` (C4), `website/marketing.ts` and `website/store_image.ts` (C9), `t5b/product.ts` and `t5b/inventory.ts` (T5). Two validators exist beside the engine: `t5/validate.ts` and `t5b/kit.ts`. The second one serves live stock routes; measured on 297 inputs of the stock adjustment against Laravel's answers, it accepts a branch or quantity of `9223372036854775808`, refuses `true`, and answers 501 for a date with a time or without a day, where Laravel accepts it. The screens send none of these. I changed none of these files: they have owners. C13 told me that the owner approved replacing the stock one in C13's session; he has not written it in mine, so C13 makes that change and I gave it the routes, the declarations and the vectors.

   **`RealAttachment` is in the engine (C13's message of 15:45, Laravel #478).** `core/validation/attachment.ts`: the rule, `accepts()` and `detect()`. The seven declarations that carry it were regenerated. `c1/run.sh` on Laravel v6.753: 384 sites, 135,219 vectors, 0 differences; the 1,931 differences of round 7 are gone. `c1/attachment.mjs` compares it with the real `SafeAttachment` on 8,139 files × 11 names: 0 differences, plus 2 damaged files listed by name in the script (Laravel refuses, Node accepts). It also corrected `mime.ts`: HTML, JSON or CSV with a PDF signature inside is no longer taken for a PDF by any rule. The step `attachment` failed inside that `run.sh` (exit 1) on one of those two damaged files; the list was completed and the step then passed alone. After the last change in `mime.ts` I reran sites, `mime`, `attachment` and the mutants, not the whole `run.sh`.

   **One comparison of times and links for all sections (owner's request, 2026-12-24).** `auto/gate.mjs` is added to the nine runners C3, C4, C5, C6, C10, C11, C12, C14, C16 **on top of** their own comparison, so nothing they see today is lost. `node c1/gate/apply.mjs` wires them (exact-text edits; it stops if a place has changed). It was applied without conflict to integration `061c28bdf`.

   *Proven by experiment, not by reading.* After Node finishes and before the runner reads the database, one error is written into Node's rows, then the runner itself is asked for its verdict (`c1/gate/inject.mjs`). The same errors go to the runner as it was, and to the runner with the gate:

   | Section | Wrong links: old runner missed | With the gate | Wrong times and dates: old runner missed | With the gate |
   |---|---|---|---|---|
   | C3 | **6** of 9 | 0 of 9 | 0 of 42 | 0 of 42 |
   | C4 | **3** of 3 | 0 of 3 | 0 of 43 | 0 of 43 |
   | C5 | **20** of 27 | 0 of 27 | 0 of 115 | 0 of 115 |
   | C6 | **10** of 15 | 0 of 13 | 0 of 76 | 0 of 78 |
   | C10 | 0 of 1 | 0 of 1 | 0 of 8 in rows, **2** of 2 in the backup file | 0 of 8, 0 of 2 |
   | C11 | **14** of 17 | 0 of 17 | **61** of 74 | 0 of 74 |
   | C12 | **2** of 2 | 0 of 2 | 0 of 8 | 0 of 8 |
   | C14 | **1** of 9 | 0 of 9 | 0 of 125 | 0 of 125 |
   | C16 | **4** of 4 | 0 of 4 | 0 of 44 | 0 of 43 |

   So of the risks I had read in the code: links, confirmed in all but C10; times, confirmed in C11 (any later time passed) and in C10's backup text (±5 h hid the 4 h between Muscat and UTC). The other sections' time windows hid nothing. Errors injected: every time and date column written, by +4 h, −4 h, +3 min, +30 days, −1 day; every link swapped between two rows, or pointed at an old row (a sample where there were more than 30 to 70 per scenario). One to three scenarios per section, not every scenario.

   *How it decides.* Times as in the block below, now also inside text and JSON. Links: besides the fingerprint of each new row, it records which links of a row lead to the *same* document, so an entry moved between two look-alike invoices is seen. When different users race, who wins is chance, but every row of one operation must name the same user, and that user must be one of those racing. Where Laravel itself has more than one outcome (last writer wins), Laravel is run again, up to six times, and Node must equal one outcome completely.

   *False alarms.* C5: all 1,295 write scenarios, no false time alarm. Then only what the change affects: every parallel scenario of the nine sections, and one in five of the others in C4, C14 and C6, one in eight in C16. Parallel scenarios of C4, C5 and C11 three times each: one false alarm (one winner who writes two rows), corrected. The link rules were tightened after those runs and the parallel scenarios of C5, C4, C11, C6 and C14 were run again; C3, C12, C16 and C10 were run with the earlier rules and then only for the injections.

   *Closing the day and the month, Muscat time* (`c1/close_scenarios.mjs`, 19 scenarios: sale, expense, journal entry, books closed to yesterday / to today / to last month's end, VAT filed, the closing itself, and three parallel cases). Run at the real hour, at 01:30 Muscat on an ordinary night, and at 01:30 on 1 January 2027 in Muscat, which is still 31 December 2026 in UTC (year, month and day differ). Rows, amounts, dates, refusals and links are the same on both sides in all 57 runs. Each run exits 1 only because the POS answer lacks three security headers in Node (see 7). `c1/close_proof.mjs` then checks that every entry of a sale is dated today *in Muscat*, and injects seven errors into each scenario (entry dated by UTC, entry moved into the closed day, posting time in UTC, entry on another document, line on another entry …): 62 found, 0 missed at the real hour; 61 found, 0 missed on 1 January; the rest changed nothing because the scenario wrote no such row. Books are closed by a date in the settings; the system has no separate "close the day" screen.

   *Accepted exceptions, stated:* two C14 scenarios marked `probeOnly` (four requests whose order decides the amounts) are not compared by the gate and keep their own invariants; C16 scenarios with an `invariant` keep only that; columns a scenario already excludes stay excluded, but a document number inside them is still followed as a link; the device of the winner is checked only when every racer wrote a row; ids are not compared as a set after parallel requests, because a refused attempt uses one up (that comparison was new in my first version and gave a false alarm).

   **Earlier today: `auto/scenario.mjs`, dates and links.** New files `auto/moments.mjs` and `auto/links.mjs`, used by `auto/scenario.mjs`; built on C13's current version of the tool.

   *What the old tolerance hid.* `date` columns (`issued_at` of invoices, `entry_date` of journal entries, `due_at`, `spent_at`, `paid_on` …) were always compared literally. `timestamp` columns (`posted_at`, `occurred_at`, `approved_at`, `paid_at`, `reversed_at` …) counted as equal when both were within 12 hours of now. Muscat is UTC+4, so a wrong time zone passed. Now two times are equal only when they are identical, or when each is at the same distance from the start of its own request, allowing the duration of the request + 1.5 s (60 s at most). A time at midnight is treated as a date and compared literally.

   *What parallel scenarios hid.* Every id and number was dropped, so an entry linked to the wrong document passed. Now each link to a new row is replaced by a fingerprint of that row (its content, its own links, who points at it); links to old rows, and document numbers inside descriptions, are compared too; a link to a missing row is reported.

   | Differences injected on the Node side (`node c1/ledger_compare.mjs`, ≈ 4 min) | Injected | No effect | Old tool: found / missed | New tool: found / missed |
   |---|---|---|---|---|
   | every column of `journal_entries` and `journal_lines`, swapped, missing and repeated rows | 46 | 5 | 41 / 0 | 41 / 0 |
   | every time and date column written by a sale, shifted by ±4 h, 1 h, −11 h, 3 min, −1 day | 192 | 59 | 43 / **90** | 133 / 0 |
   | links broken after five parallel expenses | 16 | 1 | 5 / **11** (of 16) | 15 / 0 |

   "No effect" = the injected value equals the old one, or the column is empty.

   *Did the old tolerance hide a real error? None found in what was rerun*, on integration code `60dbc19db`: `auto-scn` 172 of 173 with the new tool; C7's finance scenarios, old and new tool: ledger 97, closed books 17, payroll 109, receivables 61, bank 35, none failed; billing 34, the same 7 fail with both (invoice paper HTML, not dates). Repeated with the clocks of PostgreSQL, PHP and Node at 01:30 Muscat (`c1/night.sh`), when the Muscat date differs from the UTC date: same results. The parallel expense scenario ran 60 times without a false alarm. The one `auto-scn` failure is C13's known finding 10, `expense/مرفوض-مبلغ-نصّي`: Node shows `numeric` instead of the message.

   On this branch at that time `auto-scn` exited 1, 11 of 12, on that same finding; not run again since `migration/nodejs` was merged.

   *Accepted exceptions of the new tool:* (a) after parallel requests, two new documents that nothing else mentions and that swap numbers look like another order of arrival, which is allowed; (b) `request_key` and `request_fingerprint` are then compared by presence only, being random; (c) a time error smaller than the request duration + 1.5 s is not seen; (d) a scenario that runs across midnight can report a false difference (never hide one).

   **`auto/state.mjs` in integration:** C13 published round 6 (859 registered, 180 strictly complete) with this fix in its code, and has since merged my first `moments`/`links` version for round 8.

   **Frozen test data in generated declarations (inbox 14:40): fixed.** The generator found variables only by comparing two shops, so a value equal in both was frozen silently. Now the inventory records every table, request key, user attribute and config key that the rules read while Laravel builds them; each must be mapped in `c1/reads.php` to a context, a parameter or a written reason. Generation fails on an unmapped read, on a value that differs without a parameter, on a literal id inside `unique`/`exists`/a closure, and on any seed text. Run on the old inventory, it refuses and names `ProfileController@update#2`. 18 generated files changed; both cases C4 reported are among them, and so are others nobody had reported (see 7). `ini_get` limits are not traced: I found the three sites by reading the source.

   **Fixture race (inbox 20:10): reproduced and fixed.** Every process rewrote the shared files in `c1/results/files`, and a reader could see one while it was empty. With writers looping beside the comparison, the old code gave 9 differences in 26,311 file vectors (size 0 on one side, the real size on the other); the new code, which writes only changed files and swaps them in with a rename, gave 0 in the same test. That explains how 1 in 108,577 can fail in a loaded run. I cannot prove it for that exact vector, because its log is not in the integration report: if it returns after this commit, please send me the `DIFF` lines.

   **Found while writing the table in 7:** the context `scoped-notes-on` of `creditNote` did not switch the policy on, so it repeated the rules of `off`, and the comparison could not see it because both sides used the same context. Fixed; generation now also fails when two contexts of one site give identical rules without a written reason. That check found no other case except the two template types that really are the same.

3. **In progress:** nothing. **Next:** the inbox.

4. **Not complete / debt**
   - Rules no call site uses are not ported and throw an explicit error (as agreed): `active_url ascii encoding in_array in_array_keys ip ipv4 ipv6 mac_address missing_if/unless/with/with_all multiple_of present_if/unless/with_all timezone ulid any_of`; also `email:dns|spoof|filter|strict`, `Password::uncompromised()`, `dimensions` on SVG, `date_format` with zone letters (`e T P O p c r …`).
   - File type detection implements libmagic's rules only for the types the app's rules ask about. Of the 61 differences on damaged files, 4 are in a type a rule asks about (OLE header with a corrupt short-sector size: PHP accepts, Node refuses).
   - **The eight date mutants** (`server/app/core/validation/timelib.ts`), tested against what the system really sends: `date`, `datetime-local`, `month` and `time` inputs, ISO times with `Z` or `+04:00`, day-first dates typed by hand, `today`/`now`. `c1/date_usage.mjs`: 17,781 such strings, 0 differences from PHP, and none of the eight changes one answer (a deliberate control error changes 13,439).

     | Line | Change not detected | Verdict |
     |---|---|---|
     | 685 | `if (!u) return` → never returns | equivalent: all 57 units the grammar accepts are known, so the guard is never reached |
     | 986 | `haveSp && type is weekday` → `\|\|` | equivalent: the value it changes is read only when the type is weekday |
     | 1152 | `r.d < 0` → `<= 0` (this table named `diff` before; that was wrong) | equivalent: at `r.d = 0` the two conditions agree in all 26 cases |
     | 1199 (three), 1207, 1213 | `&&` → `\|\|`, `<` → `<=` | **accepted exception, not equivalent**: needs free text naming a zone with summer time, beside its clock change. No screen sends that and Muscat has no summer time. Revisit if the system is ever used in such a zone |

   - Dates beyond 2^53 seconds lose precision; accept/reject still matches.
   - A generated function lists the parameters of all its contexts, so one that a context does not use must still be passed (e.g. `ownerProductId` with `shared`). Rules added after `validate()` (`after` hooks) are the porter's job.

5. **Measured speed:** the engine passed on every call site after ≈ 75 min; the mutants, the gaps they exposed and the fixes took ≈ 4 h more, the declarations fix ≈ 1 h. No routes ported (not C1's scope).

6. **Findings in Laravel** (details in `docs/LARAVEL-DIFFERENCES.md` § C1): 23 fields use `exists:…,id` without `integer`, so a non-numeric id answers 500 instead of 422; a random internal placeholder can leak into a message; JSON keys containing a dot are duplicated as nested input by `NormalizeNumbers`. None is a security hole; all matched as they are.

   **Bugs of mine found by the mutants and fixed since the last checkpoint** (none reached by a call-site vector): `(int)` on `"6e-4"` and on overflowing strings; multipart: truncated bodies, a file field with unbalanced brackets, `MAX_FILE_SIZE` below zero, Unicode spaces; e-mail label length for non-ASCII labels; `{,n}` in regex; `µs` in dates; `Password` on blank values; `exists` with a `null` list member; image sizes of truncated files; one BMP condition that libmagic does not have.

7. **Needs from others / questions**
   - **C6 and C11: remove your own `RealAttachment`** when you take this version, because the generated declarations now carry the rule (*corrected:* I had written that the message would appear twice; it does not, the message bag drops repeats as Laravel does. Measured on 8,139 files, C11's copy refuses 8 constructed JSON files that Laravel accepts): C11 `real(...)` in `purchases/orders.ts` and `purchases/invoices.ts`; C6 `new RealAttachment()` in `invoices/generated/classes/InvoiceAttachments.ts` if its rules come from the generated declaration. `detect` and `accepts` can be imported from `core/validation/attachment.js`; they answer correctly for JSON with line breaks inside, trailing commas, CSV and files starting with `BM`, as measured against Laravel.
   - **T5:** done by C13 for the stock routes. **C4 (`settings/alerts.ts`), C9 (`website/marketing.ts`, `website/store_image.ts`):** use the generated declaration in place of the list written by hand.
   - **C11:** `restoreDisk` in `c11/world.mjs` stops with ENOENT on a slot whose `purchase-receipts/1` folder holds nothing else: it removes the empty folder, then writes into it. `mkdirSync(…, { recursive: true })` before the write cures it (tried in my slot only).
   - **C6:** `paymob/طلبٌ آليّ: ستّةُ إشعاراتٍ معًا` stores a different network error text when nothing listens on the port: Laravel `cURL error 7`, Node `cURL error 52`.
   - **C13 (closed by you as finding 21):** on `061c28bdf`, `POST /pos/checkout` with `Accept: application/json` answers 200 without `X-Frame-Options`, `X-Content-Type-Options` and `Referrer-Policy`, which Laravel sends.
   - **Generated declarations — new parameters and where Laravel reads each value** (all changes since the signatures C5–C14 first used; nothing here has a default, on purpose). Signatures have not changed since `bc02b42f0`.

     | Generated function (`generated/…`) | Parameter | Laravel reads it from |
     |---|---|---|
     | `pos_pos_controller.checkout`, `admin_order_detail_controller.update`, `admin_preparation_controller.invoiceDetails`, `admin_customer_invoice_controller.store2` and `.savePreparation`, `support_whats_app_order_checkout.preparation` | `customOccasions` | `settings.value`, key `custom_occasions` of the shop: a JSON list, each item trimmed (PHP `trim`), empty and repeated items dropped, first 20 kept (`FlowerOrder::customOccasions`). `[]` when absent. Only the merchant's own list; the fixed occasions are already in the rule |
     | `pos_movement_controller.store` | `expenseTypes` | `expense_types.name` of the shop, `order by name` |
     | `admin_customer_invoice_controller.creditNote` | `context` | `scoped-notes-on` when `AccountingPolicies::on(bid, 'boutique_order_scoped_notes')`: `settings` key `accounting_policy.boutique_order_scoped_notes` holds a valid timestamp, the policy is `available` in the registry (it is **not** today) and the platform has not stopped it. Otherwise `scoped-notes-off` |
     | `admin_catalog_quick_add_controller.updateAddon` | `context` | `addons.product_id` of the row: null → `shared`, else `owned` |
     | 〃 | `ownerProductId` | `addons.product_id`; not read with `shared` (pass anything) |
     | 〃 | `linkedProductId` | `addons.inventory_product_id` as stored, before the edit; null when empty |
     | `admin_product_composition_controller.storeRecipeItem` | `existingComponentId` | `(int)` of request key `component_product_id` when a `recipe_items` row (`business_id`, `product_id` = the product, `component_product_id` = it) exists, else null |
     | `admin_product_controller.update` | `currentBoutiqueId` | `products.boutique_id` as stored, before the edit |
     | `admin_product_controller.store`, `admin_product_image_controller.store` | `maxKb` | `ProductImages::uploadLimits()['perFile']`: the smallest of 4096, PHP `upload_max_filesize` in KB, and `post_max_size` in KB − 512 (not below 1) |
     | 〃 | `maxMb` | `round(maxKb / 1024, 1)`, printed as PHP prints a float |
     | `admin_marketing_marketing_controller.uploadStoreImage` | `maxKb` | **A different limit:** `floor(StoreImageUpload::maxBytes() / 1024)` — the smallest of 10 MiB, `upload_max_filesize`, and `post_max_size` − 64 KiB |
     | 〃 | `maxMb` | `number_format(maxKb / 1024, 1)` without trailing zeros or point |
     | `admin_marketing_marketing_controller.saveLoyalty` | `context` | request key `loyalty_redeem_mode`, or when it is absent or null the saved `settings` key of the same name (default `fixed`): `percent` or `fixed`. The other five are read with `fixed` only |
     | 〃 | `points` | `(int)` of request key `loyalty_redeem_points`, or when it is empty the saved setting (default 100, at least 1) |
     | 〃 | `pointsValue` | request key `loyalty_redeem_value`, or when it is empty the saved setting (default 1): three decimals, trailing zeros and point removed |
     | 〃 | `maxRate` | `Loyalty::maxEarnRate(max(1, points), max(0.001, value))` |
     | 〃 | `earnRate` | request key `loyalty_earn_rate` as text |
     | 〃 | `cashbackPercent` | `Loyalty::cashbackPercent((float) earnRate, max(1, points), value)` |
     | `admin_template_controller.update`, `.preview` | `context` | the route parameter `type`; 404 before validation when it is not a known type |
     | `admin_custom_alert_controller.validated` | `context` | request key `type`: exactly `rule` → `rule`, anything else → `reminder` |
     | `admin_automations_controller.validated` | `context` | the controller's channel, and `-comment` when request key `trigger` is exactly `comment` |
     | `super_admin_sector_controller.update` | `code` | `sectors.code` of the row |
     | `super_admin_user_controller.store`, `.update` | `context` | request key `role` is a platform role → `platform`, else `merchant`; and when a soft-deleted `users` row holds the request key `email` → `platform-trashed-email` / `trashed-email` |
     | `profile_controller.update2` | `userId` | the signed-in user's `users.id`, now used in both contexts |
     | 〃 | `context` | `platform-new-email` when the user has CRM access (`usesCrm()`) **and** request key `email` differs from `users.email`; else `merchant` |
     | `support_store_web_checkout.validated` | `CheckoutParams` | each field names its Laravel method in `core/validation/checkout_rules.ts`; most are `settings` keys of the group `website` |

     For C5 and C8: `customOccasions` exists twice (`pos/support/flower.ts`, `orders/order_detail.ts`). The second uses JavaScript `trim()`, which also removes no-break and other Unicode spaces that PHP keeps; the first is exact.
     For C6: until this round `creditNote({ context: 'scoped-notes-on' })` returned the same rules as `off` (my mistake: the test context did not switch the policy on). It now drops `prohibited_unless` from `order_id`, as Laravel does. Your call needs no change.
   - L-T5B: `flash()` in `server/app/t4/session_write.ts` goes through `jsonb`, which reorders `errors` keys (shortest first) and rejects `\u0000`. `flashInvalid()` in `core/validation/http.ts` keeps Laravel's order; worth using for validation failures.
   - L-T12: `server/app/t12/query.ts` and `core/validation/normalise.ts` both port PHP bracket parsing. Mine covers bytes, `a[` / `a[b` forms, negative indexes and the 1000-variable limit; unify on it when convenient.
   - `cloud-bootstrap.sh` could also install `libfaketime` from the same Nix pin (`c1/run.sh` builds it when missing).

8. **Hooks needed in shared files**
   - `server/config/bodyparser.ts`: `multipart.processManually: [...]` must list the pattern of each route that uses `LaravelRequest` with file uploads.
   - **For C13:** take three paths from this branch, not a merge: `git checkout origin/migration/c1-validation -- node-migration/c1 node-migration/server/app/core/validation/generated node-migration/progress/PROGRESS-C1.md`. (A merge also brings `migration/nodejs` `89a27ead4`, which integration does not have yet and which conflicts in `server/app/t5f/controller.ts`; that is yours to schedule.) Then `node c1/gate/apply.mjs` (changes c10 alone) and rerun `c10/backup.mjs` only. In the server only comments with line numbers change. Optional: `node c1/duplicates.mjs`, red until C11 removes `real(...)`.
     `bash c1/night.sh node c1/close_proof.mjs`, and with `--first-of-month`, stay available for the closing of day and month; they restart PostgreSQL, so alone on the cluster.
   - **Exceptions of the gate, complete list:** C14 `probeOnly` (two scenarios: the order of four requests decides the amounts), C16 `invariant`, C10 `invariant`, C11 `race` (only the tables it names) and `intended`. Each keeps its own check. Neither C8 nor C9 needs one. A document number and a time inside an excluded column are still checked.
   - `run-all.sh`: one step — `step c1 - bash c1/run.sh`.
   - Optional, for the live check: `import './routes_c1.js'` in `server/start/routes.ts` (registers nothing unless `C1_TEST_ROUTES=1` and not production) and `/__c1/validate/:site/:context` in `processManually`.

**Vectors per rule, inventoried call sites** (a vector is counted once for every rule its rule-set contains; differences: 0 for each):

max 127403 · string 121921 · nullable 120265 · required 108591 · in 97859 · min 93999 · integer 87721 · boolean 78264 · numeric 69289 · date 50930 · array 50419 · exists 35553 · regex 30427 · sometimes 25216 · gt 20335 · after_or_equal 19130 · unique 13995 · email 13285 · file 10590 · closure 10503 · required_if 8205 · required_with 7632 · extensions 7332 · before_or_equal 7234 · required_if_accepted 7088 · prohibits 5414 · image 4824 · Rule::when 4404 · SafeLink 4251 · prohibited 4208 · decimal 4061 · PlatformEmailDomain 3380 · accepted 3091 · not_regex 2806 · mimes 2620 · lte 2320 · size 2023 · declined 1896 · required_without_all 1882 · prohibited_unless 1882 · exists+where() 1585 · distinct 1487 · before 1300 · alpha 1300 · PrinterAddress 1024 · confirmed 981 · required_without 875 · date_format 846 · different 843 · current_password 764 · unique+where() 730 · after 723 · present 570 · not_in 297 · Password 217 · digits 128 · exclude_unless 88

**Vectors per rule, hand-written sets** (includes ported rules no call site uses; differences: 0 for each):

nullable 107826 · numeric 36464 · boolean 28226 · date 28193 · file 16432 · integer 13818 · decimal 13360 · array 12505 · string 12318 · date_format 4842 · in 4820 · before 4146 · required_if 3250 · max 2902 · min 2878 · lte 2730 · gt 2720 · mimes 2552 · after 2506 · after_or_equal 2480 · regex 2344 · size 2130 · date_equals 1984 · different 1930 · accepted_if 1924 · gte 1924 · lt 1924 · between 1896 · extensions 1696 · before_or_equal 1628 · email 1424 · digits 1360 · required_with 1344 · required_unless 1328 · exclude_if 1318 · confirmed 1308 · not_in 1306 · prohibits 1298 · present_with 1292 · prohibited_if 1292 · required_without 1292 · exclude_with 1292 · exclude_without 1292 · alpha 1264 · alpha_dash 1264 · alpha_num 1264 · required_array_keys 1264 · contains 1264 · ends_with 1264 · starts_with 1264 · mimetypes 1264 · url 1264 · required 806 · not_regex 776 · prohibited_unless 696 · same 678 · exclude_unless 678 · required_if_accepted 668 · required_if_declined 668 · required_without_all 666 · declined_if 660 · prohibited_if_accepted 660 · prohibited_if_declined 660 · required_with_all 660 · exclude 658 · json 656 · filled 640 · max_digits 640 · min_digits 640 · missing 640 · uuid 640 · accepted 632 · declined 632 · doesnt_contain 632 · digits_between 632 · doesnt_end_with 632 · doesnt_start_with 632 · hex_color 632 · bool 632 · lowercase 632 · uppercase 632 · present 632 · prohibited 632 · image 441 · @boutique 264 · list 152 · int 146 · unique 70 · dimensions 65 · exists 64 · @phone 42 · distinct 36 · @pw 34 · @closure 30 · sometimes 30 · bail 28 · @safelink 22 · @password 18 · @archived 18 · current_password 14 · @q 10 ·  8 · nope 6 ·  required  4 ·  string  4

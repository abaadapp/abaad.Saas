# PROGRESS C1 — validation engine and input normalisation

1. **Updated:** 2026-12-24 09:11 UTC · head: see `git log -1` on this branch · merged `origin/migration/nodejs` up to 2c50e2101 (Laravel v6.747); `laravel-ref` re-extracted from that commit by `setup.sh`.

2. **Done (verified)** — `bash node-migration/c1/run.sh` exits 0 (≈ 4 min), every comparison against real Laravel/PHP in the isolated clone, with "now" frozen at 12:00:00.25 Muscat:

| Unit | How verified | Result |
|---|---|---|
| Inventory (backlog 1) | every rule array *executed* in Laravel, both locales, 26 sites with several contexts | 384 call sites, 384 evaluated, 56 distinct rules, 0 `Validator::extend` |
| Engine (backlog 2) on every call site | rules taken live from the PHP controller, data generated per rule-set, both locales | **384/384 sites, 135,051 vectors, 0 differences** (32,457 accepted, 101,941 rejected, 653 where Laravel itself answers 500 — same exception class). Per site: min 58, median 144, max 9337 (`c1/coverage.json`) |
| Every ported rule, incl. ones the app does not use; key structures, message precedence, `:index`, language `custom`/`values` lines | hand-written sets | 1,364 sets, 108,577 vectors, 0 differences |
| PHP primitives: `strtotime`/`date_parse`/`Carbon::parse`/`createFromFormat`, PCRE→JS, email, URL, `str_getcsv`, loose comparison, `(int)`, float→string, JSON, `parse_str`, `Arr::*`, normalisers | generated vectors | 316,716 vectors + 10,197 with another WhatsApp country code, 0 differences |
| `multipart/form-data` (fields, brackets, upload errors, limits, truncated and damaged bodies) | raw bodies to PHP's own parser (`php -S`), `$_POST`/`$_FILES` compared | 1,979 bodies (12,466 in a larger run), 0 differences |
| Input normalisation (backlog 3) + 422/redirect layer (backlog 5) | raw HTTP requests to real Laravel routes, same bytes replayed through `LaravelRequest`; status, location, body, whole session row | 394 failing requests (16 JSON 422, 378 redirects), 0 differences |
| The same through a **running AdonisJS** (`routes_c1.ts`, separate slot with the two hooks applied) | `c1/http.mjs --live` | repeated on the final engine: 390 requests, 0 differences. Outside the comparison, documented: 3 malformed JSON bodies refused by Adonis's body parser, 1 header whose trailing space Node's HTTP server trims |
| File types | real bytes, mostly deliberately damaged | intact files 0 differences; damaged 61 of 8,675 (see 4) |
| Generated declarations (backlog 6) | (a) the same 135,051 site vectors through the generated modules; (b) every declaration called with a second shop, row, user, settings and day, compared with the rules Laravel builds for them | 384 functions in 135 files, 0 differences; 437 declarations (site × context) under the second set, 0 differences |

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
| `timelib.ts` | 679 | 593 | 78 | 8 |
| `translator.ts` | 23 | 23 | 0 | 0 |
| `files.ts` | 67 | 65 | 2 | 0 |
| `http.ts` | 73 | 73 | 0 | 0 |
| `mime.ts` | 136 | 109 | 27 | 0 |
| `checkout_rules.ts` (new) | 22 | 22 | 0 | 0 |
| **total** | **3375** | **3167** | **200** | **8** |

   The survivors are all in `timelib.ts`: five in the DST-gap branches for strings that carry a named zone, three in relative-weekday edge cases. No vector separates them from the original in ≈ 16,000 targeted date strings, and I have no proof that they are equivalent. "Equivalent" is my judgement after reading each one, not a machine proof. Mutants ran on reduced vector files (site vectors at 7 %, set vectors at 30 %, 155 HTTP requests; the primitives, multipart and file types in full).

   **Full `run-all.sh`** on this base (2c50e2101 merged): **exit 1 — one step failed, `auto-scn`** (1 of 12 scenarios, `stamp/POST pos/checkout`). t4 71, t4b 85, t4c 28, t2, t3, t3b, t3c, t3d, t5-0, t5a, t5b, t5lang, auto-fn, auto-get and manifest PASS; t12 is skipped outside its own slot. The failure is in the shared comparison tool, not in the sale: the two new `journal_entries` rows are identical on both sides in every column, ids and numbers included, but are listed in a different order, because `dumpState` in `auto/state.mjs` reads rows without `order by`. It is intermittent: 8 of 120 runs of the two sale scenarios. With the rows ordered by primary key (tried in a temporary copy, not committed; the file is not mine) 0 of 120. **Now fixed in `auto/state.mjs`** (rows read in primary-key order; every table has a primary key): 0 of 120, and `run-all.sh --targeted auto-scn` PASS, 12 of 12. The full `run-all.sh` was not repeated. The fix hides nothing: rows are still compared one by one in every column, `id` and `number` included. `node c1/ledger_compare.mjs` posts one sale on both sides and then injects one difference at a time on the Node side: every column of `journal_entries` and `journal_lines`, two entries posted in reverse order, amounts or accounts swapped between lines, a missing line, a duplicated line, an old entry changed. 46 injections: 41 found in the row comparison itself, 5 change nothing (setting an already-null column to null), 0 missed; the tool before the fix finds the same 41. The tool's own mutants `amount-plus`, `qty-plus` and `db-inject` are still caught. Two older limits of the tool are unchanged: timestamps within 12 hours of now count as equal, and scenarios with parallel requests ignore ids and numbers. The previous full run (base c1906716) exited 0.

   **Frozen test data in generated declarations (inbox 14:40): fixed.** The generator found variables only by comparing two shops, so a value equal in both was frozen silently. Now the inventory records every table, request key, user attribute and config key that the rules read while Laravel builds them; each must be mapped in `c1/reads.php` to a context, a parameter or a written reason. Generation fails on an unmapped read, on a value that differs without a parameter, on a literal id inside `unique`/`exists`/a closure, and on any seed text. Run on the old inventory, it refuses and names `ProfileController@update#2`. 18 generated files changed; both cases C4 reported are among them, and so are others nobody had reported (see 7). `ini_get` limits are not traced: I found the three sites by reading the source.

   **Fixture race (inbox 20:10): reproduced and fixed.** Every process rewrote the shared files in `c1/results/files`, and a reader could see one while it was empty. With writers looping beside the comparison, the old code gave 9 differences in 26,311 file vectors (size 0 on one side, the real size on the other); the new code, which writes only changed files and swaps them in with a rename, gave 0 in the same test. That explains how 1 in 108,577 can fail in a loaded run. I cannot prove it for that exact vector, because its log is not in the integration report: if it returns after this commit, please send me the `DIFF` lines.

   **Found while writing the table in 7:** the context `scoped-notes-on` of `creditNote` did not switch the policy on, so it repeated the rules of `off`, and the comparison could not see it because both sides used the same context. Fixed; generation now also fails when two contexts of one site give identical rules without a written reason. That check found no other case except the two template types that really are the same.

3. **In progress:** nothing. **Next:** the inbox.

4. **Not complete / debt**
   - Rules no call site uses are not ported and throw an explicit error (as agreed): `active_url ascii encoding in_array in_array_keys ip ipv4 ipv6 mac_address missing_if/unless/with/with_all multiple_of present_if/unless/with_all timezone ulid any_of`; also `email:dns|spoof|filter|strict`, `Password::uncompromised()`, `dimensions` on SVG, `date_format` with zone letters (`e T P O p c r …`).
   - File type detection implements libmagic's rules only for the types the app's rules ask about. Of the 61 differences on damaged files, 4 are in a type a rule asks about (OLE header with a corrupt short-sector size: PHP accepts, Node refuses).
   - **Eight date mutants that no test detects** (`server/app/core/validation/timelib.ts`, the port of PHP's date parser). Each line is ported from PHP and agrees with it on all ≈ 16,000 targeted strings; what is missing is a string that proves the line is needed, so a mistake exactly there would go unseen. All need free text in a date field; the app's date pickers send `Y-m-d`, and `Asia/Muscat` has no summer time. Also in `c1/survived-mutants.json`.

     | Line | Change not detected | Input that would reach it |
     |---|---|---|
     | 685 | `if (!u) return` → never returns | a relative number followed by a word that is not a unit (`5 foo`) |
     | 986 | `haveSp && type is weekday` → `\|\|` | `ago` after a special weekday form (`last fri of … ago`) |
     | 1152 | `diff < 0` → `<= 0` | a weekday name together with a negative day offset, when both fall on the same weekday |
     | 1199 (a) | first `&&` → `\|\|` | a local time beside a clock change, in a string that names a zone with summer time |
     | 1199 (b) | second `&&` → `\|\|` | same |
     | 1199 (c) | third `&&` → `\|\|` | same |
     | 1207 | `<` → `<=` | same, exactly one second at the end of the skipped hour |
     | 1213 | `<` → `<=` | same, exactly one second at the change |

   - Dates beyond 2^53 seconds lose precision; accept/reject still matches.
   - A generated function lists the parameters of all its contexts, so one that a context does not use must still be passed (e.g. `ownerProductId` with `shared`). Rules added after `validate()` (`after` hooks) are the porter's job.

5. **Measured speed:** the engine passed on every call site after ≈ 75 min; the mutants, the gaps they exposed and the fixes took ≈ 4 h more, the declarations fix ≈ 1 h. No routes ported (not C1's scope).

6. **Findings in Laravel** (details in `docs/LARAVEL-DIFFERENCES.md` § C1): 23 fields use `exists:…,id` without `integer`, so a non-numeric id answers 500 instead of 422; a random internal placeholder can leak into a message; JSON keys containing a dot are duplicated as nested input by `NormalizeNumbers`. None is a security hole; all matched as they are.

   **Bugs of mine found by the mutants and fixed since the last checkpoint** (none reached by a call-site vector): `(int)` on `"6e-4"` and on overflowing strings; multipart: truncated bodies, a file field with unbalanced brackets, `MAX_FILE_SIZE` below zero, Unicode spaces; e-mail label length for non-ASCII labels; `{,n}` in regex; `µs` in dates; `Password` on blank values; `exists` with a `null` list member; image sizes of truncated files; one BMP condition that libmagic does not have.

7. **Needs from others / questions**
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
   - `auto/state.mjs`: **applied on this branch with the owner's approval (2026-12-24)**, nothing to wire. **For C13:** take this version in the next integration round and run `auto-scn` there; until that round reports it, the fix is verified on this branch only.
   - `run-all.sh`: one step — `step c1 - bash c1/run.sh`.
   - Optional, for the live check: `import './routes_c1.js'` in `server/start/routes.ts` (registers nothing unless `C1_TEST_ROUTES=1` and not production) and `/__c1/validate/:site/:context` in `processManually`.

**Vectors per rule, inventoried call sites** (a vector is counted once for every rule its rule-set contains; differences: 0 for each):

max 127403 · string 121921 · nullable 120265 · required 108591 · in 97859 · min 93999 · integer 87721 · boolean 78264 · numeric 69289 · date 50930 · array 50419 · exists 35553 · regex 30427 · sometimes 25216 · gt 20335 · after_or_equal 19130 · unique 13995 · email 13285 · file 10590 · closure 10503 · required_if 8205 · required_with 7632 · extensions 7332 · before_or_equal 7234 · required_if_accepted 7088 · prohibits 5414 · image 4824 · Rule::when 4404 · SafeLink 4251 · prohibited 4208 · decimal 4061 · PlatformEmailDomain 3380 · accepted 3091 · not_regex 2806 · mimes 2620 · lte 2320 · size 2023 · declined 1896 · required_without_all 1882 · prohibited_unless 1882 · exists+where() 1585 · distinct 1487 · before 1300 · alpha 1300 · PrinterAddress 1024 · confirmed 981 · required_without 875 · date_format 846 · different 843 · current_password 764 · unique+where() 730 · after 723 · present 570 · not_in 297 · Password 217 · digits 128 · exclude_unless 88

**Vectors per rule, hand-written sets** (includes ported rules no call site uses; differences: 0 for each):

nullable 107826 · numeric 36464 · boolean 28226 · date 28193 · file 16432 · integer 13818 · decimal 13360 · array 12505 · string 12318 · date_format 4842 · in 4820 · before 4146 · required_if 3250 · max 2902 · min 2878 · lte 2730 · gt 2720 · mimes 2552 · after 2506 · after_or_equal 2480 · regex 2344 · size 2130 · date_equals 1984 · different 1930 · accepted_if 1924 · gte 1924 · lt 1924 · between 1896 · extensions 1696 · before_or_equal 1628 · email 1424 · digits 1360 · required_with 1344 · required_unless 1328 · exclude_if 1318 · confirmed 1308 · not_in 1306 · prohibits 1298 · present_with 1292 · prohibited_if 1292 · required_without 1292 · exclude_with 1292 · exclude_without 1292 · alpha 1264 · alpha_dash 1264 · alpha_num 1264 · required_array_keys 1264 · contains 1264 · ends_with 1264 · starts_with 1264 · mimetypes 1264 · url 1264 · required 806 · not_regex 776 · prohibited_unless 696 · same 678 · exclude_unless 678 · required_if_accepted 668 · required_if_declined 668 · required_without_all 666 · declined_if 660 · prohibited_if_accepted 660 · prohibited_if_declined 660 · required_with_all 660 · exclude 658 · json 656 · filled 640 · max_digits 640 · min_digits 640 · missing 640 · uuid 640 · accepted 632 · declined 632 · doesnt_contain 632 · digits_between 632 · doesnt_end_with 632 · doesnt_start_with 632 · hex_color 632 · bool 632 · lowercase 632 · uppercase 632 · present 632 · prohibited 632 · image 441 · @boutique 264 · list 152 · int 146 · unique 70 · dimensions 65 · exists 64 · @phone 42 · distinct 36 · @pw 34 · @closure 30 · sometimes 30 · bail 28 · @safelink 22 · @password 18 · @archived 18 · current_password 14 · @q 10 ·  8 · nope 6 ·  required  4 ·  string  4

# PROGRESS C1 — validation engine and input normalisation

1. **Updated:** 2026-12-23 12:05 UTC · head: see `git log -1` on this branch · ≈ 75 minutes of actual work.

2. **Done (verified)** — `bash node-migration/c1/run.sh` exits 0 (2:38 min), every comparison against real Laravel in the isolated clone:

| Unit | How verified | Result |
|---|---|---|
| Inventory (backlog 1) | every rule array *executed* in Laravel, both locales, 26 sites with several contexts | 384 call sites, 384 evaluated, 56 distinct rules, 0 `Validator::extend` |
| Engine (backlog 2) on every call site | rules taken live from the PHP controller, data generated per rule-set | **384/384 sites, 118,688 vectors, 0 differences** (29,601 accepted, 88,473 rejected, 614 where Laravel itself answers 500 — same exception class) |
| Same, other seeds | seeds 2 and 3 | 111,592 vectors, 0 differences |
| Every ported rule, incl. ones the app does not use; key structures, message precedence, `:index`, language `custom`/`values` lines | hand-written sets | 1,331 sets, 107,972 vectors, 0 differences |
| PHP primitives: `strtotime`/`date_parse`/`Carbon::parse`/`createFromFormat` (timelib grammar ported verbatim), PCRE→JS, email (egulias), URL, `str_getcsv`, loose comparison, float→string, JSON, `parse_str`, normalisers | generated vectors | 158,277 vectors, 0 differences |
| Input normalisation (backlog 3) + 422/redirect layer (backlog 5) | raw HTTP requests to real Laravel routes, same bytes replayed through `LaravelRequest`; status, location, body, whole session row | 362 failing requests (16 JSON 422, 346 redirects; form, JSON, multipart, files), 0 differences |
| File types | real bytes, 6,000 deliberately damaged files | intact files 0 differences; damaged 2 of 6,096 (see 4) |
| Generated declarations (backlog 6) | the 118,688 site vectors run again through the generated modules | 384 functions in 135 files, 0 differences |
| Mutants, first two groups | each rule forced true/false, each message replacer removed, each member removed from the rule lists | rules/replacers: all killed except no-ops; lists: 96 mutants, 83 killed, 13 equivalent (reasons in `c1/equivalent-mutants.json`) |

3. **In progress:** operator-level mutants (every comparison, `&&`/`||`, `!`, condition and boolean in the engine). **Next:** triage of its survivors, then the full `run-all.sh` once.

4. **Not complete / debt**
   - The response layer is proven in process with the real request bytes and the real session table, **not yet through a running AdonisJS route**: that needs the hooks in 8.
   - Rules no call site uses are not ported and throw an explicit error: `active_url ascii encoding in_array in_array_keys ip ipv4 ipv6 mac_address missing_if/unless/with/with_all multiple_of present_if/unless/with_all timezone ulid any_of`; also `email:dns|spoof|filter|strict`, `Password::uncompromised()`, `dimensions` on SVG.
   - File type detection implements libmagic's rules only for the types the app's rules ask about. Differences remain on damaged OLE documents and on PDFs whose first bytes match an unrelated signature.
   - Generated declarations hold values computed once on test data when a controller builds them from settings or tables. Two are marked `DYNAMIC` (`MovementController@store` expense types, `SectorController@update` code); others are named in the "في المصدر" line above each function. A porter must read it.
   - `_error_bag` merging with an older unread bag, and PHP's >64-level nesting, follow the source but have no vector.

5. **Measured speed:** ≈ 75 min for the whole engine; no routes ported (not C1's scope).

6. **Findings in Laravel** (details in `docs/LARAVEL-DIFFERENCES.md` § C1): 23 fields use `exists:…,id` without `integer`, so a non-numeric id answers 500 instead of 422; a random internal placeholder can leak into a message; JSON keys containing a dot are duplicated as nested input by `NormalizeNumbers`. None is a security hole; all matched as they are.

7. **Needs from others / questions**
   - **C4 can start on the engine:** API and examples in `docs/VALIDATION-HOWTO.md`.
   - L-T5B: `flash()` in `server/app/t4/session_write.ts` goes through `jsonb`, which reorders `errors` keys (shortest first) and rejects `\u0000`. `flashInvalid()` in `core/validation/http.ts` keeps Laravel's order; worth using for validation failures.
   - L-T12: `server/app/t12/query.ts` and `core/validation/normalise.ts` both port PHP bracket parsing. Mine covers bytes, `a[` / `a[b` forms, negative indexes and the 1000-variable limit; unify on it when convenient.
   - `cloud-bootstrap.sh` could also install `libfaketime` from the same Nix pin (`c1/run.sh` builds it when missing).

8. **Hooks needed in shared files**
   - `server/config/bodyparser.ts`: `multipart.processManually: [...]` must list the pattern of each route that uses `LaravelRequest` with file uploads.
   - `run-all.sh`: one step — `bash "$POC/c1/run.sh"`.
   - Optional for a live check: a test route calling `handle(ctx, …)`, behind the same switch as the other `__t*` routes.

**Vectors per rule, inventoried call sites** (a vector is counted once for every rule its rule-set contains; differences: 0 for each):

max 111036 · string 106099 · nullable 103898 · required 98010 · min 83760 · in 81976 · integer 77942 · boolean 63843 · numeric 60863 · array 48298 · date 45064 · exists 32890 · regex 23109 · sometimes 18903 · gt 18365 · after_or_equal 13534 · unique 12530 · email 12304 · file 9420 · closure 8845 · required_if 8181 · required_with 7626 · extensions 7332 · required_if_accepted 7064 · prohibits 5414 · image 4824 · SafeLink 4251 · decimal 4061 · prohibited 3720 · Rule::when 3423 · accepted 3091 · PlatformEmailDomain 2399 · size 2023 · declined 1896 · not_regex 1718 · before_or_equal 1638 · exists+where() 1585 · distinct 1487 · mimes 1450 · lte 1379 · before 1300 · alpha 1300 · PrinterAddress 1024 · confirmed 981 · required_without_all 941 · prohibited_unless 941 · required_without 875 · date_format 846 · different 843 · current_password 764 · unique+where() 730 · after 723 · present 570 · not_in 297 · Password 217 · digits 128 · exclude_unless 88

**Vectors per rule, hand-written sets** (includes ported rules no call site uses; differences: 0 for each):

nullable 107752 · numeric 36464 · boolean 28212 · date 28193 · file 16432 · integer 13810 · decimal 13360 · array 12489 · string 12314 · in 4820 · date_format 4818 · before 4082 · required_if 3244 · max 2902 · min 2878 · lte 2730 · gt 2720 · mimes 2544 · after 2482 · after_or_equal 2440 · regex 2342 · size 2130 · date_equals 1944 · different 1930 · accepted_if 1924 · gte 1924 · lt 1924 · between 1896 · extensions 1696 · before_or_equal 1628 · email 1424 · digits 1360 · required_with 1344 · required_unless 1328 · exclude_if 1310 · confirmed 1308 · not_in 1304 · prohibits 1298 · present_with 1292 · prohibited_if 1292 · required_without 1292 · exclude_with 1292 · exclude_without 1292 · alpha 1264 · alpha_dash 1264 · alpha_num 1264 · required_array_keys 1264 · contains 1264 · ends_with 1264 · starts_with 1264 · mimetypes 1264 · url 1264 · required 780 · not_regex 776 · prohibited_unless 696 · same 678 · exclude_unless 678 · required_without_all 666 · declined_if 660 · prohibited_if_accepted 660 · prohibited_if_declined 660 · required_if_accepted 660 · required_if_declined 660 · required_with_all 660 · json 656 · exclude 650 · accepted 632 · declined 632 · doesnt_contain 632 · digits_between 632 · doesnt_end_with 632 · doesnt_start_with 632 · filled 632 · hex_color 632 · bool 632 · lowercase 632 · uppercase 632 · max_digits 632 · min_digits 632 · missing 632 · present 632 · prohibited 632 · uuid 632 · image 420 · list 152 · int 146 · distinct 32 · bail 28 · sometimes 26 · unique 22 · exists 20 · dimensions 20 · nope 2

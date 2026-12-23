# Integration report (C13) — newest round first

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
| c8 | both files die at `c8/world.mjs:78` | the world needs customers that only `t3b/seed.php` writes; a clean slot after `setup.sh` has none | C8 |
| c12 | 3 of 354, all parallel scenarios | one is the harness: a seed row older than 60 s is no longer «now»; two under investigation | C12 |
| c9 | 8 of 476 pages: `/admin/marketing/reviews` sorted by a column with ties | row order without a tie-breaker; Laravel's reference runs with `enable_indexscan=off`, Node does not (under test) | C9 |

### Findings
1. **LiveStamp:** `auto/scenario.mjs` now compares the shop's `live-stamp:` cache key. Every older write route that was reached does not write it (open screens at the shop would not refresh): `POST admin/expenses`, `pos/checkout`, `admin/inventory/adjustments`, `/stocktake`, `/movements`. Reproduce: `node auto/scenario.mjs --file $PWD/c13/scenarios/stamp.mjs`.
2. **500 in Node, 302 in Laravel:** `POST /admin/inventory/stocktake` with a non-numeric key in `counts` (`t5b/inventory.ts:135`, `NaN` sent to PostgreSQL). Owner L-T5B.
3. **Route registered twice:** `POST /admin/employees/whatsapp-inbox` by T11 and C4. C4's is active on this branch (section owner, stamps, manifest registration). The coordinator decides.
4. **403 page:** routes behind the T4 guard (T5A, C2) answer 38 bytes of plain text; Laravel and every C4-based gate answer the full HTML page. 404 is equal everywhere.
5. **`Ledger::reverse` is ported five times** (finance, invoices, purchases, t3c, t3d) and `Ledger::post` three times (console, t3, t2). Details and recommendation in the final report of this round.

---
paths:
  - "node-migration/**"
---
# Node.js: what serves the shops since 2026-12-29

AdonisJS 7, TypeScript 6, Node 24, in `node-migration/server/` on branch `migration/integration`. `N/…` in these rules is a file in `node-migration/server/app` there. Owner: session **C13**; its state is `node-migration/progress/SESSION-STATE-C13.md`. Another session works on a branch of its own and tells C13; it never pushes to `migration/*`.

**Who does what now.** Node: every screen, the webhooks, the queue, 30 of 36 scheduled commands. Laravel stays installed: it is the way back, frozen, and cron still runs six of its entries, on purpose: `backup:run`, `trash:purge`, `purge:check`, `pos:printing-watch`, `images:optimize` twice. Same database, files, sessions and `APP_KEY`. The React screens and `lang/` are the same files for both.

## Three kinds of code

1. **Generated** from the Laravel classes: `**/generated/`. Written once by the generators, now edited by hand (step 3 below). Five separate sets, so one Laravel class may have up to five copies.
2. **Hand-written** ports by section (`N/pos`, `N/purchases`, `N/finance`, …), some repeating a rule that a generated copy also holds.
3. **Runtime** that makes PHP's behaviour true in TypeScript: `N/runtime/`, `N/t11/gen/runtime/`, `N/core/validation/`.

So a rule has no single home here. `verify.py where <PhpClass>` lists its places; a change made in one of them is a fault.

| Generated set | Written by | From list |
|---|---|---|
| `N/invoices/generated` | `node-migration/c6/generate.sh` | `node-migration/c6/transpile.php` |
| `N/orders/generated` | `node-migration/c8/generate.sh` | `node-migration/c8/gen.php` |
| `N/website/front/generated` | `node-migration/c9/gen/generate.sh` | `node-migration/c9/gen/roots.php` |
| `N/pdf/generated` | `node-migration/c15/generate.sh` | `node-migration/c15/gen/roots.php` |
| `N/t11/gen/generated` | `node-migration/c16/gen/generate.sh` | `node-migration/c16/gen/roots.php` |

## A change of behaviour (owner, 2026-12-29: Node only, DEC-006)

**Changes are made in Node only.** Laravel on `main` is frozen as the way back until 5 January 2027; then the owner decides on retiring it.

1. A branch of its own from `migration/integration`: Node's code, and the shared `resources/js` and `lang/`. No Laravel half, no merge into `main`.
2. `verify.py where <PhpClass>`: a rule may still have several copies. Change every one, by hand.
3. A file under `generated/` is ordinary code from its first change on: edited by hand, and its generator is **not run over it again**, which would erase the change. Say so at the top of the file.
4. New route: `node-migration/manifest/routes.json` and `node-migration/server/start/`.
5. Proof on Node: the area that changed, and a short regression of selling, money and permissions. Money and permissions stay fully tested. The comparison with Laravel ends with the round of 29 December (bank fixes, WhatsApp pages); after it a difference from Laravel is no longer a fault by itself.
6. No change of the database's shape before 5 January, so that the way back stays safe. After a return to Laravel the new changes are absent and the data stay: tell the owner when a change matters there.

## Going live

- **No merge into `main` while Node serves**: it deploys Laravel and touches the queue's service. No database migration before seven clean days. Both limits are lifted by the owner and C13.
- Node has no automatic deploy: C13 builds a package (`node-migration/deploy/standalone/build.sh`), it is tried alone, and the owner installs it by the written commands. On the server `full.sh check | go | back | show`; the way back takes everyone to Laravel in seconds: `node-migration/deploy/server/full/README.md`.
- The server is one processor and 1 GB. Memory is measured before anything is added to it.

## Open

- Where Node's code and its road to production live after the seven clean days: not decided, not yet put to the owner (C13, 2026-12-29). Until then the code stays on `migration/integration` and packages are installed by hand.
- **Tests that stand alone** exist for selling, stock, money, permissions and isolation: `node node-migration/tests/run.mjs`, under a minute, no Laravel (branch `test/node-stands-alone`, not merged yet). Not covered: website, Paymob, WhatsApp, PDF, payroll, boutiques, points, reports, schedule. There a change rests on what is run by hand. Then: one home for each rule.

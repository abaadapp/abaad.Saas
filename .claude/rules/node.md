---
paths:
  - "node-migration/**"
---
# Node.js: what serves the shops since 2026-12-29

AdonisJS 7, TypeScript 6, Node 24, in `node-migration/server/` on branch `migration/integration`. `N/…` in these rules is a file in `node-migration/server/app` there. Owner: session **C13**; its state is `node-migration/progress/SESSION-STATE-C13.md`. Another session works on a branch of its own and tells C13; it never pushes to `migration/*`.

**Who does what now.** Node: every screen, the webhooks, the queue, 30 of 36 scheduled commands. Laravel stays installed: it is the way back, the **reference** Node is compared with, and cron still runs six of its entries, on purpose: `backup:run`, `trash:purge`, `purge:check`, `pos:printing-watch`, `images:optimize` twice. Same database, files, sessions and `APP_KEY`. The React screens and `lang/` are the same files for both.

## Three kinds of code

1. **Generated** from the Laravel classes: `**/generated/`. Never edited by hand; the next generation erases it. Five separate sets, so one Laravel class may have up to five copies.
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

## A change of behaviour, while Laravel is the reference

**New work is for Node, and is tried on Node** (owner, 2026-12-29, DEC-006). Laravel is only what Node is compared with. The steps below are for a server change that must also survive the way back to Laravel; if it is made on Node alone, say to the owner that going back to Laravel would lose it.

1. In Laravel, with its test. 2. `verify.py where` for every class touched. 3. Regenerate the sets that hold it; `--check` shows that nothing else moved. A class the generator lacks something for is reported as MISSING: write the missing piece in the runtime, not in the generated file. 4. The hand-written ports by hand. 5. New route: `node-migration/manifest/routes.json` and `node-migration/server/start/`. 6. A scenario in the section's `scenarios`, and `verify.py node <domain>`: the same act on both systems, the whole database compared. 7. Both halves go live together, or the way back changes what the shops see.

A difference that is right is written in `node-migration/docs/LARAVEL-DIFFERENCES.md`, never excused in the comparison.

## Going live

- **No merge into `main` while Node serves**: it deploys Laravel and touches the queue's service. No database migration before seven clean days. Both limits are lifted by the owner and C13.
- Node has no automatic deploy: C13 builds a package (`node-migration/deploy/standalone/build.sh`), it is tried alone, and the owner installs it by the written commands. On the server `full.sh check | go | back | show`; the way back takes everyone to Laravel in seconds: `node-migration/deploy/server/full/README.md`.
- The server is one processor and 1 GB. Memory is measured before anything is added to it.

## Open

- Where Node's code and its road to production live after the seven clean days: not decided, not yet put to the owner (C13, 2026-12-29). Until then the code stays on `migration/integration` and packages are installed by hand.
- When Laravel is retired, the reference goes with it. Then: tests that stand alone on Node, one home for each rule, and the generators frozen. Not planned yet; the owner decides when.

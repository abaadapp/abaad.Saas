---
paths:
  - "node-migration/**"
---
# Node.js: what serves the shops since 2026-12-29

AdonisJS 7, TypeScript 6, Node 24, in `node-migration/server/` on branch `node-production`. `N/…` in these rules is a file in `node-migration/server/app` there. Each session releases its own work (below). State of the server and the packages: session **C13**, `node-migration/progress/SESSION-STATE-C13.md`. Nobody pushes to `migration/*` by hand.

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

1. A branch of its own from `node-production`: Node's code, and the shared `resources/js` and `lang/`. No Laravel half, no merge into `main`.
2. `verify.py where <PhpClass>`: a rule may still have several copies. Change every one, by hand.
3. A file under `generated/` is ordinary code from its first change on: edited by hand, and its generator is **not run over it again**, which would erase the change. Say so at the top of the file.
4. New route: `node-migration/manifest/routes.json` and `node-migration/server/start/`.
5. Proof on Node: the area that changed, and a short regression of selling, money and permissions. Money and permissions stay fully tested. The comparison with Laravel ends with the round of 29 December (bank fixes, WhatsApp pages); after it a difference from Laravel is no longer a fault by itself.
6. A change of the database's shape goes with a package that the owner approves (he lifted the wait for 5 January on 2026-12-29), together with `node-migration/tests/world/schema.sql`. After a return to Laravel the new changes are absent and the data stay: tell the owner when a change matters there.

## Merging

**The road is one: a pull request to `node-production`, in the queue** (DEC-008, `docs/engineering/RELEASE-FLOW.md`). Work that began on `migration/integration` before it ends there as below (DEC-007), and goes live by a release request, whose level is that of everything it carries:

```bash
git push -u origin <your branch> && bash node-migration/merge.sh
```

- **In turn:** who finishes first goes in first. The next is put on top of that work, checked again and sent, by itself.
- **It checks for five minutes at most:** selling, money, stock, permissions, isolation, the types, and the screens that changed. A failure or an unfinished check is not merged.
- **The same lines changed twice:** the later session merges `origin/migration/integration` into its branch, keeps the meaning of both, and runs it again. The earlier work is never undone. If both meanings cannot stand together, the owner is asked.
- The area a change touches is still proven by its own test in `node-migration/tests/`, in the same branch.
- **Merged is not live.** The shops see it when the owner approves a merge into `node-production` or installs a package. And the owner's word for prices, plans, accounting, a policy, Saud's shop or deleting data comes before the merge, not after.
- After it: one line to C13 if the change touches the server's settings, the package or the database's shape.

## Going live

- **No merge into `main` while Node serves**: it deploys Laravel and touches the queue's service. The database's shape may change again (owner, 2026-12-29), with a package he approves.
- **A merge into `node-production` installs on the live server by itself** (on since 2026-12-30). So nothing is merged or pushed there without the owner's typed word for that very pull request. `merge.sh` goes into `migration/integration` and installs nothing. How it works, its checks and the way back: `node-migration/deploy/github/README.md`. A package installed by hand is the second road; `full.sh back` takes everyone to Laravel in seconds: `node-migration/deploy/server/full/README.md`.
- The server is one processor and 1 GB. Memory is measured before anything is added to it.

## Open

- Where Node's code and its road to production live after the seven clean days: not decided, not yet put to the owner (C13, 2026-12-29). Until then the code stays on `migration/integration` and packages are installed by hand.
- **Tests that stand alone:** `node node-migration/tests/run.mjs`, a minute and a half, no Laravel. What they cover and what they do not: the README beside them. For the rest a change rests on what is run by hand. Then: one home for each rule.

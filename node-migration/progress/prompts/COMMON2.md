# COMMON2 — addendum for cloud workers C5 and later (read AFTER COMMON.md; where they differ, this file wins)

## Base
- Start from `origin/migration/base-2` (NOT from migration/nodejs): `git fetch origin && git switch -c migration/<your-branch> --no-track origin/migration/base-2`.
  It contains migration/nodejs + foundation tooling + C1 (validation engine) + C2 (reports) + C3 (console, ledger posting, queue compat) + C4 (settings, permissions) as SOURCES MERGED BUT NOT WIRED: the shared files (`server/start/routes.ts`, `adonisrc.ts`, `package.json`, `run-all.sh`) do not import the workers' files yet. Follow the pattern of `c4/hooks.py`: your `<id>/run.sh` applies the hooks it needs to a test copy; you never commit a change to a shared file — list the hook lines in PROGRESS §8.
- Environment: `bash node-migration/deploy/cloud-bootstrap.sh` directly as root (not through sudo), `ABAAD_POC_DB=abaad_<id>`, then `bash node-migration/setup.sh`. Read `docs/FOUNDATION-HOWTO.md`, `docs/VALIDATION-HOWTO.md`, `docs/QUEUE-COMPAT-HOWTO.md`.

## Reuse before porting (the main risk now is two workers porting the same PHP class)
Already ported — import, do not re-port:
- validation + input normalisation + 422/redirect layer: `server/app/core/validation/*` (C1), generated declarations per controller.
- permissions (`Permissions`, `User::allows/may`, `Roles`, `BoutiqueAccess`), `PlanFeatures`, `PlanLimits`, activity log, LiveStamp (`stampLive`): `server/app/settings/*` (C4).
- ledger posting (`Ledger::post`, `Books::recordSale`, chart seeding, closed periods, banks, Paymob clearing), payroll accrual `syncMonth`, Laravel `jobs` row producer/reader, mail content: `server/app/console/**` (C3).
- report readers, `Money`, `ReportingPeriod`, `Profitability`, ledger read side, CSV/XLSX writers: `server/app/reports/*` (C2).
- guard chain, sessions (Laravel stays the session owner — T4C design in README), shared Inertia props, stock ledger for movements/adjustments: `server/app/t4/*`, `t5*` (L-T5B). Read-only for you.
Before porting any `app/Support/X.php` or model method: (1) `git fetch origin && for b in $(git branch -r | grep origin/migration/); do git grep -l -i "<X>" $b -- node-migration/server/app node-migration/progress 2>/dev/null; done`; (2) if someone has it, merge that branch (or import from base) instead; (3) if nobody has it, port it under `server/app/<your-folder>/support/` and add it to **PROGRESS §9 "Ported services"** (PHP class::method → TS file, vectors, mutants). §9 is mandatory: the coordinator unifies from it.
If a function you need from another worker is wrong or missing a case, do not fork it silently: write it in PROGRESS §7 and work around it in your own folder.

## Definition of complete (strict)
A route is complete only when: registered with `registerFromManifest`; every actor × language × HTML/XHR compared by `auto/get-parity.mjs` (reads) or declarative scenarios with full-database diff incl. ledger entries, stock, `activity_logs`, session row and the LiveStamp cache row (writes); concurrency scenario where Laravel takes a lock; tenant/branch isolation; mutants on every guard and every money line killed; no reachable 501. Anything else is reported as partial with its reason. A 501 is never a result.
Money: every amount equal to the baisa, every journal entry line equal (account, side, amount, date, source), document ↔ entry match. Any money difference you cannot explain = stop that route, report, continue elsewhere. Accounting policies stay exactly as Laravel ships them (off by default). Do not fix Laravel bugs you find: match, document in your section of `docs/LARAVEL-DIFFERENCES.md`, flag money/security ones at the top of PROGRESS §6. Known defects being fixed in Laravel (do not treat as required behaviour, tag scenarios `laravel-defect-pending-fix`): duplicate sale posting under concurrent `Books::recordSale` (C3-2), `trash:purge` stopping (PR #471).
Nothing external: payment gateway, WhatsApp/Meta, Google, mail, DNS are stubbed on 127.0.0.1 on both sides or left at a named 501. Never a real send or charge.

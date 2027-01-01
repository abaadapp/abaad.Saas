---
name: verify
description: ABAAD Verify. Prove that a change to Abaad works, by running it, before calling any task done. Backend, frontend, PostgreSQL, real screens in a browser, money, stock, isolation between shops, plans, integrations and Saud's shop. Use after any code change, before a commit that claims a fix, before a pull request, and when the owner asks "is it working?".
argument-hint: "[domain… | nothing = what the change touches]"
---
# ABAAD Verify

A task is complete when its **result was seen**, and the evidence is written. Tests passing is part of that, not all of it. Requested: `$ARGUMENTS`.

`V` below is `python3 .claude/skills/verify/scripts/verify.py`. **Changes are made and proven on Node only** (`.claude/rules/node.md`). The steps on Laravel below are for a Laravel file, which is changed only at the owner's word; the comparison is for a change that must keep the old behaviour, while it still runs.

## Five minutes, on Node (owner, 2026-12-29, DEC-006)

The owner waits five minutes at most for a result. So, by what the change touches:

| Change | Run | Time |
|---|---|---|
| Screens only (`resources/js`) | `npx vitest related --run <files>` and `npx tsc --noEmit` together, then the screen on Node (`node-screens.sh start`, `browser-check.cjs --node`) | about 1 minute |
| Server code on Node | `node node-migration/tests/run.mjs` (a minute and a half, no Laravel), and the scenarios of that action alone (`node c14/writes.mjs import/ --quiet`), not the whole suite | choose what fits in 5 |
| Money, stock, points, isolation, permissions | the same, then the long suite **in the background** | the answer does not wait for it |

At five minutes, answer with what was seen, and name what is still running or was not run. Never "all is checked" before the long one ends; nothing of the last row goes live before it does. Prepare both systems while the code is being written, read the change (review) before the live run, and build once. Laravel's own tests are run only when a Laravel file changed.

**Every screen, in a real browser** (no Laravel, no server, invented data; Node 24, PostgreSQL 16, Playwright):

```bash
SHOTS=/tmp/shots node node-migration/tests/run.mjs --browser screens-ar      # also screens-en, screens-others, acts; nothing = all
```

It builds the screens of this checkout and opens each one of the route list, in its language and direction, on a computer and a telephone: a console error, a failed request, an empty or a sideways screen fails. `node-migration/tests/acts.browser.mjs` types, saves, changes, deletes and sells, and reads the row. **A change of what a person does on a screen adds its act there**, with its refusal. Then open the picture and look: a machine does not see what is ugly or false. On GitHub the workflow `ABAAD Verify` runs all of it on every request.

1. **Scope:** `V plan` lists the domains the change touches, their tests and screens, and whether an independent review is due. Use the domains named by the owner if any. Never the whole suite here: that is CI's work, on the pull request.
2. **Prepare once per cloud session:** `bash .claude/skills/verify/scripts/cloud-setup.sh --pg` (under a minute; PHP 8.4, dependencies, build, PostgreSQL).
3. **Tests:**
   - `V changed`, then `V run <domains>`: SQLite, minutes at most.
   - `V run <domains> --pg` when the domain is money, stock, points, numbering, locks, sessions, a migration, or raw SQL. Production is PostgreSQL. `SKIP` in the output means nothing was proven.
   - The tests that name the class you changed: `grep -rl <Class> tests`.
   - `npx tsc --noEmit` and the Vitest files of the screen, for anything in `resources/js`; `vendor/bin/pint --test <files>` for PHP.
   - Node: once per session `bash .claude/skills/verify/scripts/node-setup.sh <your branch>` (two minutes), then `V node <domains>`. `V where <PhpClass>` first: every copy of the rule must have moved. Name the suites that ran and what they do not cover.
4. **The result itself, by its kind** (table below). For a fix: reproduce the fault first, on the old code, then show it gone.
5. **What must not have moved:** another shop, a closed policy, an existing subscription, shop 5. Name what you compared.
6. **Independent review** if `plan` says SENSITIVE: skill `abaad-review`.
7. **Write the evidence** (form at the end) in the pull request or the report.

| Kind | Seen how |
|---|---|
| Screen | `demo-server.sh start --fresh`, then `browser-check.cjs`; Arabic, `--lang en`, `--phone`; open the picture and look. Then do the action itself in a Playwright script and read the row it wrote |
| Money, invoice, purchase | Before and after: the lines of the entry, debit = credit, the customer's or supplier's balance, the report that shows it, one worked example by hand to the baisa |
| Stock | Quantity in total and per branch, the movement, the cost, the entry; then cancel it and compare with the start |
| Till and printing | The same sale sent twice is one sale; the PDF opened and looked at, long and short, Arabic and English. The printer itself: the owner |
| Isolation, permissions | A second shop asks for the first one's id: refused. A role without the permission: refused by the server, not only hidden |
| Plans, add-ons | Old shop, new shop, with and without the add-on. No price or right changed |
| WhatsApp, Instagram, Paymob | Fakes with real-shaped payloads: signed, badly signed, repeated, out of order, provider down. The real account: the owner |
| Website, store | Phone first; order with and without payment; the address of another shop |
| Behaviour on Node | The same act on both systems and the database compared; then the screen itself at Node's address with `node-screens.sh start` and `browser-check.cjs --node` |
| Speed | Skill `abaad-performance`: number of queries and time, before and after |

Commands, demo accounts, limits of this environment: [reference/commands.md](reference/commands.md). Domains, files and tests: [reference/domains.json](reference/domains.json); add a new core test there, then `V check`.

## Never

- Production, its database or a real provider account. Demo data only.
- "Done", "fixed", "all green" for what was not run. Say `not run` and why.
- A failing test skipped, weakened or run again until it passes. Two runs that differ are a finding.

## Evidence

```
Verified on <commit>, <date>
Domains: …            Laravel: …   Node suites: …   Commands and results: … (counts, engine)
Seen: …               (screens, rows, amounts; pictures for a screen)
Fault before / after: …
Unchanged, compared: …
Not verified, and who can: …
```

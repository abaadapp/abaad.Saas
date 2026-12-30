---
name: abaad-routine
description: Run Abaad's periodic engineering pass - daily, weekly or monthly - read, report, and offer fixes on a separate branch. Use when a scheduled task or the owner asks for the daily, weekly or monthly pass.
argument-hint: "daily | weekly | monthly"
---
# Periodic pass: $ARGUMENTS

Read `docs/engineering/STATUS.md` first. **While its "Freeze" line says a freeze is on, this pass only reads and reports.**

Always: read before acting; nothing on production; never merge, deploy, change a price, a plan or a policy; no repeat of what the last report already said. Quiet day: one line. A fix is one branch `fix/<what>` with one draft pull request, at most **one per pass**, verified by the skill `verify`; first look whether somebody is on it already (open requests, branches, C13). Findings on security go to the owner in the session, never to a public issue.

**daily** (no heavy tests, a few minutes)
0. Who serves, and is anything open: the last lines of `node-migration/progress/SESSION-STATE-C13.md` on `migration/integration`.
1. Last runs of CI, Main Gate, Deploy Main, Notion sync: a failure on `main` first. `gh api 'repos/abaadapp/abaad.Saas/actions/runs?per_page=50'`
2. Open pull requests: red, in conflict, behind `main`, waiting for the owner, silent for two weeks.
3. Open issues: new, or answered by code already merged.
4. The service: only if the environment allows its host, `GET /health`. If not, say that it was not looked at.

**weekly** (the daily, and)
1. Tests that failed and then passed on the same commit in the week's runs: find the cause (`.claude/rules/testing.md` lists the usual ones), fix one.
2. Code that nothing uses, and code written twice: a list with proof (routes, views, commands, schedule, strings, tests, Node). Deleting is proposed, never done here. While Laravel is the reference, a class that only Node's generators read is in use.
3. Speed: the skill `abaad-performance` on two screens in turn; continue its table.
4. Security: `composer audit`, `npm audit --omit=dev`, and `/security-review` of the week's merges.
5. Laravel and Node still agree: did either change alone this week? For each class changed on `main`, `verify.py where`, then `verify.py node` on its domain.
6. Documents: `verify.py check`; then the rules whose code changed this week, and `STATUS.md`.

**monthly** (the weekly, and)
1. Dependencies: outdated and abandoned ones; small updates in one request, a major version as a proposal; Composer, the root `package.json` and `node-migration/server/package.json` each.
2. Structure: the largest and most changed files, circular use, a rule broken in several places.
3. Room to grow: tables and queries that grow with a shop, the queue, memory of PDF and reports, and what the owner reads on the server with read-only commands prepared for them.
4. The report: what changed, what broke and why, speed against last month, open risks, at most five proposals with their cost, and the owner's decisions still open.

Report in Arabic: what needs the owner first, then what was found, what was done with its evidence, what was not looked at.

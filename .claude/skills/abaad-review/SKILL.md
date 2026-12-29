---
name: abaad-review
description: Review a change to Abaad before it is offered for merge - logic, security, permissions, accounting, isolation between shops, old behaviour, test quality, speed - with an independent reader for sensitive changes. Use before opening or updating a pull request, or when asked to review a PR or branch of this repository.
argument-hint: "[PR number | branch | nothing = current change]"
---
# Review a change

Target: `$ARGUMENTS`, or the current branch against `origin/main`. Green CI is a condition to start, not a verdict.

1. `python3 .claude/skills/verify/scripts/verify.py plan` (on the target's branch): domains, and whether it is SENSITIVE.
2. Run Claude Code's own `/code-review` on the target: `medium`; `high` if SENSITIVE. It covers general bugs; the list below is what it cannot know.
3. **SENSITIVE** (money, stock, points, isolation, access, plans, integrations, Saud, deploy): also **one** `abaad-reviewer` agent. Give it the target and the domains only, not your opinion or your explanation of the change. Not needed otherwise.
4. Check each finding against the code or by a test before reporting it. Drop what you cannot show.
5. Fix what is confirmed in your own change, add its test, then `verify`. In somebody else's change: report only.
6. Report: confirmed faults (file:line, how it fails, how grave), questions for the owner, what was not looked at. Post on GitHub only if asked.

## What to ask of an Abaad change

- **Money:** one entry per event, balanced, reversed rather than edited; asked again under the lock; baisa; closed period; VAT per line.
- **Two at once:** double click, two tills, webhook with a retry. Is there a key or a lock, and a test with real processes?
- **Shops:** every query and every incoming id bound to the shop and, where due, the branch. The rule `exists` carries it too.
- **Doors:** the server refuses, not only the button. New route: its permission and its plan gate.
- **Old shops:** nobody's price, right, setting or old figure changes. Shop 5 named.
- **Data:** what does the migration do to rows already there, how long does it lock, can the code before it still run?
- **Words:** Arabic and English, no database text, no secret, nothing private in this public repository.
- **Tests:** would they fail without the change? Do they check the result, or that a line of source exists?
- **Speed:** queries inside a loop, a list without a limit, a new index needed.
- **Node:** `verify.py where <Class>`: did every generated copy and every hand-written port move with it? Was a generated file edited by hand? Did the comparison run, and what did a mask or an accepted difference hide? Is the way back to Laravel still true with this change?

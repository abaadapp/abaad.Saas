# How the work is done

## One task, one coordinator, one branch

- The session that takes a task coordinates it to the end: scope, work, verification, report. The owner speaks to one session.
- State lives on GitHub, not in a conversation: a pushed branch, a draft pull request when there is one, and its text saying what is done, proven, left. Push at every step worth keeping.
- **Before starting:** `python3 scripts/flow/flow.py tasks` shows the open requests and living branches and the files you share with them. Someone on the same work: stop or agree, do not duplicate.
- **Handing over:** branch and commit, done and its evidence, what failed and why, next step, open questions. A new session starts from these without the old conversation.

## Agents

Alone by default. An agent only for reading widely (several areas at once, three at most), for the independent review of a sensitive change (`abaad-reviewer`, one), or for truly separate parts, each with its own files and worktree. Tell it what is known; do not repeat its work. A fact it returns is checked before it is written: on 2026-12-28 a path one of them gave was wrong, and `verify.py check` caught it. Tests: the domains touched, not the suite; the suite is CI's.

## Cloud

Everything except the server, real devices and real accounts can be done in a cloud session: `.claude/skills/verify/scripts/cloud-setup.sh` prepares Laravel, `.claude/skills/verify/scripts/node-setup.sh` both systems side by side. The disk is temporary. Heavy runs take turns with C13's while it works.

## Limits, and what holds them

| | Held by |
|---|---|
| Tests, reading, local demo: no question | `allow` in `.claude/settings.json` |
| Merge (also `python3 scripts/flow/flow.py go`, in that spelling), starting a workflow, tag, ssh: the owner is asked | `ask`, in every mode |
| Push to `main`: refused | `deny` |
| What gets deployed was tested | `ABAAD Verify` before the merge, the checks of `deploy-node.yml` after it |

The patterns catch ordinary commands, not every spelling: they are a reminder, and the rule in `CLAUDE.md` is what binds. Automatic mode is chosen by the owner when starting a session; a repository cannot turn it on, by design of Claude Code. A refused command is not tried another way.

## Tools and connectors

| Tool | Use |
|---|---|
| `gh api` | Requests, issues, runs. In the cloud only REST works |
| Playwright, installed | Real screens, pictures, video |
| Context7 | Current library documentation, when an API is in doubt |
| Notion | Mirror of the GitHub issues (`docs/AI_TASK_SYNC.md`): GitHub is the source, write there |
| Not used without the owner | Anything billed per use or with credits (Firecrawl, image or video generation), managed Code Review on GitHub (billed apart), new services, new permissions |

## A problem that comes back

1. Look for it in issues, closed requests and `git log`: has it been "fixed" already?
2. Reproduce, find the cause, look for the same cause elsewhere.
3. Fix the cause, hold it with a test, verify, write.
4. Cannot be fixed now: an issue with how to see it, its effect, what was tried and what is missing. A weakness in security goes to the owner in the session instead. The weekly pass reads the open ones again.

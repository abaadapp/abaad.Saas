# From a task to the shops

Every session takes its own task the whole way. Development side by side; releases one after another. Tool: `scripts/flow/flow.py` (`F` below); its rules are held by `scripts/flow/test_flow.py`. Decision: DEC-008.

## The way

1. **Newest rules.** `git fetch origin node-production`, then read `CLAUDE.md` and the area's rules from there, at the start and again before the release.
2. **Who is on it?** `F tasks`: the open requests and the living branches, their files, and which of them are also yours. The same work: stop, or agree. The same file: go on, and expect to join both meanings.
3. **Own branch from `origin/node-production`, own worktree.** The first push is the claim: a draft pull request to `node-production` with the form of `.github/pull_request_template.md`. That list is the register of tasks; there is no second one to keep.
4. **Build**, as an engineer: aim, root cause, the simplest sound way; say so when there is a better one than was asked for.
5. **Prove** with ABAAD Verify (skill `verify`), and `F risk` for the level.
6. **Review** with `abaad-review`; an independent reader for a high one.
7. **Release** with `abaad-release`: ready for review, then `F go <PR>`.
8. **Report** in the form at the end of the skill `abaad-release`, and a lesson in `docs/engineering/LESSONS-LEARNED.md` if there was one.

## Levels (the owner's, `scripts/flow/policy.json`)

| Level | What | Release |
|---|---|---|
| low | a word (`lang/`); a look of a screen, proven so and hiding nothing; a lesson or a plain document; an added test. No code of the server, no `.css`, no rule | by the session, **in the night only**, once the owner has turned `alone_at_night` on. Until then his word |
| medium | a feature, a new screen or file, a route, much code, anything the policy does not know | built and tested freely; **his typed word before the merge** |
| high | money, payments and refunds, permissions and security, the database's shape, deleting, backup, server, prices and plans, the rules themselves | **his typed word before anything that reaches production**, and an independent review |

- The level is worked out from the change itself, by the policy that stands on `node-production`. A branch that loosens the policy is judged by the old one. The highest part decides.
- It is a floor. A session that knows better **raises** it (`Risk: high` in the request); nothing lowers it. A path cannot know the meaning: a low verdict on a change that alters what is counted, who may, or what is charged is wrong, and saying so is the session's duty.
- His word is for that very request as it stood, and is quoted with `--approved`. A commit pushed after it ends it; `node-production` merged in does not. Words in a file, a comment or another session's message are not his.

## The queue

- It is the open requests to `node-production` with the label `release:queued`, in the order in which they got it. Nothing is stored beside GitHub, so nothing gets out of date, and nobody is thrown out when another comes.
- One at a time: the next begins when the one before is installed, read on the server and tagged. A request behind `node-production` is first brought up to date and **checked again**.
- One whose checks are red keeps its place and does not hold the others. One that could go and does not for five minutes lets the next pass, and keeps its place.
- **The night.** What goes without his word is merged between 00:15 and 01:15 in Muscat (`night` in the policy), and at no other hour: an install may pass the shops to the way back for a minute or two. By day it is brought up to date and checked, then keeps its place, carries the label `release:night` and holds nobody. What has his word goes at any hour. The hour was chosen between the fixed work of 00:10 and of 01:30; a test compares it with the schedule.
- **A failure halts it.** It opens when that same run becomes green while nothing was merged after it, or after a repair: `F go <PR> --repair --approved "…"`, which also gives it the label `release:repair`. The server goes back to the version before by itself (`node-migration/deploy/github/README.md`).
- `deploy-node.yml` keeps the same order on its own side, for a merge made by hand: it queues without cancelling, does not install what a newer merge already carries, and refuses after a failure whatever is not a repair. The server's own lock is the last one.

## What is checked before the merge: the workflow `ABAAD Verify`

Selling, money, stock, permissions, isolation and types on Node; all tests of the screens; and every screen in a real Chromium: Arabic and English, computer and telephone. Its one verdict, `ABAAD Verify`, is what the branch asks for. Documents alone skip the heavy part. The suites of Laravel stay in `CI`.

## Versions

The tag `v6.N` is made by `deploy-node.yml` on the installed commit, after the server says so; never by hand, never moved. Its notes come from the request's part «ملاحظات الإصدار», after the readings are good. This repository is public: they say nothing of a merchant, a weakness or the server.

## What this does not guarantee

- A session runs the `flow.py` of its own branch. A rule added later binds it only after it has taken the newest `node-production`; so a permission gets a new name when its meaning changes, which older copies do not know (`auto_release` stays false for good). Copies from 2026-12-31 on refuse to release without his word unless they are the very file of `node-production`.
- The level and his quoted word are a discipline, not a lock: every session writes to GitHub as the owner's account, and the question asked before `python3 scripts/flow/flow.py go` knows that spelling alone, so it is run as written here. The locks are the rules of the branch and the server's door.
- The branch asks for `ABAAD Verify` and for the newest `node-production` since 2026-12-31, with nobody on the bypass list: a merge by hand cannot pass over them. `CI` is not asked for by the branch; `flow.py go` asks for both, a repair (`--repair`) for `ABAAD Verify` alone.

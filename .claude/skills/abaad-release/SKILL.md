---
name: abaad-release
description: Take a finished Abaad change through its turn in the release queue - level of risk, the owner's word when due, merge, install, tag, readings, report. Use when a change is verified and is to go live, when asked "what is being released?", or when a release failed.
argument-hint: "[PR number | status | nothing = this branch's request]"
---
# Release: $ARGUMENTS

`F` is `python3 scripts/flow/flow.py`. Rules and reasons: `docs/engineering/RELEASE-FLOW.md`. No session waits for another to release for it.

1. **Ready?** Skill `verify` done and its evidence in the request; `abaad-review` for a sensitive one. `git fetch origin node-production` and read `CLAUDE.md` there again: rules change.
2. **Level:** `F risk`. Think whether it is too low for what the change means; then write `Risk: medium` or `high` in the request. Never the other way.
3. **The owner's word**, unless it is low and `alone_at_night` is on. Ask once, plainly: what changes for the merchants, what was proven, what was not, how to go back, that the shops pass to the way back for a minute or two during the install. Then wait. His words go into `--approved`, as he typed them.
4. Take the request out of draft, and `F go <PR>` **in the background**: it waits for its turn, brings the branch up to date, merges, and stays until the server has been read. `F status` shows the queue.
   It says `later` (and ends with 3) when the request is low, has no word of his, and it is not yet the night: it has its place, so do not wait in a loop. Ask to be woken at the hour it names (`send_later`), and run the same line then. Without that tool, say in the report that it waits.
5. **After it:** the run green, the tag there, the readings `READINGS-OK`, and the changed screen's code served. Only then say «released».
6. **It failed?** Do not merge anything else. Read the run; see what the server says it serves. An unsteady step (network, memory): run the failed job again, once, with the cause named. A fault: the repair or the revert is a request of its own, with `release:repair` and the owner's word. Write the lesson.

Never: a merge around the queue, a tag by hand, a protection or a required check changed, `policy.json` or `.claude/settings.json` loosened without his word.

## Report (Arabic, short)

ما تغيّر ولماذا · الطلب · الإصدار والوسم · الفحوص ومدّتها · ما رُئي في المتصفّح · أخطاء اكتُشفت وأُصلحت · الدرس · حال النشر وصحّة النظام · ما لم يُفحص، والمخاطر، وما ينتظر المالك

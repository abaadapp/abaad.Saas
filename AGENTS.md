# Agents and sessions

`CLAUDE.md` is the one set of instructions, for every agent and tool that works here. This file only says how agents and sessions stand to each other; the detail is in `docs/engineering/WORKFLOW.md`.

- **A session** owns its task from the question to the release. It waits for no other session, C13 included, and releases nothing of another's.
- **An agent** started by a session answers to it: a narrow brief, its own files, no merge, no push, no word to the owner. What it returns is checked before it is used.
- **The reviewer** (`.claude/agents/abaad-reviewer.md`) reads only, and is told the target and not the author's opinion.
- Nobody gives permission but the owner, typed in that session. Nobody widens a permission, a policy or a protection, for itself or for another.
- What the next session must know goes into the pull request, `docs/engineering/LESSONS-LEARNED.md` or a rule. A conversation is not a memory.

---
paths:
  - "node-migration/**"
---
# The move from Laravel to Node.js

Branch `migration/integration`; one owner, session **C13**. It has priority over every other work until the owner says it is over.

- Laravel is the reference: Node repeats what it does, even where it looks wrong. A fault found in Laravel is written in `node-migration/docs/LARAVEL-DIFFERENCES.md` and fixed by its own request to `main`.
- Outside `node-migration/` nothing changes on the migration branches. The React screens are the same files, not a copy.
- State is read, not remembered: `node-migration/progress/SESSION-STATE-C13.md`, then `node-migration/progress/MERGE-PLAN.md`. The stack and the tools: `node-migration/README.md`. AdonisJS 7, TypeScript, Node 24, the same PostgreSQL, the same sessions.
- A session that is not C13 does not push to a `migration/*` branch, does not take its ports (54329, 8000, 3333) or databases, and does not start its full run. What it wants said goes to C13 in a message.
- **A change to Laravel now has two halves.** Say in its report which Node module repeats it, or it will be lost at the switch.
- The way back to Laravel stays open until the owner closes it: `node-migration/docs/CUTOVER-AND-RETURN-PLAN.md`.

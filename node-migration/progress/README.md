# Coordination board (branch `migration/coordination`)

Written only by the coordinator. Workers never push here. Every worker reads it at start and at every checkpoint:

    git fetch -q origin migration/coordination
    git show origin/migration/coordination:node-migration/progress/CLAIMS.md
    git show origin/migration/coordination:node-migration/progress/INBOX-<your id>.md

- `CLAIMS.md` — who owns which area and branch. Never work in an area claimed by someone else; if you need something from it, write the need in your PROGRESS file and continue with other work.
- `INBOX-<id>.md` — coordinator's instructions/answers for one worker (newest first). Instructions here take precedence over the original prompt where they conflict.
- `prompts/COMMON.md` + `prompts/<id>.md` — the worker's brief.
- Each worker reports ONLY by pushing `node-migration/progress/PROGRESS-<id>.md` on ITS OWN branch (template in COMMON.md).

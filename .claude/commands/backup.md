---
description: View the server backups (read-only) — status, merchants, one merchant, keys, storage, log
argument-hint: "[status|merchants|merchant <id>|list|check|keys|storage|offsite|security|log <n>|verify all]"
---
Show the Abaad backup console for: `$ARGUMENTS` (default: `status`).

Rules:
- Run ONLY `ops/backup/abaad-remote <view>` with one of: status, server, list, merchants, `merchant <id>`, check, keys, storage, offsite, security, `log <n>`, `verify all`, help. It connects as the read-only account `abaad-ops`; never use root SSH for this.
- Never run create, restore, restore-test, rollback-restore, resume, recover, files-extract or prune, and never copy backups or database data to this laptop. If the owner asks for one of those, give him the exact root command to run himself on the server terminal, and say what it changes.
- Reply in Arabic: a short summary first (problems and warnings at the top), then the relevant lines. Do not show customer data or secrets.
- If the SSH alias `abaad-ops` is not set up yet, say so and point to the setup section in `ops/backup/README.md`.

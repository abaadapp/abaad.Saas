---
name: backup
description: Abaad server backups, read-only — status, every merchant, one merchant, keys, storage, log. Use when the owner types /backup or asks about Abaad backups, merchants' backup coverage or restore tests.
argument-hint: "[status|merchants|merchant <id>|list|check|server|keys|storage|offsite|security|log <n>|verify all]"
---
Show the Abaad backup console for: `$ARGUMENTS` (default: `status`, then `merchants`).

How:
- Run ONLY `ssh -T abaad-ops <view>`, where <view> is one of: status, server, list, merchants, `merchant <id>` (digits), check, keys, storage, offsite, security, `log <n>`, `verify all`, help. That is the read-only account: the server itself allows nothing else.
- Never use root (`ssh root@…`, `ssh abaad-root`), never run create, restore, restore-test, rollback-restore, resume, recover, files-extract or prune, and never copy a backup or any merchant data to this laptop. If the owner wants one of those, give him the exact command to run himself in his own Terminal (`ssh abaad-root` — it asks his passphrase), and say what it changes.
- Reply in Arabic: problems and warnings first, then a clear table or the relevant lines. For a merchant: live counts, the tested backup's name and date, and the difference (Δ) — data newer than the tested backup is NOT yet proven. Never show customer data or secrets.
- If `ssh -T abaad-ops status` fails to connect, say so and point to `~/.ssh/config` (Host abaad-ops) and the plan `~/abaadapp/abaad-deploy-checks/laptop-backup-cleanup-2026-12-10/PLAN-install-abaad-ops-and-claude-ar.md`.

# PROGRESS C3

Updated: 2026-12-23 (first checkpoint)

See the sections below; rewritten at every checkpoint.

## 2. Done (verified)
- Inventory (backlog 1): `c3/inventory.{json,md}` generated from the code: 36 schedule entries / 33 commands, 56 commands, 11 queued classes.
- Scenario runner for commands with a frozen clock on both sides: `c3/run-scenarios.mjs`.
- Ported and proven: `subscriptions:expire`, `payment-links:expire`, `cache:prune-expired`, `queue:prune-failed` — 21 scenarios.

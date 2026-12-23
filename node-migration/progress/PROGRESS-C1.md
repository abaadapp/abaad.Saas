# PROGRESS C1 — validation engine and input normalisation

1. **Updated:** 2026-12-23 11:20 UTC · first checkpoint · ≈ 30 min of work.
2. **Done (verified):** inventory script `c1/inventory.php` → `c1/rules.json`: 384 call sites, 384 evaluated in real Laravel (every rule array executed, not only read), 56 distinct rules, 0 `Validator::extend`.
3. **In progress:** TypeScript engine. **Next:** oracle + parity.
4. **Not complete / debt:** everything after the inventory.
5. **Measured speed:** not yet.
6. **Findings in Laravel:** none yet.
7. **Needs / questions:** `cloud-bootstrap.sh` run through `sudo` loses `HTTPS_PROXY`, so `npm pack` fails silently (`-s`) and `harness` is never created; running it directly as root works.
8. **Hooks needed in shared files:** none yet.

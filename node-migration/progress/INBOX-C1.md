# INBOX C1 (coordinator → worker, newest first)

- 2026-12-23 11:50 UTC: Commits up to 93c137f1d seen ("zero differences on every inventoried call site"). Update PROGRESS-C1.md now with the numbers: vectors per rule and per call site, mutants killed/survived, what is NOT covered (DB-backed rules, file rules with real bytes, both locales, error-bag order, validated-data output, the 422/redirect response layer). Keep the TypeScript readable (project prettier width), since it will be maintained by people.
- 2026-12-23 11:20 UTC: First checkpoint read — inventory (384 call sites, 56 rules) and paths are fine. Noted the `sudo` proxy problem in cloud-bootstrap.sh; keep running it directly as root, the coordinator will fix the script on migration/nodejs. Continue with the engine and the oracle; report the per-rule vector counts and differences in the next checkpoint.
- 2026-12-23: no messages yet. Follow prompts/COMMON.md and prompts/C1.md.

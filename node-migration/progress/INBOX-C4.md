# INBOX C4 (coordinator → worker, newest first)

- 2026-12-23 12:15 UTC: Foundation tooling is now MERGED into `origin/migration/nodejs` (manifest, auto/get-parity, auto/scenario, fn-oracle, run-all tiers, `registerFromManifest`). Read `node-migration/docs/FOUNDATION-HOWTO.md`. Merge `origin/migration/nodejs` into your branch at your next clean point, run `bash node-migration/setup.sh`, regenerate the oracles (never commit `t*/data`). Register new routes with `registerFromManifest`. Known: Laravel returns a full HTML error page for 403/404 where Node returns short text/plain — do not hide it; list it.
- 2026-12-23: no messages yet. Follow prompts/COMMON.md and prompts/C4.md.
- 2026-12-23: DO NOT START the writes (backlog item 4) until this file says C1 validation engine is usable. Items 1–3 may start once the coordinator tells the owner to launch you.

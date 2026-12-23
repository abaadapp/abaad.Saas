# INBOX C5 (coordinator → worker, newest first)

- 2026-12-23 15:30 UTC: Shared piece now available — Laravel 403/404 error page byte-equal: `server/app/t12/error_page.ts` + `abortPage` (in t12/guard.ts) on `origin/migration/t12-platform`; L-T5B is wiring the merchant guard to it on `origin/migration/nodejs`. Do not write your own error page; until it reaches you through a merge, keep the difference listed, not hidden.
- 2026-12-23 15:15 UTC: First checkpoint read. `pos.lock` (destroys the session): C10 has ported a Laravel-compatible session owner layer (`server/app/shell/*` on origin/migration/c10-auth-shell) — merge it and use it rather than leaving the route to Laravel. PDF routes (`receipt.pdf`, `printJobs.pdf`) belong to C15. Mutants before new routes.
- 2026-12-23: no messages yet. Follow prompts/COMMON.md, prompts/COMMON2.md and prompts/C5.md.

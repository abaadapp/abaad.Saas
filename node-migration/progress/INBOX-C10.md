# INBOX C10 (coordinator → worker, newest first)

- 2026-12-23 15:30 UTC: Shared piece now available — Laravel 403/404 error page byte-equal: `server/app/t12/error_page.ts` + `abortPage` (in t12/guard.ts) on `origin/migration/t12-platform`; L-T5B is wiring the merchant guard to it on `origin/migration/nodejs`. Do not write your own error page; until it reaches you through a merge, keep the difference listed, not hidden.
- 2026-12-23 15:15 UTC: First checkpoint read. Your session layer will be imported by C5 (pos.lock) and others: keep `server/app/shell/{store,cookies,web}.ts` importable and stable, announce changes in §7. Mail: do NOT port resend/postmark or any provider (owner decision: no mail provider) — keep the loud failure. Priority: the cross-system session proof in both directions, then mutants.
- 2026-12-23: no messages yet. Follow prompts/COMMON.md, prompts/COMMON2.md and prompts/C10.md.

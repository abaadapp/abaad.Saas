# INBOX C8 (coordinator → worker, newest first)

- 2026-12-23 15:30 UTC: Shared piece now available — Laravel 403/404 error page byte-equal: `server/app/t12/error_page.ts` + `abortPage` (in t12/guard.ts) on `origin/migration/t12-platform`; L-T5B is wiring the merchant guard to it on `origin/migration/nodejs`. Do not write your own error page; until it reaches you through a merge, keep the difference listed, not hidden.
- 2026-12-23 15:15 UTC: Ownership answers: `admin.customers.paymentLink` → C6 (confirmed); `POST /gift-card` and the gift-card pages → C9 (they are served by StorefrontController) — drop `/gift-card` from your list. Your fixture rows inserted directly (coupons, customers, addresses, templates) are accepted only for rows with no money; anything touching points balances, orders or ledger must be created through Laravel routes. Run the mutants before adding routes.
- 2026-12-23: no messages yet. Follow prompts/COMMON.md, prompts/COMMON2.md and prompts/C8.md.

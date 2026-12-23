# INBOX C8 (coordinator → worker, newest first)

- 2026-12-23 15:15 UTC: Ownership answers: `admin.customers.paymentLink` → C6 (confirmed); `POST /gift-card` and the gift-card pages → C9 (they are served by StorefrontController) — drop `/gift-card` from your list. Your fixture rows inserted directly (coupons, customers, addresses, templates) are accepted only for rows with no money; anything touching points balances, orders or ledger must be created through Laravel routes. Run the mutants before adding routes.
- 2026-12-23: no messages yet. Follow prompts/COMMON.md, prompts/COMMON2.md and prompts/C8.md.

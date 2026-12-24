# PROGRESS C8 — orders, preparation, customers, coupons, templates, portal

1. **Updated:** 2026-12-23 (first checkpoint) · head: last commit of `migration/c8-orders` · ≈ 60 minutes of work so far.

2. **Done (verified)**

| Unit | How verified | Counts |
|---|---|---|
| Route table `c8/routes.md` | generated from the manifest and the controllers (`node c8/routes.mjs --check`) | 94 rows |
| 20 write routes: coupons (4), custom-order templates (4), customers (12: store, update, destroy, language, internal, note, points-adjust, three address routes, restore, purge) | `node c8/writes.mjs`: Laravel then Node from one snapshot; response, whole session row, every table and column, LiveStamp, the phone-review cache row | 136 scenarios, 0 differences |

3. **In progress:** mutants of these 20 routes (`c8/mutate_http.mjs`, 80 listed). **Next:** customer list and profile pages, then order screens and services.

4. **Not complete / debt:** no route is claimed complete yet (role × route matrix and mutants not finished). `c8/scenarios.mjs` uses the C4 test world. Fixture rows for coupons, customers, addresses and templates are inserted directly (no ledger rows among them).

5. **Measured speed:** reported when the batch closes.

6. **Findings in Laravel:** none so far.

7. **Needs from others / questions:** ownership of `admin.customers.paymentLink` (I leave it to C6) and `POST /gift-card` (served by `StorefrontController`, I leave it to C9 unless told otherwise). `admin.customers.xlsx` and `admin.orders.xlsx` are already ported by C2.

8. **Hooks needed in shared files** (`c8/hooks.py` applies them to a test copy): `server/start/routes.ts`: `import './routes_c8.js'`.

9. **Ported services**

| PHP | TypeScript | Vectors | Mutants |
|---|---|---|---|
| `CustomerPhone::problem/status/reviewIds/reviewCount/forget` | `server/app/orders/support/customer_phone.ts` | pending (only `forget` is proven, by scenarios) | pending |

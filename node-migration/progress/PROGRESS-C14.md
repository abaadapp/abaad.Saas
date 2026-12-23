# PROGRESS C14 — products

1. **Updated:** 2026-12-23 (first checkpoint) · head: see git · environment built, batch 1 written.

2. **Done (verified)** — by `c14/writes.mjs`: same request on live Laravel then Node from one DB snapshot; reply, session row, every table/column (ledger, stock, `activity_logs`) and the LiveStamp cache key compared.
   - Categories (store, update, destroy, card, clear card image, order), add-ons (store, update, display, link, unlink, sync, destroy private), variants, recipe, boutique parts: 130 scenarios, 0 different.
   - Product store (incl. composition draft, boutique, gift card, plan limit, closed period, missing chart of accounts), update, quick, bulk, website-status, toggle, destroy: 118 scenarios, 0 different.
   - No mutants run yet, so none of these is claimed "complete" by the strict definition.

3. **In progress:** product images (GD replacement). **Next:** duplicate with image, read pages (index/create/show/edit/stock-feed), seasons, boutiques, import/export, restore/purge, mutants.

4. **Not complete / debt**
   - Reachable 501: any image upload on `POST /admin/products`; `POST /admin/products/{id}/duplicate` when the source has an image.
   - Not registered yet: images (5), category card image upload, seasons, boutiques, import/export, restore/purge, reads.
   - Comparison exclusions in `c14/runner.mjs`: `exception/file/line/trace` in Laravel's JSON errors (APP_DEBUG only); random SKU/barcode/`SHR-` reference compared by shape; five scenarios compare status only (Laravel 500 debug page).

5. **Measured speed:** see next checkpoint.
6. **Findings in Laravel:** none about money or security so far. `POST …/variants` with `active: null` and `POST …/recipe` with an empty wastage answer 500 (NOT NULL violation) — matched.
7. **Needs from others:** none.
8. **Hooks needed in shared files:** `start/routes.ts`: add `import './routes_c14.js'` and remove the old T5A/T5B lines listed literally in `c14/hooks.py` (`OLD`).
9. **Ported services:** `ProductAddons`/`addonPayload` → `products/support/catalog.ts`; `StockLedger::note`, `StockLosses::record/consigned`, `BranchStock::refuseOverdraw` → `products/support/stock.ts` (on T5 shelves + C3 ledger); `BoutiqueMoney::split/commission/baisa/rate` → `products/support/boutique_money.ts`; `BoutiqueHistory::holdForLink`, `GiftCardProduct::forSave`, `WebsiteSoldOut` → `products/products.ts`.

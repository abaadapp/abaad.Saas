---
paths:
  - "config/{storefront,whatsapp}.php"
  - "app/Support/SaudPurchases.php"
  - "app/Support/{RibbonPortal,Store,Website}/**"
  - "app/Http/Controllers/Admin/RibbonPortalController.php"
  - "resources/js/Components/RibbonPortal*.tsx"
  - "tests/TestCase.php"
  - "storefront/**"
  - "node-migration/server/app/website/**"
  - "node-migration/server/app/orders/{customer_portal,portal_admin}.ts"
  - "node-migration/server/app/purchases/expenses/supplier_purchases.ts"
---
# Shop-specific behaviour, first of all Saud's shop (RIBBON, business 5)

`S/…` is a file in app/Support, `N/…` one in node-migration/server/app, `T:…` a test class without "Test". Verify: domain `saud`. **None of it changes without the owner's word.**

- A customisation is a list of shop ids in `config/storefront.php` or `config/whatsapp.php`, one list per feature. Never decided by name, theme or another feature's list: another shop wearing the RIBBON theme gets none of it.
- A new list keyed by shop id is also cleared in `tests/TestCase.php`, or the fifth shop of some test becomes RIBBON by accident.
- In `config/storefront.php`, each with its comment: catalogue editor, curated new arrivals, shelf order, picks, gift card as a product, English-only checkout, no delivery note on the product page, floating WhatsApp, sold-out products shown, his subdomain (302; 301 only once the move proves stable).
- The list of ready gift-card messages is empty on purpose.
- The customers' portal `/my` is his alone: `S/RibbonPortal/Portal.php`.
- His supplier purchases appear in monthly expenses as derived rows, never written to `expenses`; the payment leaves the bank he chose: `S/SaudPurchases.php`.
- WhatsApp: four `ribbon_*` order templates of his own (`T:RibbonWhatsAppTemplates`). Paymob is not customised for him.
- He is an existing shop: no new policy, settlement mode or price reaches him by default.

A change near any of these says in its report what was compared for shop 5.

## On Node

The same lists, carried into `N/website/constants.ts` and the constants of each section by `gen-constants.php`: change them in `config/` and regenerate, never in the constants. The portal `/my`: `N/orders/customer_portal.ts`, on its own host. Supplier purchases in expenses: `N/purchases/expenses/supplier_purchases.ts`. Suites: c8, c9, c11, c13domains.

---
paths:
  - "app/Support/{Storefront,Website*,DomainOptions,Seo}.php"
  - "app/Support/{Store,Website}/**"
  - "app/Http/Controllers/Store/**"
  - "app/Http/Controllers/Admin/Website/**"
  - "resources/js/site.tsx"
  - "resources/js/Pages/Admin/Website/**"
  - "storefront/**"
  - "node-migration/server/app/website/**"
---
# Website and online store: adopted rules

`S/…` is a file in app/Support, `N/…` one in node-migration/server/app, `T:…` a test class without "Test". Verify: domain `website`; Saud's site: domain `saud`.

- `storefront/src/site/` is the source of the renderer. Copy it into the application with `storefront/scripts/sync-renderer.mjs`; never edit the copy: `T:RendererParity`. `storefront/` has no database.
- Without the website entitlement both the builder and the public site close; the content is kept.
- A domain belongs to one shop and serves only when active. Wildcard and custom domains are off until DNS and certificates exist (`config/storefront.php`).
- Checkout prices come from the database, never from the browser: `S/Store/WebCheckout.php`. A card order exists only after its payment.
- A draft of the store never holds money or reach settings. Running the site is not configuring it: `may:website.configure`.

## On Node

Builder and settings: `N/website/`; the public shop: `N/website/front/`, generated, `PaidIntents` and `WebCheckout` with it. Domains: `N/website/domains.ts`. `resources/js/site.tsx` and the renderer are the same files.

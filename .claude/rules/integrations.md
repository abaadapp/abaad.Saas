---
paths:
  - "app/Support/{WhatsApp,MetaWhatsApp,Instagram,Paymob,Google,Channel,Integration,Mailer}*.php"
  - "app/Support/{Paymob,Store}/**"
  - "app/Http/Controllers/{WhatsApp,Instagram,Store}/**"
  - "app/Http/Controllers/Admin/{WhatsApp,Instagram,Google,Integrations,Automations}*.php"
  - "app/Jobs/**"
  - "node-migration/server/app/t11/**"
  - "node-migration/server/app/website/{google_*,outbound}.ts"
  - "node-migration/server/app/invoices/{paymob_*,store_intents,links}.ts"
  - "node-migration/server/app/finance/{payment_links.ts,support/paymob_settlements.ts}"
---
# WhatsApp, Instagram, Paymob, Google, mail: adopted rules

`S/…` is a file in app/Support, `N/…` one in node-migration/server/app, `T:…` a test class without "Test". Verify: domains `whatsapp instagram-paymob-google`.

- **WhatsApp API and WhatsApp Business are two applications:** separate pages, numbers, linking and billing (owner, 2026-12-12): `S/WhatsAppBusinessApp.php`. An action taken in one falls on its own number.
- A merchant brings its own Meta application and pays Meta itself. A number does not send before its billing evidence is reviewed, and never falls back to Abaad's number: `S/WhatsAppBillingLock.php`, `docs/WHATSAPP_BILLING.md`.
- A webhook is signed (HMAC-SHA256 for Meta, HMAC-SHA512 for Paymob), verified on the raw body with that merchant's own secret, stored under a unique key, answered at once, processed later. A repeated event changes nothing.
- **Paymob:** the signed notice is the truth, not the return page. Amount and currency are checked. One payment gives one order, and no order exists before the money: `S/Store/PaidIntents.php`. A refund is not a collection.
- Google Maps uses the merchant's own key. A reply counts only after Google accepted it.
- Mailers `log`, `array` and `null` mean "cannot send": the screen says so.
- Switches (off, pilot, all): `S/InstagramPlatform.php`, `S/ChannelAutomationsSwitch.php`, `S/WhatsAppCampaignsSwitch.php`; `WHATSAPP_INVOICE_SEND_ENABLED` and `PAYMOB_AUTO_REFUND` are off. Turning any on is the owner's act.
- **No test or development run reaches a real provider.** Use `Http::fake` with `Http::preventStrayRequests()`: `tests/TestCase.php` does not do it for you. A live check with a real account is the owner's.

## On Node

WhatsApp and Instagram are generated: `N/t11/gen/`, their webhooks need the raw body (`N/middleware/t11_raw_body_middleware.ts`). Paymob: `N/invoices/paymob_webhook.ts`, `N/invoices/paymob_api.ts`, `N/invoices/store_intents.ts`, and the store's `PaidIntents` under `N/website/front/`. Queue jobs: `N/console/job_handlers.ts`.
In tests every provider is a local stub and the way out is closed (`node-migration/outbound.mjs`): an attempt to leave fails the step. **Paymob and WhatsApp were not tried with real accounts on Node before the switch.**

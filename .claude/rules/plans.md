---
paths:
  - "app/Support/{Plan,PlatformBilling,Billing,NewMerchant,SelfSignup,Signup}*.php"
  - "app/Support/{Addons,Agreements,Signup,Platform}/**"
  - "app/Http/Controllers/SuperAdmin/**"
  - "app/Http/Middleware/CheckPlanFeature.php"
  - "resources/js/Pages/Platform/**"
  - "resources/js/Pages/Admin/Subscription/**"
  - "node-migration/server/app/{platform_accounts,t12,crm}/**"
  - "node-migration/server/app/settings/business.ts"
  - "node-migration/server/app/shell/addon*.ts"
  - "node-migration/server/app/t5/plan.ts"
---
# Plans, add-ons, subscriptions: adopted rules

`S/…` is a file in app/Support, `N/…` one in node-migration/server/app, `T:…` a test class without "Test". Verify: domain `plans`.

**Prices, plans and entitlements change only at the owner's explicit word.** They live in the database (`plans`, `plan_policy_prices`, the add-on catalogue), not in config.

- What a shop may use: a purchased add-on or grant always adds, then the shop's own agreement, then its plan: `S/Agreements/Agreement.php`. Ask `S/PlanFeatures.php::allows`, `S/PlanLimits.php::cap` or `S/Addons/Entitlements.php`; never the plan's name.
- `businesses.pricing_policy` (`legacy` or `addons_v1`) is stamped at creation and never stamped again: `S/Addons/PricingPolicy.php`.
- **An existing shop keeps its features, limits and price:** `T:AnExistingShopKeepsItsSubscriptionWhenAddonsLaunch`.
- Every door that creates a company calls `S/Agreements/NewCompanyAgreement.php::seal` (owner, 2026-12-16). For a new company WhatsApp Business, WhatsApp API and Instagram are three separate paid add-ons on every plan; till and website are add-ons on Basic.
- **Who signs up from the website sees everything for fourteen days, the integrations too; then the account closes until he pays** (owner, 2027-01-01). Written as data that every reader already reads (agreement with source `trial` and `terms.open_trial`, grants, the shop's switches) by `N/settings/open_trial.ts`; the first paid subscription takes it away at every door of payment (`closeTrial`), and `subscriptions:expire` catches a forgotten one. Its grants end on the shop's own day, because WhatsApp asks the grant and not the account; whoever moves `businesses.ends_at` calls `followTrial`. Once it is over unpaid (`TRIAL_OVER`) signing in is refused at the door, and WhatsApp, Instagram, the flows and Google's sync stop that same midnight; a subscriber whose paid days ended still comes in, to the page that renews. `boutique_components_enabled` is not opened: turned off later it loses the boutique's share. Room: 1 branch and 4 employees beside the owner of the shop (owner, 2027-01-02; the cap counts him, so it is 5), 2000 products. Platform setting `self_signup_open_trial` = `0` brings back a trial of Basic alone for the next sign-ups. Shops that the platform creates are not touched. `node-migration/tests/open-trial.test.mjs`.
- **One trial for an email and one for a device** (owner, 2027-01-01): `N/shell/trial_once.ts`. The device is a random mark in a cookie, so another browser or cleared cookies is another device. Platform setting `self_signup_once_per_device` = `0` lifts the device's half.
- Limits are asked at creation, never of what already exists. An inactive employee does not count.
- A plan with null capabilities opens everything except branch operations, which need an explicit grant.
- Opening paid access by hand needs a written grant: `S/Addons/AdminGrants.php`.

## Open, waiting for the owner

Prices of the three integration add-ons (by quote today); legal approval of the agreement's terms, then `signup_agreement_required` (off); Instagram for existing shops, free or as an add-on.

## On Node

What a shop may use: `N/settings/business.ts` (`featureAllowed`, `limitCap`) for the panel, `N/t5/plan.ts` for products, and generated copies of `PlanFeatures`, `Entitlements`, `Agreement`. The platform's side: `N/platform_accounts/support/pricing.ts`, `N/platform_accounts/support/editor.ts::seal` for a new company. No price is written in code.

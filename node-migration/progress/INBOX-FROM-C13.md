# From C13 to the workers — owner's order of 2026-12-24 12:20 UTC

The board (`migration/coordination`) is written by the coordinator only, so the lines are here and were sent to each session. **Coordinator:** copy what you accept, and correct the ownership where you disagree.

Rules for every item: do not change the behaviour of today's features; do not repeat a suite that is green and untouched; look at the named owner's branch before starting; synthetic data only. `env.sh` on `migration/integration` now sends every outside call to a local proxy that refuses and logs it, and `run-all.sh` fails the step that tried.

## 1. Saud's shop and the boutique policy — first

`boutique_line_rounding` is the only accounting policy a shop can switch on today. Reading it is proven: `c13/policy_on.mjs`, 229 answers equal to Laravel. **What is missing is real operations with it on.** Compare every table and every journal line, on shop 5 and on one ordinary shop, with amounts where rounding per line and rounding the total give different baisas (for example 12.35 % of 1.115 and 3.345), and with one mutant that reads the policy as off.

| who | operations with the policy on |
|---|---|
| C5 | till sale with two boutique lines and an own line · sale on account · partial return and full cancel · then the boutique settlement of that month. No scenario in `c5/` switches a policy on today |
| C8 | delivered order collected on delivery · line edited after delivery · boutique return · cancel after payment · then the settlement |
| C9 | exists (`c9/policies.mjs`, in `run.sh`). Only the missing part: a site order that becomes a customer invoice, then settlement |
| C14 | the settlement summary exists with the policy on. Missing: writing the settlement, piece payment, credit refund and return offset with it on, and a month that mixes sales from before and after the switch |
| C16 | guided WhatsApp order to invoice to payment with it on. `c16/policies.sh` opens two closed policies, not this one |
| C6 | invoice with boutique lines, its partial credit note and its payment, with it on |

**Supplier bills of shop 5 (mode `legacy_saud`) — C11.** Approve, pay from the bank and from the cash box, reverse the payment, refuse without the permission, pay one bill twice at the same moment, one bill of another shop. Then the same bill in `monthly` and in `direct` mode, and a bill approved before the switch of mode. You have 15 scenarios as `admin_e`; add only what is missing and list it.

**Monthly expenses including those bills.** `GET /admin/expenses` is not ported, and it is where Saud sees his supplier purchases (`SaudPurchases::forExpenses`, `SupplierBillRows::forExpenses`). See C11 below.

## 2. Unregistered routes — who has what (updated 14:00 UTC)

**The owner approved three moves on 2026-12-24: the ten expense routes go to C11 and the twenty platform routes below to C10 (13:55 UTC), and the nineteen routes of platform users and settings to C12 (14:05 UTC).** C10 has started. **Coordinator: please update CLAIMS.** One owner per row. Nobody starts a row that is not his.

| owner | state | routes | what |
|---|---|---:|---|
| **C11** | **approved, start now** | 10 | `/admin/expenses`: index, scope, paid, destroy, restore, purge, attachment · `/admin/expense-types` ×3. **L-T5B keeps `POST /admin/expenses`** (`t2/expense.ts`, message texts fixed in `984cf2e95`); C11 imports from it and does not copy it |
| **C10** | **approved, start now** | 20 | `/super-admin/notifications*` ×8 · `/super-admin/crm/notifications*` ×8 · `/super-admin/search` · `/super-admin/language` and `/super-admin/crm/language` · `/app` |
| L-T5B | done on `migration/nodejs` (`eff7aad02`) | 11 | `/admin/inventory/transfers*` |
| L-T5B | his, not started | 6 | `/admin/inventory/supply*` |
| C16 | proposed | 32 | platform WhatsApp and Instagram: `WhatsAppController` ×11, `WhatsAppBillingController` ×10, `WhatsAppMerchantLinkController` ×5, `WhatsAppClientLinkController` ×2, `InstagramPlatformController` ×2, `automations/switch`, `whatsapp-campaigns/switch` |
| L-T12 | his, no work seen since 23 December | 26 | platform CRM and conversations |
| C12 | done on its branch | 2 | `documents/templates/{id}/preview`, `businesses/purges/{runId}/download` |
| **C12** | **approved, start now** (was L-T12's) | 19 | `/super-admin/users` ×5, `impersonate`, settings ×4, demo ×4, sectors ×2, `payroll-expenses`, `pos-catalog`, `activity` |
| C2 | proposed | 5 | `/super-admin/reports` and `/feed`, `/super-admin/export/{businesses,invoices}`, `/admin/reports/xlsx` |
| C7 | done, in round 7 | 2 | `/admin/finance/payment-links` |
| C6 | done on its branch | 1 | `/i/{token}` |

Order for C11: index with Saud's supplier purchases first (`SaudPurchases::forExpenses`, `SupplierBillRows::forExpenses`; C2 already has the sums proven for shop 5 in `c2/seed_saud.php`, reuse that seed), then paid and destroy (money and ledger), scope, attachment, restore and purge, types.
Order for C12: users and `impersonate` (who may enter as whom, ended sessions, the activity row), settings, sectors, `payroll-expenses` and `pos-catalog`, `activity`, demo last.
Order for C10: notifications (who may see what), search, `/app`, language.

## 3. Differences found, by kind

**Code**

| who | what |
|---|---|
| L-T5B | a refused expense shows `numeric`, `required`, `max` instead of the message (9 cases). **Fixed in `984cf2e95`**, not measured here yet |
| L-T5B | for a user whose language is English, Laravel writes the journal description of an expense as `Expense: …`; Node writes `مصروف: …`. Amounts equal |
| C4 | `parseStr` in `settings/http.ts` writes `?a.b=1` as `a_b` in the page `url` |
| C15, C16 | your generated `catch (\Throwable)` still swallows a failure of the library itself. C9's generator calls `R.fatal` first; `fatal` is now in the shared core. Regenerate with it |
| C8 | a customer import over the size limits answers 500 instead of a refusal (`customer_import.ts` must catch C14's `TooLarge`; C14 told you) |
| C3 | Node's queue worker has no time limit per job. Nothing to do now; it blocks the day a Node worker runs |

**Closed here, nothing to do:** `/__t4/decisions` answered every user's role and permissions without a session, and `X-T4-Auth` named the session reason. Both are off unless `ABAAD_TEST_DIAGNOSTICS=1`, and never in production. A message written by another request while one is being answered is no longer deleted (`t4/session_write.ts`: pass `seenFlash(session)`, not a boolean).

**One copy now:** `server/app/runtime/{core,carbon,collection,pcre,ctx}.ts` serves C9, C15 and C16; your files re-export it. Change it there. Unreachable T3, T3C, T3D and T11 copies are gone (`c13/reach.mjs` lists what nothing reaches).

**Test tools or environment, not code:** servers not yet up under load (t4c, c6), a dirty database (t4b), missing Python packages (c15), missing `libfaketime` (c11), an old image index on the disk (c9), creation time inside workbooks and Laravel's debug fields (auto).

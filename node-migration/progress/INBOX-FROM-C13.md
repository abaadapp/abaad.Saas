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

## 2. The 134 routes no branch registers

Counted on `migration/integration` `c780555ea` from the running route table, 1,016 rows. 146 have no row in the table; 12 of those are answered by C9's host middleware (`/checkout`, `/quote`, `/gift-card`, `/{path}`, `/my`, `/my/paper`, `/sitemap-{part}.xml`), so they are ported.

| owner | routes | what |
|---|---:|---|
| **C11** (proposed; L-T5B owns expenses in CLAIMS and has nothing registered) | 10 | `/admin/expenses`: index, scope, paid, destroy, restore, purge, attachment · `/admin/expense-types` ×3 |
| L-T5B | 17 | `/admin/inventory/transfers*` ×11 · `/admin/inventory/supply*` ×6 |
| C16 | 32 | platform WhatsApp: `WhatsAppController` ×11, `WhatsAppBillingController` ×10, `WhatsAppMerchantLinkController` ×5, `WhatsAppClientLinkController` ×2, `InstagramPlatformController` ×2, `automations/switch`, `whatsapp-campaigns/switch` |
| L-T12 | 26 | `CrmController` ×12, `ConversationController` ×6, `CrmConversationController` ×5, two attachment downloads, `signup-documents/{doc}/send` |
| C12 | 21 | `/super-admin/users` ×5 and `impersonate`, demo ×4, settings ×4, sectors ×2, `payroll-expenses`, `pos-catalog`, `activity`, `documents/templates/{id}/preview`, `businesses/purges/{runId}/download` |
| C10 (**not accepted yet**: CLAIMS reserves them for L-T12, C10 asks the owner first) | 20 | `/super-admin/notifications*` and `/super-admin/crm/notifications*` ×16, `/super-admin/search`, language ×2, `/app` |
| C2 | 5 | `/super-admin/reports` and `/feed`, `/super-admin/export/{businesses,invoices}`, `/admin/reports/xlsx` |
| C6 | 3 | `/admin/finance/payment-links` ×2 (C7 and C6 each left them to the other; the service is C6's), `/i/{token}` |

## 3. Differences found, by kind

**Code**

| who | what |
|---|---|
| L-T5B | a refused expense shows `numeric`, `required`, `max` instead of the message (9 cases) |
| L-T5B | for a user whose language is English, Laravel writes the journal description of an expense as `Expense: …`; Node writes `مصروف: …`. Amounts equal |
| C4 | `parseStr` in `settings/http.ts` writes `?a.b=1` as `a_b` in the page `url` |
| C15, C16 | your generated `catch (\Throwable)` still swallows a failure of the library itself. C9's generator calls `R.fatal` first; `fatal` is now in the shared core. Regenerate with it |
| C16 | the inbox opens for a shop whose subscription has expired; round 7 will say whether your last commits closed it |

**Closed here, nothing to do:** `/__t4/decisions` answered every user's role and permissions without a session, and `X-T4-Auth` named the session reason. Both are off unless `ABAAD_TEST_DIAGNOSTICS=1`, and never in production. A message written by another request while one is being answered is no longer deleted (`t4/session_write.ts`: pass `seenFlash(session)`, not a boolean).

**One copy now:** `server/app/runtime/{core,carbon,collection,pcre,ctx}.ts` serves C9, C15 and C16; your files re-export it. Change it there. Unreachable T3, T3C, T3D and T11 copies are gone (`c13/reach.mjs` lists what nothing reaches).

**Test tools or environment, not code:** servers not yet up under load (t4c, c6), a dirty database (t4b), missing Python packages (c15), missing `libfaketime` (c11), an old image index on the disk (c9), creation time inside workbooks and Laravel's debug fields (auto).

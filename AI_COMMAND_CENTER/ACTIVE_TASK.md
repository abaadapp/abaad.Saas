# Active Task

Status: IN PROGRESS — PARTIAL COVERAGE
Task ID: CUSTOMER-AUDIT-02
Notion Task: DEV-7 — 02 — تيست وتشييك وإصلاح: العملاء
Last updated: 2026-09-01

## Source of truth

This file and the matching Notion task must remain synchronized.

## Current task — Customers

Scope: **Customer Admin Customers section**, including relevant sales/POS integration points.

Mode: **AUDIT + FIX**.

Execution has already occurred on `main` through Claude Code.

- Commit: `41569920240568cd495cb3d4cd87e593877704d5`
- Tag: `v6.19`
- Tag message: `قسم العملاء: تدقيق وإصلاح`
- Current remote branch containing the commit: `main`
- SaaS / Super Admin: out of scope

### Covered in v6.19

- customer CRUD
- addresses and related customer data surfaced in the customer profile/edit flow
- authorization, including permanent-delete permission hardening
- tenant isolation across audited customer routes
- deletion/restoration behavior
- partial input validation: phone, soft-deleted customer handling, name length
- export filtering consistency
- soft-deleted-customer import protection
- atomic customer import
- conditional loyalty-points redemption

### Remaining before task 02 can be closed

1. **Sales / POS / loyalty integration**
   - audit customer matching in `storeCustomer`: ID, then phone, then name
   - verify behavior when deleting a customer with open invoices/orders
   - test customer search behavior inside POS

2. **Search runtime coverage**
   - English customer names
   - phone numbers in different formats
   - `%` and other edge-case search input

3. **Remaining validation coverage**
   - email
   - tax number
   - prove by regression test that a `branch_id` belonging to another business is rejected

## Approval / sequence note

Task 01 — Dashboard is still **not owner-approved**. Task 02 nevertheless executed in reality and reached v6.19. This file records that factual state without inventing approval for task 01.

Do not mark task 02 done and do not start task 03 until the three remaining areas above are completed and the owner approves the result.

## Parallel owner-approved work — signup requests & custom subscriptions (2026-12-16)

- Round 1 (#426) v6.714, round 2 (#428) v6.715 and free-text city/activity (#429) v6.716 are **merged and deployed**.
- Completion review (owner brief 2026-12-16) lives on `work/platform-admin-completion` as a **Draft PR — not merged, not deployed**: the eight owner journeys as tests, the quote paper language, the "waived" filter, two display fixes.
- Deferred by the owner, do not touch: #288 (subscription notices), #408 (offsite B2), #399 (deploy entry), accounting (#368 #369 #397 #425 stay Draft; `invoice_stock` stays unavailable).
- #427 (backup measure shards) merged 2026-12-16 (v6.717) — complete, not to be reopened.
- #430 **merged and deployed 2026-12-16 (v6.718)** with the owner's conditional approval. Its content — round 2 (owner brief 2026-12-16): document language frozen in the snapshot; one entitlement policy for every new company (`NewCompanyAgreement`); the three integration add-ons requestable on quote, unpriced. Draft — no merge or deploy without the owner's approval.
- #430 phase 1 of the final brief (`df75f0100`): a new company can request the three separate integrations even under the legacy policy / closed launch switch; integration pages show a paid-add-on offer instead of a link UI that refuses at the last step.
- Supplementary branch `work/platform-invoice-engine-agreements` (stacked on #430, **Draft PR — not merged, not deployed**): platform invoices drawn by the merchant paper engine (`documents.v1`) with a platform-only frozen design; live preview + design dialog in wizard step 6; one unified subscription agreement with one signature and per-service terms (all seeded terms are DRAFTS — the owner/legal must approve them; the signing gate `signup_agreement_required` is OFF by default); final paid invoice archived with its hash; full subscription file (invoice + signed agreement + addenda) as one PDF; "send invoice to customer" from Abaad's number inside the 24h window only, with no Meta template (owner's final decision: the two signup-quote templates are not created or submitted).
- Final completion round on #431 (owner brief 2026-12-16 «الاستكمال النهائي»), still **Draft — no merge or deploy without the owner's explicit approval**: every new platform invoice (renewal, upgrade, add-on, several add-ons, message pack) freezes its own paper (`invoices.paper`) and is drawn by the paper engine; each invoice is explicitly linked to its own agreement/addendum; one addendum is prepared automatically per purchase and, only when `signup_agreement_required` is ON (default OFF), payment that activates new services or a plan change is refused before the matching signed addendum; any chosen invoice of any company is sent from Abaad's number inside the 24h window with no Meta template (`InvoiceSends`), with the final-invoice secure link (`/pi/{token}`); one-time custom financial lines; legal terms book export (PDF + Word) — terms remain DRAFTS, nothing legally approved.
- Actual state, evidence per review note and open decisions: `docs/signup-requests-and-custom-subscriptions-plan.md`.

## Execution rule

If Notion and this file disagree, stop and repair synchronization before additional product-code work.

# Status

Written 2026-12-28 from `main` at v6.774. **It ages: read the live state first.**

```bash
gh api 'repos/abaadapp/abaad.Saas/pulls?state=open&per_page=100' --jq '.[]|"\(.number) \(.head.ref) draft=\(.draft) \(.title)"'
gh api 'repos/abaadapp/abaad.Saas/issues?state=open&per_page=100' --jq '.[]|select(.pull_request|not)|"\(.number) \(.title)"'
git fetch -q origin migration/integration && git show origin/migration/integration:node-migration/progress/SESSION-STATE-C13.md | tail -20
```

## Freeze: ON

By the owner, 2026-12-28, until Node.js is stable **and** the owner says so: no change of running code outside C13's work, no periodic task switched on, no heavy run beside C13's. Reading, documents and measuring go on.

## Now

- **The move to Node.js** (C13, `migration/integration`): phase 1 closed, Node reads beside Laravel on the server; phase 2 waits for the owner's word. Order of merges: `node-migration/progress/MERGE-PLAN.md` on that branch.
- **Requests on WhatsApp and Instagram** (#503, #504, #506 to #508, #510 to #513): C13 merges them one by one at the owner's word. Do not touch these branches.
- **This way of working** (`engineering/claude-workflow`): prepared, not merged. Its merge is a deploy and moves `main` under the requests above, because `.claude/` is not on the documents-only list. So after them.

## Waiting for the owner or accountant

| What | Where |
|---|---|
| Accounting switches of boutiques, payroll, expenses | `app/Support/AccountingPolicies.php`; drafts #368, #369, #397, #425 |
| Cost of a receipt: open cases, and #465 | `AI_COMMAND_CENTER/specs/receipt-cost-open-cases.md` |
| Accounting of loyalty points | `docs/LOYALTY_POINTS_ACCOUNTING_REVIEW.md` |
| Payment states left out of #342 | issue #344 |
| Retention periods | `docs/PURGE_RETENTION.md` |
| Prices of integration add-ons; legal terms | `docs/signup-requests-and-custom-subscriptions-plan.md` |
| Subscription notices #288, backup abroad #408, deploy entry #399 | deferred by the owner |

## Open faults on record

- #163: today's net profit alert counts tax as profit and leaves out customer invoices.
- #150: till on a phone under 768px: the cart covers the products.
- Not checked again on this date; reproduce before fixing. #1, #2, #3, #7 and #10 look like old trial issues: the owner may close them.
- `DemoSeeder` disables its first shop, so the demo sign-in of a merchant is refused after a plain seed.

## Documents known to be old

`AI_COMMAND_CENTER/ACTIVE_TASK.md` (customers audit of September, and work of 16 December that is merged since), `docs/product-audit/`, parts of `DEPLOYMENT.md`, `deploy/APPROVAL.md`, `README.md` (Laravel's own text), and the line on tags in `.claude/auto-push.sh`. They belong to the owner's planning or to operations, so they were listed here and not rewritten.

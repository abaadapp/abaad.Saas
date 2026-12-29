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

- **Node.js serves everything since 2026-12-29 07:47 UTC**, switched by the owner. Laravel stays installed as the way back. Not called stable yet: Paymob, WhatsApp and printing are still to be tried on it. State: `node-migration/progress/SESSION-STATE-C13.md` on `migration/integration`.
- **No merge into `main` while Node serves**, until C13 and the owner lift it: a deploy of Laravel touches the server that Node runs on.
- **This way of working** (`engineering/claude-workflow`): preparation accepted by the owner on 2026-12-28, not merged; its merge, the periodic passes and any repository setting each wait for the owner's word. Its merge is a deploy and moves `main` under the requests above, because `.claude/` is not on the documents-only list. So after them.

## When Node.js is stable

Starts only when the owner says that Node is stable; C13 tells the workflow session. On `engineering/claude-workflow`, updated from the newest `main`:

1. `CLAUDE.md`, `docs/engineering/ARCHITECTURE.md`: Node as the system in production, Laravel as the way back for as long as it is kept.
2. `.claude/rules/`: each rule checked against its Node module; paths, class and test names replaced; `node-migration.md` retired. A rule whose proof cannot be found in Node is reported, not copied.
3. Skill `verify`: `domains.json` to the Node files and tests; `verify.py` to their runner; `cloud-setup.sh` and `demo-server.sh` to Node 24; `verify.py check` extended to Node paths. All domains run once on the new base.
4. `operations.md` and `sales-pos-printing.md`: deploy, way back, schedule and PDF as they are on Node.
5. Speed: first baseline at the size of a real shop.
6. DEC-005 (passwords): C13 holds its code, on its own branches; here only the rules and tests are brought up to date with it.
7. Then to the owner: merge, the daily pass, and the open choices.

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

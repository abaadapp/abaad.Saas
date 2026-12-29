# Status

Written 2026-12-29, Laravel at v6.785, Node at `2dcfcad96`. **It ages: read the live state first.**

```bash
gh api 'repos/abaadapp/abaad.Saas/pulls?state=open&per_page=100' --jq '.[]|"\(.number) \(.head.ref) draft=\(.draft) \(.title)"'
gh api 'repos/abaadapp/abaad.Saas/issues?state=open&per_page=100' --jq '.[]|select(.pull_request|not)|"\(.number) \(.title)"'
git fetch -q origin migration/integration && git show origin/migration/integration:node-migration/progress/SESSION-STATE-C13.md | tail -20
```

## Freeze: ON

By the owner, 2026-12-28, until Node.js is stable **and** the owner says so: no change of running code outside C13's work, no periodic task switched on, no heavy run beside C13's. Reading, documents and measuring go on.

## Now

- **Node.js serves everything since 2026-12-29 07:47 UTC**, switched by the owner. Laravel is frozen as the way back until 5 January 2027, and changes are made in Node only (owner, DEC-006). The owner, the same day: nearly everything is fine on it. A real Paymob payment and WhatsApp conversations passed (C13). Not tried yet: printing, a refund through Paymob, an order-status template of WhatsApp. The freeze is not lifted yet. State: `node-migration/progress/SESSION-STATE-C13.md` on `migration/integration`.
- **No merge into `main` while Node serves**, until C13 and the owner lift it: a deploy of Laravel touches the server that Node runs on.
- **This way of working** (`engineering/claude-workflow`): preparation accepted by the owner on 2026-12-28, not merged; its merge, the periodic passes and any repository setting each wait for the owner's word. Its merge is a deploy and moves `main` under the requests above, because `.claude/` is not on the documents-only list. So after them.

## Brought to Node on 2026-12-29, at the owner's word

`CLAUDE.md`, the rules (the places of each on Node found and named; that they behave alike rests on C13's comparison, they were not read again line by line; `node.md` is new), the skills, and the skill `verify` with `where`, `node` and `node-setup.sh`.

Left, in this order:
1. Printing tried on Node; then the owner calls it stable and the freeze ends.
2. The work that waits with C13, in both halves.
3. Speed: first baseline on Node at the size of a real shop.
4. To the owner, each at its own word: merge of this branch, protection of `main`, the daily pass.
5. Proposal to write: life after Laravel. Tests that stand alone on Node, one home for each rule, an own road to production.

## Ready, waiting

- **Tests of Node that stand alone**: branch `test/node-stands-alone`, tests only, asked for by the owner on 2026-12-29. 86 tests in under a minute; 13 rules were broken in copies of Node and every one was noticed. C13 takes it into `migration/integration`.

## Found, not live (freeze)

- **Live stock on the admin's products and inventory screens**: broken on both systems since `a0f1ecbe3` (2026-11-19). **Fix ready, not merged, not live:** branch `fix/admin-stock-refreshes-itself` (`e1e89a7fb`), React only, one commit that applies to `main` and to `migration/integration`. The owner on 2026-12-29: it goes into the next Node package. It is inside the package `7b2b1c825` (branch `migration/next-package`) with the bank fixes and the WhatsApp pages: built, not installed; the owner installs it. The stand-alone tests pass on it, 86 of 86. `admin.products.stockFeed` is then used by no screen: remove it on both sides later, as a change of its own.
- Known and left: a write that lands between a page's rows and its stamp (milliseconds) is seen at the next write or after 5 minutes. Every screen of `useLiveRefresh` has it, before this fix too.
- `ace serve` on Node (3333) loads two copies of React and its screens fail; the built files are right. Development only. C13 was told of both on 2026-12-29.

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

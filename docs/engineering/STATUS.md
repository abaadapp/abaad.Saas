# Status

Written 2026-12-30, Laravel at v6.785 (frozen), Node at `8a1ecea9f`. **It ages: read the live state first.**

```bash
gh api 'repos/abaadapp/abaad.Saas/pulls?state=open&per_page=100' --jq '.[]|"\(.number) \(.head.ref) draft=\(.draft) \(.title)"'
gh api 'repos/abaadapp/abaad.Saas/issues?state=open&per_page=100' --jq '.[]|select(.pull_request|not)|"\(.number) \(.title)"'
git fetch -q origin migration/integration && git show origin/migration/integration:node-migration/progress/SESSION-STATE-C13.md | tail -20
```

## Merging

`docs/engineering/RELEASE-FLOW.md`: a request to `node-production`, in the queue (DEC-008). `flow.py status` says what is being released. A low one still waits for the owner's word: `auto_release` is off.

## Now

- **Node.js serves everything since 2026-12-29 07:47 UTC**, switched by the owner. Laravel is frozen as the way back until 5 January 2027, and changes are made in Node only (owner, DEC-006). The owner, the same day: nearly everything is fine on it. A real Paymob payment and WhatsApp conversations passed (C13). Not tried yet: printing, a refund through Paymob, an order-status template of WhatsApp. State: `node-migration/progress/SESSION-STATE-C13.md` on `migration/integration`.
- **No merge into `main` while Node serves**, until C13 and the owner lift it: a deploy of Laravel touches the server that Node runs on.
- **This way of working** (rules, skills, tests): in Node since 2026-12-30, not in `main`. The periodic passes and any repository setting still wait for the owner's word.

## Brought to Node on 2026-12-29, at the owner's word

`CLAUDE.md`, the rules (the places of each on Node found and named; that they behave alike rests on C13's comparison, they were not read again line by line; `node.md` is new), the skills, and the skill `verify` with `where`, `node` and `node-setup.sh`.

Left, in this order:
1. Printing tried on Node by the owner.
2. Tests that stand alone for what `node-migration/tests/README.md` still names as not covered: The queue, the schedule, the notices of orders, and Paymob's refunds and payouts are in since 2026-12-30.
3. Speed: first baseline on Node at the size of a real shop.
4. To the owner, each at its own word: protection of `main`, the daily pass, an own road to production for Node, retiring Laravel (after 5 January 2027).

## Known

- Live stock on the admin's products and inventory screens: mended, installed on 2026-12-29 with `e947b595a`. `admin.products.stockFeed` is used by no screen now: to be removed as a change of its own.
- Known and left: a write that lands between a page's rows and its stamp (milliseconds) is seen at the next write or after 5 minutes. Every screen of `useLiveRefresh` has it, before this fix too.
- `ace serve` on Node (3333) loads two copies of React and its screens fail; the built files are right. Development only. C13 was told of both on 2026-12-29.

- The reminder of an overdue invoice goes out on the second morning after its day, not the first: a day counts as late after 24 full hours. Laravel does the same.

- A payout of Paymob from which it took a refund cannot be written down as it came: the screen wants the payments to equal net and fee. An order given back after it was settled leaves the clearing account below zero, and the next payout waits, held, until later sales fill it; a payment given back in part waits too. Nothing wrong is booked. Laravel does the same. A line for refunds in a payout is an accounting decision.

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
- Till on a narrow telephone (found by ABAAD Verify, 2026-12-31): every page under `/pos/` is 29px wider than a screen of 360 and 14px wider than one of 375; the head in `resources/js/Layouts/PosLayout.tsx`. Its repair takes the line `KNOWN` out of `node-migration/tests/browser-kit.mjs` and tries 360.
- #150: till on a phone under 768px: the cart covers the products.
- Not checked again on this date; reproduce before fixing. #1, #2, #3, #7 and #10 look like old trial issues: the owner may close them.
- `DemoSeeder` disables its first shop, so the demo sign-in of a merchant is refused after a plain seed.

## Documents known to be old

`AI_COMMAND_CENTER/ACTIVE_TASK.md` (customers audit of September, and work of 16 December that is merged since), `docs/product-audit/`, parts of `DEPLOYMENT.md`, `deploy/APPROVAL.md`, `README.md` (Laravel's own text), and the line on tags in `.claude/auto-push.sh`. They belong to the owner's planning or to operations, so they were listed here and not rewritten.

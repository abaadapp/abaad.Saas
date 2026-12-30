# Tests of Node that stand alone

```bash
node node-migration/tests/run.mjs                 # everything, about a minute
node node-migration/tests/run.mjs selling stock   # the files whose names hold these words
```

Needs Node 24 and PostgreSQL 16 (`PGBIN` if it is not in a usual place). No Laravel, no PHP, no network, no secret. Each run makes a cluster of its own and throws it away; each file has its own database and its own server.

| File | Says |
|---|---|
| `selling.test.mjs` | what the customer pays, what leaves the shelf and what is booked, to the baisa; once is once; giving back |
| `stock-and-money.test.mjs` | purchase, bill and payment, transfer, count, expense, invoice and collection |
| `permissions.test.mjs` | who opens which page, who may do which act, who gets through the door |
| `website-and-paymob.test.mjs` | an order of the website, its prices and refusals; a card through Paymob; payment links; notices that lie, repeat or come late |
| `pay-points-boutiques-reports.test.mjs` | salaries, loyalty points, a boutique's settlement, and the reports of a day whose numbers are known |
| `whatsapp-and-papers.test.mjs` | a conversation with a customer through a stand-in of Meta; the PDFs of an order (skipped, and said so, where there is no Chromium) |
| `automations.test.mjs` | automatic replies of WhatsApp and Instagram in two languages, from the signed notice to what leaves for Meta: text, buttons, the public answer, the ready templates |
| `isolation.test.mjs` | every route that carries a number, asked with the number of another shop: read, written, and inside forms |

## Rules

- **An expected number is worked out by hand** and the working stands beside it. Never copied from what the server answered: that would only say that it answers what it answers.
- A refusal is proven with its opposite: somebody who may do it does it, in the same file.
- `w.sound()` ends every file that writes: entries balance, shelves sum to the product.
- A new route with a number is covered by itself. A new table that cannot be filled fails the test by name.
- A cell of the permission table changes only at the owner's word.
- A change of the database's shape: `node node-migration/tests/run.mjs --shape change.sql` writes `world/schema.sql` anew; both in the same commit.
- Nothing leaves the machine: `outside.mjs` turns every call to another host to the stand-in of the test (`w.outside`).
- `world/world.sql` is invented. Nothing of a merchant ever enters it.

## Not covered yet

Printing on a real printer (the owner). Scheduled commands and the work of the queue, order notices and campaigns of WhatsApp among it. Paymob's refunds and settlements. Instagram and Google. Of the website: its editor, gift cards and delivery times. Of payroll: advances, deductions, end of service. The platform's own screens (subscriptions, its invoices). For these a change is still tried by hand.

The numbers of selling, stock, money and permissions were also asked of Laravel once, on 2026-12-29 (v6.785): the same.

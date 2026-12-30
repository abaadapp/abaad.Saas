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
| `schedule-and-notices.test.mjs` | the commands of the night at an hour of your choice, the schedule and the worker of the server, and what an order or an invoice sends to the customer and the owner |
| `automations.test.mjs` | automatic replies of WhatsApp and Instagram in two languages, from the signed notice to what leaves for Meta: text, buttons, the public answer, the ready templates |
| `campaigns.test.mjs` | a WhatsApp campaign to a set number of people: who gets it, who the next one reaches, and that a wrong number reaches nobody |
| `refunds-and-payouts.test.mjs` | what Paymob says it gave back, whole, in parts, before the payment, or falsely; and its payouts to the bank: once each, held with a reason when the money is in doubt |
| `paymob-refund-log.test.mjs` | behind a switch that is off: the log of what Paymob gave back, whatever the order of its notices, and why the clearing account holds what it holds |
| `paymob-refund-settle.test.mjs` | behind switches that are off: a refund as a line of a payout, the six examples of the accountant's paper, a net of zero or below, the statements of the bank and of Paymob |
| `paymob-refund-books.test.mjs` | behind switches that are off: a refund in the books the day it happens, then what it was: a debt, a credit note, a lower price, a compensation; VAT and its conditions, the fees, the returns, what is owed to Paymob |
| `paymob-refund-chance.test.mjs` | a hundred acts chosen by chance on payments, refunds and payouts, and what must be true after them (`SEED=7`) |
| `paymob-migration.test.mjs` | the change of the database for the refunds, on a shop that works: every row as it was |
| `paymob-return.test.mjs` | the version before, or Laravel, takes over after refunds were settled, and we come back; runs only when their folders are given |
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

## Time, queue and mail

`w.command('2027-02-01 06:00:00', 'subscriptions:expire')` runs one command at that hour of the shops and gives back its mail; `w.minutes(...)` passes minutes of the schedule; `w.queue(hour)` works the queue until nothing is due; `w.service('node:worker', { ABAAD_NODE_WORKER: 'alone' }, enough)` starts the real one and stops it. No mail leaves the machine.

## Not covered yet

Printing on a real printer (the owner). Campaigns of WhatsApp. Of the scheduled commands at least twenty of a first day of the month are run and none may end in an error, but only seven have their result checked: subscriptions, payment links, sales missing from the books, salaries, low stock, the letter of the day, reminders of invoices. Of Paymob: refunds sent by the machine (switched off), and payouts from before the update. Instagram and Google. Of the website: its editor, gift cards and delivery times. Of payroll: advances, deductions, end of service. The platform's own screens (subscriptions, its invoices). For these a change is still tried by hand.

The numbers of selling, stock, money and permissions were also asked of Laravel once, on 2026-12-29 (v6.785): the same.

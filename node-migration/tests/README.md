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
| `balance-sheet.test.mjs` | the balance sheet, which no screen of the merchant leads to: it still answers, balances to the baisa, and keeps to its own shop |
| `permissions.test.mjs` | who opens which page, who may do which act, who gets through the door |
| `website-and-paymob.test.mjs` | an order of the website, its prices and refusals; a card through Paymob; payment links; notices that lie, repeat or come late |
| `pay-points-boutiques-reports.test.mjs` | salaries, loyalty points, a boutique's settlement, and the reports of a day whose numbers are known |
| `whatsapp-and-papers.test.mjs` | a conversation with a customer through a stand-in of Meta; the PDFs of an order (skipped, and said so, where there is no Chromium) |
| `after-laravel.test.mjs` | the schedule when Node owns all of it, and what is made up for after an install |
| `schedule-and-notices.test.mjs` | the commands of the night at an hour of your choice, the schedule and the worker of the server, and what an order or an invoice sends to the customer and the owner |
| `automations.test.mjs` | automatic replies of WhatsApp and Instagram in two languages, from the signed notice to what leaves for Meta: text, buttons, the public answer, the ready templates |
| `whatsapp-flows*.test.mjs` | automations of a shop's own events on WhatsApp, for a number of either kind: what is found, sent once, held back and why; who pays; who may; the switch (their ground is `flows-kit.mjs`) |
| `whatsapp-two-ways.test.mjs` | linking a number for the API alone, or one that stays on the phone: the window of Meta, the history, the echoes, and each way it fails safely |
| `campaigns.test.mjs` | a WhatsApp campaign to a set number of people: who gets it, who the next one reaches, and that a wrong number reaches nobody |
| `refunds-and-payouts.test.mjs` | what Paymob says it gave back, whole, in parts, before the payment, or falsely; and its payouts to the bank: once each, held with a reason when the money is in doubt |
| `links-page.test.mjs` | the links page: its document and what it refuses, its name and the old ones, who may touch it, the closed switch, two saves at once, backup, restore and the way back of its tables |
| `links-page-public.test.mjs` | the links page as a customer opens it: what is served and what is 404, the old name, prices and stock of this moment, the eleven blocks, hours after midnight, readable colours, our own fonts |
| `links-page-old.test.mjs` | a page of the old document is drawn byte for byte as before (the fixture in `fixtures/`) |
| `links-page-freedom.test.mjs` | «صفحتي» made the merchant's own: two languages, header, badges, more blocks, set times, the fourteen designs, and every new press counted |
| `links-page-pictures.test.mjs` | the upload: what is taken and refused, kept small as WebP, whose it is, 40 pictures and 8 MB, what is removed after seven days |
| `links-page-contrast.test.mjs` | in a browser: the main button readable in every design and colour; every route of the page known to the browser |
| `links-page-managers.test.mjs` | a manager with a list saved before the links page: what he inherits, what he does not, and how the owner takes it back |
| `links-page-publish.test.mjs` | the start screen from the shop's own data, publishing the saved draft only, pausing, earlier versions, the QR code, and who may do each |
| `links-page-switch.test.mjs` | the plan's own commands that open the page for one shop and close it, on an env file with and without a last newline |
| `links-page-closed.test.mjs` | the switch closed and the tables absent: 404, and the panel works |
| `sales-corrected.test.mjs` | a corrected sale read with its correction, and the letter, the bell, the files and the doors of the register saying what the cards say |
| `sales-papers.test.mjs` | the numbers printed in the PDF of the sales report, the profit report and the register, read out of the paper, against the screen, Excel and CSV (needs Chromium and `pdftotext`) |
| `open-trial.test.mjs` | who signs up from the website: everything open for fourteen days, the account closed after them, and what stays once he pays |
| `product-import.test.mjs` | a file of products and their tax: empty follows the shop, zero is exempt, which tax is taken out of an inclusive price, what cannot be read is refused, and a list exported and imported untouched changes nothing |
| `till-session.test.mjs` | the till and the inbox when the session ran out or must end: who is remembered goes on selling, who may not stay reads why at the door |
| `quiet-faults.test.mjs` | the next invoice number under any prefix, a product saved without touching its tax and stock, a refused receipt that says so, statements, cheques, deliveries, and a limit of requests that counts its own door |
| `last-day-of-month.test.mjs` | payroll, the VAT return and the chart as seen on the 31st (`world({ now })` sets the server's clock) |
| `campaign-hour.test.mjs` | a WhatsApp campaign set for an hour leaves at that hour of the shops |
| `google-reviews.test.mjs` | the hour of a Google review, by the button and by the command |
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

`w.command('2027-02-01 06:00:00', 'subscriptions:expire')` runs one command at that hour of the shops and gives back its mail; `w.minutes(...)` passes minutes of the schedule; `w.hand()` gives a process that stays and runs one command after another, for a file that passes through many minutes; `w.queue(hour)` works the queue until nothing is due; `w.service('node:worker', { ABAAD_NODE_WORKER: 'alone' }, enough)` starts the real one and stops it. No mail leaves the machine.

## Not covered yet

Printing on a real printer (the owner). Campaigns of WhatsApp. Of the scheduled commands at least twenty of a first day of the month are run and none may end in an error, but only seven have their result checked: subscriptions, payment links, sales missing from the books, salaries, low stock, the letter of the day, reminders of invoices. Of Paymob: refunds sent by the machine (switched off), and payouts from before the update. Instagram and Google. Of the website: its editor, gift cards and delivery times. Of payroll: advances, deductions, end of service. The platform's own screens (subscriptions, its invoices). For these a change is still tried by hand.

The numbers of selling, stock, money and permissions were also asked of Laravel once, on 2026-12-29 (v6.785): the same.

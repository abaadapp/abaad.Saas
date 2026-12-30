---
paths:
  - "app/Support/{Ledger,Books,BooksPeriod,Baisa,Money,Vat,VatLines,AccountingPolicies,CustomerInvoices,CreditSales,Cheques,Receivables,FinancialCorrections,PaymentLinks}.php"
  - "app/Support/{Payroll,Expense,CustomerPayment,CreditNote,Settlement}*.php"
  - "app/Http/Controllers/Admin/{Finance,Payroll}/**"
  - "resources/js/Pages/Admin/{Finance,CustomerInvoices,Payroll,Expenses}/**"
  - "node-migration/server/app/{finance,invoices,t2,t3d}/**"
  - "node-migration/server/app/purchases/expenses/**"
  - "node-migration/server/app/console/support/**"
---
# Accounting and finance: adopted rules

`S/…` is a file in app/Support, `N/…` one in node-migration/server/app, `T:…` a test class without "Test". All of these are enforced in code. Verify: domain `accounting`, also with `--pg`.

- **One door:** entries are written by `S/Ledger.php::post` (two lines or more, balanced, each line debit or credit only) and undone only by `reverse`, once. A posted entry is never edited or deleted: `T:TheLedgerIsNeverErased`.
- An entry points only at a document of the same shop: `T:AJournalEntryNeverPointsAtAnotherShopsDocument`.
- Nothing is written on or before the closed-books date or a filed VAT return; asked again under the shop lock: `S/BooksPeriod.php`.
- **Money** has 3 decimals. New exact arithmetic is in whole baisa, half up: `S/Baisa.php`. No float for a new amount.
- **VAT** is rounded per line and the document's tax is the sum of its lines; a document discount is spread over the lines first: `S/VatLines.php`.
- One owner of revenue per event: `S/Books.php::recordSale` for an order; `S/CustomerInvoices.php` only for an invoice without an order. A credit sale with an invoice is not posted twice.
- **Lock order:** shelves (by product id), then shop, then document or customer: `S/StockLedger.php::lockShelves`. "Was it already posted?" is asked under the shop lock, never before it.
- An expected unique-key collision is caught only through `S/Contention.php` (DEC-003): on PostgreSQL a bare catch leaves a dead transaction.
- Credit notes and supplier payments carry a request key: the same key returns the first result, the same key with other data is refused.
- An invoice is never collected past what it owes, except as explicit customer credit.
- A cheque stays under collection until a person records that it cleared or bounced. Payroll: one run a month; approval books the liability, payment clears it.

## Not approved: do not turn on, do not "finish"

`S/AccountingPolicies.php` holds the switches. All but `boutique_line_rounding` have `available => false` until the accountant and the owner decide (invoice corrections, expense accrual and prepaid, payroll proration, EOSB, social protection…). No migration may flip one: `T:NoMigrationFlipsAFinancialPolicy`. Coupon rounding stays as it is (owner, 2026-12-19).
An accounting treatment that is not written here or in code is a question for the owner, not a choice.

## On Node

The ledger's door is `N/console/support/ledger.ts::post` and `N/console/support/ledger_reverse.ts::reverse`; the till writes through its own, `N/t3/sale.ts::post`. Closed periods: `N/console/support/ledger.ts::assertOpen`, `N/t3d/period.ts`. Baisa and VAT per line: `N/t3/money.ts`. Finance, banks, payroll: `N/finance/`; invoices: `N/invoices/`; expenses: `N/purchases/expenses/`. The switches are generated from `AccountingPolicies`: a policy that is closed in Laravel answers the same refusal here, and its open state is **not ported** (22 routes): port it before the owner opens it.
Amounts are doubles rounded as PHP rounds, on purpose: do not "improve" one side.

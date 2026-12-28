# Speed: what was measured

Method: skill `abaad-performance`. Target: ordinary pages under 500 ms where possible (owner, 2026-12-28). Only measured numbers here, each with its conditions; numbers from different machines are not compared.

| Date | What | Before | After | Conditions |
|---|---|---|---|---|
| 2026-12-27 | Receivables screen | 24,134 queries | 13 | 380 invoices, same 22,016 values. C13, merged in #505 |
| 2026-12-28 | Products, orders, customers, receivables: server time | 90 to 121 ms (first request after start: 604 ms) | | Cloud session, SQLite, demo data of 12 products, one reading. **A check that the tool works, not a baseline** |

## Known gaps

- Nothing records slow queries or repeated ones, in development or in production. Proposal, after Node is stable: a counter of queries per request in tests of the main lists, and `log_min_duration_statement` read by the owner.
- No baseline yet at the size of a real shop. First work of the weekly pass once the freeze ends: dashboard, orders, invoices, products, customers, reports.
- PDF of a large orders report is the heaviest memory use; the Node side has its own numbers with C13.

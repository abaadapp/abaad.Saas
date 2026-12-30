# Speed: what was measured

Method: skill `abaad-performance`. Target: ordinary pages under 500 ms where possible (owner, 2026-12-28). Only measured numbers here, each with its conditions; numbers from different machines are not compared.

| Date | What | Before | After | Conditions |
|---|---|---|---|---|
| 2026-12-27 | Receivables screen | 24,134 queries | 13 | 380 invoices, same 22,016 values. C13, merged in #505 |
| 2026-12-28 | Products, orders, customers, receivables: server time | 90 to 121 ms (first request after start: 604 ms) | | Cloud session, SQLite, demo data of 12 products, one reading. **A check that the tool works, not a baseline** |

| 2026-12-27 | 26 screens on the server itself, average answer | Laravel 222 ms (demo shop), 413 ms (a real shop, selling hours) | Node 143 ms, 176 ms | Node as a reading shadow; C13's reading, the owner's hand |

## Known gaps

- Nothing records slow queries or repeated ones, in development or in production. Proposal, once Node is called stable: a counter of queries per request in tests of the main lists, and `log_min_duration_statement` read by the owner.
- No baseline yet at the size of a real shop. First work of the weekly pass once the freeze ends: dashboard, orders, invoices, products, customers, reports.
- PDF of a large orders report is the heaviest memory use on Node: 240 to 252 MB with `ABAAD_PDF_PART=120` (C15), on a server of 1 GB.

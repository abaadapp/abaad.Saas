---
name: abaad-performance
description: Measure and improve the speed and resource use of Abaad - slow screens, slow or repeated queries, N+1, memory - with numbers before and after. Use when a screen is slow, a list grows, a report or PDF uses much memory, or for the weekly performance pass.
argument-hint: "[route, screen or area]"
---
# Performance

Target from the owner (2026-12-28): ordinary pages answer in under **500 ms** where possible. Reports, PDF and exports are not ordinary pages; they have their own numbers. Never paid for with correct accounts, a security check, or a larger server.

1. **Measure first, on enough rows.** Demo data hides an N+1. Seed the size of a real shop (hundreds of invoices, thousands of orders) in a throwaway database, on PostgreSQL if the query matters.
   - Queries of a screen: in a test, `DB::enableQueryLog()`, `$this->actingAs($user)->get($url)`, count, and group by statement text to see repetition.
   - Time: `browser-check.cjs` prints the server's time and marks what is over the budget. Take the median of five; the first is cold.
   - One query: `EXPLAIN (ANALYZE, BUFFERS)` on PostgreSQL. Memory: `memory_get_peak_usage(true)`.
2. **Find the cause** in this order, as it has been here: a query in a loop or a model attribute; the same question asked several times in one request; a whole table loaded to count or sum; an index missing; too much sent to the browser; work that belongs in the queue.
3. **Change one thing.** Same figures, to the baisa: compare old and new output over many rows, as was done for the receivables screen (24,134 queries to 13, 22,016 values equal).
4. **Hold it** with a test on the **number of queries** while rows grow, never on time: `T:ALongerListAsksTheDatabaseNoMoreTimes`, `T:TheReceivablesScreenReadsItsInvoicesOnce`.
5. **Write it** in `docs/engineering/PERFORMANCE.md`: before, after, data size, machine, commit.

A cache is the last choice: it needs a rule for when it is emptied, per shop, and never holds a balance or a stock figure. Load tests (`ops/loadtest/`) run on an isolated server only. On the server nothing is measured by a session; prepare a read-only command for the owner.

While Node is replacing Laravel: measure and record freely, but a change of running code waits for the owner's word, and C13 must be told.

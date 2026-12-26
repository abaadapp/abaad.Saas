# Stock and transfers — what the flips left, and why

Tool: `c13/flip.mjs`. Every condition, operator, written column, statement and shop filter of the named files, flipped one at a time in a running Node; the two systems are compared in full (answer, session, every table). A flip counts as killed only when the difference is seen twice.

Files: `t5b/inventory.ts`, `t5b/kit.ts`, `t5b/stockcount.ts`, `products/inventory.ts`, `t5/shared.ts`, `t5/stock.ts`, `t5f/transfers.ts`.

**A fault of our own, found this way:** the stocktake scenarios named the products by a variable inside a key, and the runner filled values only. They counted no product at all. Fixed in `auto/scenario.mjs`; with real products both systems are equal.

**Two faults of the port, found this way and fixed:** a list filter in the transfers screen answered 500; a refused create for a JSON client lost the kept input.

## Left alive — stock

| Place | Why nothing changes |
|---|---|
| `t5b/inventory.ts` 61, 62, 112, 113 (locks); `t5/stock.ts` 33–35 (which rows, in which order) | Locks do not show in a single request. Removed one by one in `t5b/mutate.mjs`: a04, a05, a06, s03, s05 all killed by parallel requests or by the lock probe |
| `t5b/inventory.ts` 24 | The column is numeric: never «not a number» |
| 39, 64, 65, 166, 167 | The input rule has already refused a product of another shop or a deleted one; the second reading, under the lock, differs only when it is deleted in between. Same guard as in Laravel |
| 70, 115 (`last` ⇒ true) | With no earlier number `parseInt` gives nothing, then 0, then 1: the same first number |
| 88, `products/inventory.ts` 133 | The only added case is zero: refused by the rule, or adds zero to a sum |
| 92 | The text for any database error; `console.error` only writes the log |
| 109 (`isArr` ⇒ true) | The rule requires a list |
| `t5b/kit.ts` 27, 28 | The two refusals carry the same text and are caught together here. The closed period is told apart in transfers, see below. The ledger's other refusals need an unbalanced entry, which these doors never build |
| `t5b/kit.ts` 51 | Three random digits: masked in both systems |
| `t5b/stockcount.ts` 28, 30 | The guest's answer: judged by group G of `t5b/run.mjs` and by mutants g01–g03 |
| `t5b/stockcount.ts` 36 | The policy is closed in Laravel's register; no shop can open the screen |
| `products/inventory.ts` 49, 87, 94, 148; `t5/shared.ts` 11, 46, 57 | The value is empty, and the next expression gives the same for an empty value |
| `products/inventory.ts` 143; `t5/shared.ts` 32, 35; `t5/stock.ts` 64, 72 | A neighbour's rows enter a map that is read only by this shop's own ids |
| `t5/stock.ts` 19, 22–24, 40, 50, 52 | First shelf row of a product: the unique key gives the same end by the other path. Two at once cannot meet here, the shelf lock comes first |
| `t5/stock.ts` 42, 48, 73 | No branch, or nothing to move: refused before |
| `t5/stock.ts` 98–104 (`move`) | Not called by these doors; it belongs to sale, cancel and return, judged by their owners |

## Left alive — transfers (`t5f/transfers.ts`)

| Place | Why nothing changes |
|---|---|
| 102, 131, 570, 622 | An empty branch or page number becomes 0 or an empty text, and the next expression answers the same |
| 384, 395, 398 | The input rule has already refused the same branch twice, a line without quantity and an empty list |
| 433 | The route's own plan gate answers 403 first; from a supply request, its own gate refuses first |
| 444 (condition) | Locks more rows than needed, writes nothing |
| 444 (the lock) | Shows only between two requests: mutant s06 in `t5b/mutate.mjs` |
| 447 | A missing key is compared with NULL in SQL, which never matches |
| 506 | `enter` has already answered 403 |
| 566 | The pattern after it refuses an empty text |
| 641 | Sending goods writes no ledger entry, so no closed period; settling a difference does, and that branch is killed |
| 642, 714 (⇒ true) | Only a fault of the database itself would reach it: 500 in both systems, not produced on purpose |

// C13 — the approved stock count is switched off in code: its tab and its permission label must not reach any screen, on both systems alike (asked by the coordinator, 2026-12-24 08:45).
//   node c13/stock_count_hidden.mjs
import { L, N, db, jarOf, fetchPage } from '../auto/lib.mjs'
const MARKS = ['stock_count', 'stock-count', 'stock.countApprove', 'اعتماد الجرد المعتمد قبل تشغيل خصم المخزون'], PAGES = ['/admin/employees', '/admin/settings', '/admin/inventory', '/admin/inventory/stocktake']
let bad = 0
for (const actor of ['admin_a', 'inventory_a']) { const jar = await jarOf(actor); for (const u of PAGES) {
  const seen = {}; for (const [side, base] of [['laravel', L], ['node', N]]) { const r = await fetchPage(base, jar, u, {}); const p = { ...r.page?.props, translations: null }; seen[side] = { status: r.status, page: !!r.page, marks: MARKS.filter((m) => JSON.stringify(p).includes(m)) } }
  const ok = JSON.stringify(seen.laravel) === JSON.stringify(seen.node); if (!ok) bad++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${actor} ${u} ${JSON.stringify(seen.laravel)}${ok ? '' : ' ≠ ' + JSON.stringify(seen.node)}`) } }
await db.end(); process.exit(bad ? 1 : 0)

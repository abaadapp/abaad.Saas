// T2 — تحقّق مستقلّ على Laravel وحده: N مصروفات متزامنة في متجر واحد — كم يُكتب وكم يسقط بـdeadlock؟
//   node t2/laravel_burst.mjs [n=10] [rounds=3]
import { login, send, mark, since, db, L } from './lib.mjs'
const n = Number(process.argv[2] ?? 10); const rounds = Number(process.argv[3] ?? 3)
const A = await login('admin_a')
for (let r = 1; r <= rounds; r++) {
  const m = await mark(); const t0 = Date.now()
  await Promise.all(Array.from({ length: n }, (_, k) => send(L, 'POST', '/admin/expenses', A, { type: 'إيجار', description: `burst ${r}.${k}`, amount: '1.001', spent_at: '2026-12-18' })))
  const d = await since(m)
  const dead = d.rows.activity_logs.filter((x) => /deadlock/i.test(x.description)).length
  const other = d.rows.activity_logs.filter((x) => x.description.startsWith('تعذّر') && !/deadlock/i.test(x.description)).length
  console.log(`جولة ${r}: أُرسل ${n}، كُتب ${d.rows.expenses.length} مصروفًا و${d.rows.journal_entries.length} قيدًا، سقط بـdeadlock ${dead}، سقط بغيره ${other}، ${Date.now() - t0}ms`)
}
// طلبان فقط — أصغر حالة
for (let r = 1; r <= 5; r++) {
  const m = await mark()
  await Promise.all([0, 1].map((k) => send(L, 'POST', '/admin/expenses', A, { type: 'إيجار', description: `pair ${r}.${k}`, amount: '1.001', spent_at: '2026-12-18' })))
  const d = await since(m)
  console.log(`زوج ${r}: كُتب ${d.rows.expenses.length} من 2، deadlock ${d.rows.activity_logs.filter((x) => /deadlock/i.test(x.description)).length}`)
}
await db.end()

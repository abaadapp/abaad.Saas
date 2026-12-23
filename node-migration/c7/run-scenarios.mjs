// C7 — يشغّل سيناريوهات القسم: فرقُ القاعدة كلِّها، ووميضُ الجلسة، وفحوصُ الدفتر، وختمُ LiveStamp.
//   node c7/run-scenarios.mjs [ملفّ…] [--only <regex>]       (الافتراضيّ: كلُّها)
import { q, db, jarOf, gaps } from '../auto/lib.mjs'
import { books, CLOSED, createBaseline, dropBaseline, dumpState, FILES, load, restoreBaseline, runScenario, verdict } from './runner.mjs'
const A = process.argv.slice(2), at = A.indexOf('--only'), only = new RegExp(at < 0 ? '.' : A.splice(at, 2)[1])
let bad = 0
for (const name of A.length ? A : FILES) {
  const defs = (await load(name)).filter((d) => only.test(d.name)); let failed = 0
  for (const d of defs) await jarOf(d.actor)
  if (name === 'closed') await books(q, CLOSED)
  try {
    await createBaseline()
    const baseDump = await dumpState(gaps().db_noise.map((x) => x.table))
    for (const d of defs) {
      const r = await runScenario(d, { baseDump }), ok = verdict(d, r)
      if (!ok) failed++
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.name} — L=${JSON.stringify(r.statuses)} N=${JSON.stringify(r.nodeStatuses)} rows=${r.rows} ${r.writtenTables.join(',')}`)
      if (!ok) {
        for (const x of [...r.respDiffs.slice(0, 4), ...r.rowDiffs.slice(0, 5)]) console.log('   ✗', JSON.stringify(x).slice(0, 700))
        for (const s of ['laravel', 'node']) for (const x of [...r.ledger[s], ...r.stock[s].violations].slice(0, 3)) console.log(`   ✗ ${s}`, x)
      }
    }
    await restoreBaseline()
  } finally {
    await dropBaseline()
    if (name === 'closed') await books(q, null)
  }
  bad += failed
  console.log(`${failed ? 'FAIL' : 'ok'} ${name}: ${defs.length} سيناريو، ${failed} ساقط`)
}
await db.end(); process.exit(bad ? 1 : 0)

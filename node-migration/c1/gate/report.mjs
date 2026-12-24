// يلخّص البرهان: node c1/gate/report.mjs <مجلّد فيه proof-cX-old.jsonl وproof-cX-new.jsonl> [--list]
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const dir = process.argv[2], list = process.argv.includes('--list'), KIND = { time: 'وقت', date: 'تاريخ', link: 'رابط', file: 'ملفّ' }
const read = (f) => (existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [])
let missed = 0
for (const id of ['c3', 'c4', 'c5', 'c6', 'c10', 'c11', 'c12', 'c14', 'c16']) {
  const [old, now] = ['old', 'new'].map((m) => read(resolve(dir, `proof-${id}-${m}.jsonl`))); if (!now.length) continue
  const dirty = [...old, ...now].filter((r) => r.clean === false).map((r) => r.scenario)
  for (const kind of Object.keys(KIND)) {
    const pick = (l) => l.filter((r) => r.kind === kind && r.changed > 0), a = pick(old), b = pick(now); if (!a.length && !b.length) continue
    const m = b.filter((r) => !r.seen); missed += m.length
    console.log(`${id} ${KIND[kind]}: القديم كشف ${a.filter((r) => r.seen).length} وفاته ${a.filter((r) => !r.seen).length} من ${a.length} · الجديد كشف ${b.length - m.length} وفاته ${m.length} من ${b.length}`)
    if (list) for (const r of m) console.log(`    فات الجديد: ${r.scenario} — ${r.name}`)
  }
  if (dirty.length) console.log(`   (سيناريوهات سقطت بلا حقن فلم تُحقن: ${[...new Set(dirty)].join('، ')})`)
}
process.exit(missed ? 1 : 0)

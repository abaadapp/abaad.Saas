// قائمة أسماء الفحوص لكلّ خطوةٍ من تشغيلٍ كامل (reports/check-names/<خطوة>.txt) كي يُقارَن أيّ تغيّر في العدد بالاسم.
//   node manifest/names.mjs            (يستدعيه run-all.sh في آخره؛ يقرأ results/*.json ويكتب ملفّاتٍ مُودَعة)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'); const OUT = resolve(POC, 'reports/check-names'); mkdirSync(OUT, { recursive: true })
const STEPS = { t2: 't2-results', t3: 't3-results', t3b: 't3b-results', t3c: 't3c-results', t3d: 't3d-results', t5a: 't5a-run', t5b: 't5b-run' }
for (const [step, file] of Object.entries(STEPS)) {
  const f = resolve(POC, 'results', file + '.json'); if (!existsSync(f)) { console.log(`names: ${step}: لا ملفّ (${file}.json)`); continue }
  const d = JSON.parse(readFileSync(f, 'utf8')); const rows = Array.isArray(d) ? d : d.results ?? []
  if (!rows.length || typeof rows[0] !== 'object') { console.log(`names: ${step}: شكلٌ غير معروف`); continue }
  const lines = rows.map((r) => `${r.group ?? ''}\t${String(r.name ?? r.title ?? '').replace(/\s+/g, ' ')}\t${r.ok ? 'ok' : 'FAIL'}`).sort()
  writeFileSync(resolve(OUT, step + '.txt'), `# ${step}: ${rows.length} فحصًا، ${rows.filter((r) => !r.ok).length} ساقطًا\n` + lines.join('\n') + '\n')
  console.log(`names: ${step}: ${rows.length}`)
}

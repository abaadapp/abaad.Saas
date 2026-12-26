// C12 — الطفراتُ العشر التي بقيت حيّةً في قائمة الشركات عند T12: تُزرع واحدةً واحدةً في نسخة الاختبار ويُشغَّل عليها `list/`. تُقرأ نصوصُها من t12/mutate.mjs نفسه.   node c12/t12-mutants.mjs [m130,m140]
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), ONLY = process.argv[2]?.split(','), WANT = ['m128', 'm130', 'm132', 'm133', 'm140', 'm141', 'm145', 'm147', 'm151', 'm153'].filter((m) => !ONLY || ONLY.includes(m)), src = readFileSync(resolve(POC, 't12/mutate.mjs'), 'utf8')
if (!/abaad_c12/.test(process.env.ABAAD_POC_DB ?? '')) throw new Error('في نسخة اختبار C12 وحدها')
const list = []; const M = (mid, file, find, repl, _g, what) => list.push({ mid, file, find, repl, what })
// كلُّ سطرٍ `M('mNNN', …),` عبارةٌ مستقلّة في المصدر
for (const line of src.split('\n')) if (WANT.some((w) => line.trim().startsWith(`M('${w}'`))) new Function('M', line.trim().replace(/,\s*(\/\/.*)?$/, ''))(M)
if (list.length !== WANT.length) throw new Error(`وُجد ${list.length} من ${WANT.length} في t12/mutate.mjs — حدّث الفرع`)
const restart = () => spawnSync('bash', [resolve(POC, 'servers.sh'), 'restart-node'], { stdio: 'ignore' }), run = () => spawnSync('node', ['c12/writes.mjs', '--quiet', '--only', 'list/'], { cwd: POC, encoding: 'utf8' })
let bad = 0
const clean = run(); if (clean.status !== 0) { console.log(clean.stdout); throw new Error('الأساس ساقط') }
for (const m of list) {
  const file = resolve(POC, 'server/app', m.file), text = readFileSync(file, 'utf8')
  if (text.split(m.find).length !== 2) { console.log(`FAIL ${m.mid} النصّ لا يوجد مرّةً واحدة`); bad++; continue }
  try { writeFileSync(file, text.replace(m.find, () => m.repl)); restart(); const r = run(), hit = r.stdout.match(/^FAIL {2}(list\/.*?) \[/m)?.[1]; if (!hit) bad++; console.log(`${hit ? 'مقتولة' : 'باقية '} ${m.mid} ${m.what} ${hit ? '— ' + hit : ''}`) } finally { writeFileSync(file, text) }
}
restart()
console.log(`${bad || list.length !== WANT.length ? 'FAIL' : 'PASS'}  [c12] طفراتُ T12 — ${list.length - bad} من ${WANT.length} مقتولة`)
process.exit(bad ? 1 : 0)

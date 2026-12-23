// C7 — auto/get-parity على مسارات القسم، ويسقط عند أيّ فرقٍ سوى المعلَن:
//   معرّفٌ لا يطابق قيد المسار (‎statement/abc-zzz‎) لا مسارَ له في Node أصلًا فيبلغ Laravel خلف nginx؛ والمقارنةُ المباشرة تراه صفحةَ 404 بقالبٍ آخر.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..')
const p = spawnSync('node', ['auto/get-parity.mjs', '--routes', '^/admin/(finance|bank|payroll)', '--out', 'get-parity-c7'], { cwd: POC, encoding: 'utf8', maxBuffer: 1 << 28 })
const lines = (p.stdout + p.stderr).split('\n'), bad = lines.filter((l) => /^FAIL|✗/.test(l) && !/statement\/\{id\?\}/.test(l))
const st = lines.find((l) => /statement\/\{id\?\}/.test(l) && /فحصًا/.test(l)) ?? '', n = Number(/(\d+) فروق/.exec(st)?.[1] ?? 0)
const total = lines.find((l) => l.startsWith('AUTO-GET')) ?? ''
console.log(lines.filter((l) => /\[auto-get\]/.test(l)).join('\n'))
// 18 = الفاعلون التسعة الذين يبلغون الصفحة × صيغتين
if (n !== 18 || !total || bad.length) { console.log(bad.join('\n') || p.stderr.slice(-800)); console.log(`FAIL get-parity: ${total} (المعلَن ${n} والمتوقَّع 18)`); process.exit(1) }
console.log(`ok get-parity: ${total.replace(/ →.*/, '')} — كلُّ الفروق ${n} من المعرّف غير الرقميّ المعلَن`)

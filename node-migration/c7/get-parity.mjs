// C7 — auto/get-parity على مسارات القسم، ويسقط عند أيّ فرق (المعرّفُ غيرُ الرقميّ في ‎statement/{id?}‎ كان فرقًا معلَنًا حتّى وصلت صفحةُ الخطأ المشتركة)
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..')
const p = spawnSync('node', ['auto/get-parity.mjs', '--routes', '^/admin/(finance|bank|payroll)', '--out', 'get-parity-c7'], { cwd: POC, encoding: 'utf8', maxBuffer: 1 << 28 })
const lines = (p.stdout + p.stderr).split('\n'), bad = lines.filter((l) => /^FAIL|✗/.test(l) || (/\[auto-get\]/.test(l) && !/ 0 فروق/.test(l)))
const total = lines.find((l) => l.startsWith('AUTO-GET')) ?? ''
console.log(lines.filter((l) => /\[auto-get\]/.test(l)).join('\n'))
if (!/ diffs=0 /.test(total) || bad.length) { console.log(bad.join('\n') || p.stderr.slice(-800)); console.log(`FAIL get-parity: ${total}`); process.exit(1) }
console.log(`ok get-parity: ${total.replace(/ →.*/, '')}`)

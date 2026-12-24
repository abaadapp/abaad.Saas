// C11 — ما نجا من السيناريوهات أو لم تبلغه (results/mutants-*.json) يُعرض على متّجهات PHP: node c11/mutate_vectors.mjs [--last: بعد mutate.mjs --left] [--only نمط: طفراتُ ملفّاتٍ تكفيها المتّجهات]   (بعد mutate.mjs بأجزائه، وvectors.mjs)
import { spawn } from 'node:child_process'
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { instrument } from './instrument.mjs'
const POC = resolve(import.meta.dirname, '..'), OUT = resolve(POC, 'c11/results'), SRC = resolve(POC, 'server/app/purchases'), COPY = resolve(POC, 'server/app/purchases_c11_mutants')
if (POC.startsWith('/home/user')) throw new Error('هذه نسخةُ العمل لا نسخةُ الاختبار')
const at = process.argv.indexOf('--only'), only = at > 0 ? new RegExp(process.argv[at + 1]) : null
const parts = only ? [] : [0, 1].map((p) => resolve(OUT, `mutants-${process.argv.includes('--last') ? 'last-' : ''}${p}.json`)).filter(existsSync).map((f) => JSON.parse(readFileSync(f, 'utf8')))
let left = parts.flatMap((p) => [...p.survived.map((m) => ({ ...m, was: 'survived' })), ...p.untouched.map((m) => ({ ...m, was: 'untouched' }))])
cpSync(SRC, COPY, { recursive: true })
const verdict = new Map()
try {
  const sites = instrument(COPY)
  if (only) left = sites.map((m, n) => ({ ...m, n, was: 'untouched' })).filter((m) => m.file && only.test(m.file))
  // ترقيمُ الطفرات يتبدّل بتبدّل ملفٍّ آخر: يُعثر عليها بملفّها ونصّها وناتجها
  const taken = new Set()
  for (const m of left) {
    m.n = sites.findIndex((s, n) => !taken.has(n) && s?.file === m.file && s.line === m.line && s.kind === m.kind && s.text === m.text && s.to === m.to)
    if (m.n < 0) throw new Error(`المصدرُ تغيّر بعد تشغيل الطفرات: ${m.file}:${m.line}`)
    taken.add(m.n)
  }
  left.sort((a, b) => a.n - b.n)
  const lane = async (queue) => {
    while (queue.length) await new Promise((done, no) => {
      const p = spawn('node', ['--max-old-space-size=1200', resolve(POC, 'c11/vectors.mjs'), '--replay', '--mutants'], { env: { ...process.env, C11_SRC: COPY }, stdio: ['pipe', 'pipe', 'inherit'] })
      let on = null, buf = '', timer, stopped = false
      // طفرةٌ تدور بلا نهاية: قُتلت، ويُستأنف بما بعدها
      const watch = () => { clearTimeout(timer); timer = setTimeout(() => { if (on !== null) { verdict.set(on, 'killed (لا ينتهي)'); queue.splice(0, queue.indexOf(on) + 1) } stopped = true; p.kill('SIGKILL') }, 40000) }
      watch(); p.stdin.end(JSON.stringify(queue))
      p.stdout.on('data', (d) => { watch(); buf += d; const lines = buf.split('\n'); buf = lines.pop(); for (const l of lines) { if (l.startsWith('> ')) on = Number(l.slice(2)); else { const [n, ...v] = l.split(' '); if (/^\d+$/.test(n)) { verdict.set(Number(n), v.join(' ')); queue.splice(0, queue.indexOf(Number(n)) + 1); on = null } } } })
      p.on('close', (code) => { clearTimeout(timer); if (stopped) done(); else if (code !== 0 && on !== null) { verdict.set(on, 'killed (أسقط العمليّة)'); queue.splice(0, queue.indexOf(on) + 1); done() } else if (code !== 0) no(new Error('توقّفت المتّجهات قبل تمامها — شغّل node c11/vectors.mjs كاملًا أوّلًا')); else done() })
    })
  }
  const all = left.map((m) => m.n), third = Math.ceil(all.length / 3)
  await Promise.all([0, 1, 2].map((i) => lane(all.slice(i * third, (i + 1) * third))))
} finally { rmSync(COPY, { recursive: true, force: true }) }
const rest = left.filter((m) => !verdict.get(m.n)?.startsWith('killed'))
writeFileSync(resolve(OUT, only ? 'mutants-vectors.json' : 'mutants-left.json'), JSON.stringify(rest, null, 1))
for (const m of rest) console.log(`${m.was === 'untouched' && verdict.get(m.n) === 'untouched' ? 'لم تُبلغ' : 'نجت'}  ${m.file}:${m.line} [${m.kind}] «${m.text}» ⇒ ${m.to}`)
console.log(`[c11] الطفرات بعد المتّجهات: ${left.length} ⇒ قتلت المتّجهات ${left.length - rest.length}، بقيت ${rest.length}`)

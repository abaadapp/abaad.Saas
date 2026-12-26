// C11 — ما نجا من السيناريوهات أو لم تبلغه (results/mutants-*.json) يُعرض على متّجهات PHP: node c11/mutate_vectors.mjs [--last: بعد mutate.mjs --left] [--only نمط [أنواعُ متّجهات…]: طفراتُ ملفّاتٍ تكفيها المتّجهات]   (بعد mutate.mjs بأجزائه، وvectors.mjs)
import { spawn } from 'node:child_process'
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { instrument } from './instrument.mjs'
const POC = resolve(import.meta.dirname, '..'), OUT = resolve(POC, 'c11/results'), SRC = resolve(POC, 'server/app/purchases'), COPY = resolve(POC, 'server/app/purchases_c11_mutants')
if (POC.startsWith('/home/user')) throw new Error('هذه نسخةُ العمل لا نسخةُ الاختبار')
const at = process.argv.indexOf('--only'), only = at > 0 ? new RegExp(process.argv[at + 1]) : null, kinds = at > 0 ? process.argv.slice(at + 2) : []
const parts = only ? [] : [0, 1].map((p) => resolve(OUT, `mutants-${process.argv.includes('--last') ? 'last-' : ''}${p}.json`)).filter(existsSync).map((f) => JSON.parse(readFileSync(f, 'utf8')))
let left = parts.flatMap((p) => [...p.survived.map((m) => ({ ...m, was: 'survived' })), ...p.untouched.map((m) => ({ ...m, was: 'untouched' }))])
cpSync(SRC, COPY, { recursive: true })
// C11_AGAIN نمط: ما لا يطابقه من الملفّات يُعاد منه ما بقي في mutants-vectors.json وحده
const AGAIN = process.env.C11_AGAIN ? new RegExp(process.env.C11_AGAIN) : null, known = new Set(AGAIN ? JSON.parse(readFileSync(resolve(OUT, 'mutants-vectors.json'), 'utf8')).map((m) => `${m.file}:${m.kind}:${m.text}:${m.to}`) : [])
const verdict = new Map(), fell = new Set()
try {
  const sites = instrument(COPY)
  if (only) left = sites.map((m, n) => ({ ...m, n, was: 'untouched' })).filter((m) => m.file && only.test(m.file) && (!AGAIN || AGAIN.test(m.file) || known.has(`${m.file}:${m.kind}:${m.text}:${m.to}`)))
  // ترقيمُ الطفرات يتبدّل بتبدّل ملفٍّ آخر: يُعثر عليها بملفّها ونصّها وناتجها
  const taken = new Set()
  for (const m of left) {
    const near = sites.map((s, n) => n).filter((n) => !taken.has(n) && ['file', 'kind', 'text', 'to'].every((k) => sites[n]?.[k] === m[k])).sort((a, b) => Math.abs(sites[a].line - m.line) - Math.abs(sites[b].line - m.line))
    m.n = near[0] ?? -1
    if (m.n < 0) { if (!sites.some((s) => s && ['file', 'kind', 'text', 'to'].every((k) => s[k] === m[k]))) console.log(`ذهب نصُّها: ${m.file}:${m.line} «${m.text}» — شغّل mutate.mjs --only على الملفّ`); continue } // وما وُجد نصُّه مكرَّرٌ بين الجزأين
    m.line = sites[m.n].line
    taken.add(m.n)
  }
  left = left.filter((m) => m.n >= 0)
  left.sort((a, b) => a.n - b.n)
  const lane = async (queue) => {
    while (queue.length) await new Promise((done, no) => {
      const p = spawn('node', [`--max-old-space-size=${process.env.C11_HEAP ?? 1200}`, resolve(POC, 'c11/vectors.mjs'), '--replay', '--mutants', ...kinds], { env: { ...process.env, C11_SRC: COPY }, stdio: ['pipe', 'pipe', 'inherit'] })
      let on = null, buf = '', timer, stopped = false
      // طفرةٌ تدور بلا نهاية (لا نبضةَ منها): قُتلت، ويُستأنف بما بعدها
      const watch = () => { clearTimeout(timer); timer = setTimeout(() => { if (on !== null) { verdict.set(on, 'killed (لا ينتهي)'); queue.splice(0, queue.indexOf(on) + 1) } stopped = true; p.kill('SIGKILL') }, on === null ? 120000 : 40000) }
      watch(); p.stdin.end(JSON.stringify(queue))
      p.stdout.on('data', (d) => { watch(); buf += d; const lines = buf.split('\n'); buf = lines.pop(); for (const l of lines) { if (l.startsWith('> ')) on = Number(l.slice(2)); else { const [n, ...v] = l.split(' '); if (/^\d+$/.test(n)) { verdict.set(Number(n), v.join(' ')); if (verdict.size % 100 === 0) console.log(`# ${verdict.size} من ${left.length}`); queue.splice(0, queue.indexOf(Number(n)) + 1); on = null } } } })
      p.on('close', (code) => { clearTimeout(timer); if (stopped) done(); else if (code !== 0 && on !== null) { /* سقوطٌ مرّتين في عمليّتين: من الطفرة لا من ذاكرةٍ تراكمت */ if (fell.has(on)) { verdict.set(on, 'killed (أسقط العمليّة)'); queue.splice(0, queue.indexOf(on) + 1) } else { fell.add(on); queue.splice(0, queue.indexOf(on)) } done() } else if (code !== 0) no(new Error('توقّفت المتّجهات قبل تمامها — شغّل node c11/vectors.mjs كاملًا أوّلًا')); else done() })
    })
  }
  const all = left.map((m) => m.n), lanes = Number(process.env.C11_LANES ?? 3)
  await Promise.all(Array.from({ length: lanes }, (_, i) => lane(all.filter((_m, j) => j % lanes === i))))
} finally { rmSync(COPY, { recursive: true, force: true }) }
writeFileSync(resolve(OUT, 'mutants-verdicts.json'), JSON.stringify(left.map((m) => [m.file, m.line, m.text, m.to, verdict.get(m.n)]), null, 1))
const rest = left.filter((m) => !verdict.get(m.n)?.startsWith('killed'))
writeFileSync(resolve(OUT, only ? 'mutants-vectors.json' : 'mutants-left.json'), JSON.stringify(rest, null, 1))
for (const m of rest) console.log(`${m.was === 'untouched' && verdict.get(m.n) === 'untouched' ? 'لم تُبلغ' : 'نجت'}  ${m.file}:${m.line} [${m.kind}] «${m.text}» ⇒ ${m.to}`)
console.log(`[c11] الطفرات بعد المتّجهات: ${left.length} ⇒ قتلت المتّجهات ${left.length - rest.length}، بقيت ${rest.length}`)

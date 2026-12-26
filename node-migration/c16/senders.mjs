// C16 — إرسالا المنصّة من الزرّ إلى بديل Meta، في عالمٍ يزيد على عالم القسم طلبَي تسجيلٍ وشركةً سدّدت ووقّعت.   [C16_PYTHON=…/python] node c16/senders.mjs [بادئةٌ،بادئة] [--quiet]
import { spawnSync } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { papers, print, run } from './runner.mjs'
import scenarios from './scenarios_senders.mjs'
import { id, OUT, POC, seedSenders, world } from './world.mjs'
const want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', quiet = process.argv.includes('--quiet'), chosen = (d) => want.split(',').some((w) => d.name.startsWith('send ' + w) || d.name.startsWith(w))
const DISK = resolve(POC, 'laravel-ref/storage/app'), tree = () => new Set(readdirSync(DISK, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => resolve(e.parentPath, e.name)))
const DIR = resolve(OUT, 'papers-senders'); rmSync(DIR, { recursive: true, force: true }); mkdirSync(DIR, { recursive: true })
let failed = 0, n = 0, drawn = 0
const had = tree()
await world(['super', 'psales'], async () => {
  await seedSenders()
  const seeded = tree()
  for (const def of scenarios(id).filter(chosen)) {
    papers.length = 0
    const r = await run(def).catch((e) => ({ name: def.name, ok: false, diffs: [{ what: 'عطبُ السيناريو', laravel: String(e?.message ?? e).slice(0, 900), node: '' }], statuses: [], node: [], wrote: '' }))
    const k = papers.length / 2, want = def.same ?? def.drawn
    if (want && k !== want) { r.ok = false; r.diffs.push({ what: 'عددُ الملفّات المرفوعة', laravel: want, node: k }) }
    // الأصلُ المحفوظ يخرج بايتاتُه كما هي من النظامين
    if (def.same && k === want) for (let i = 0; i < k; i++) if (!papers[i].equals(papers[i + k])) { r.ok = false; r.diffs.push({ what: `بايتاتُ الملفّ ${i + 1}`, laravel: papers[i].length, node: papers[i + k].length }) }
    if (def.drawn && k === want) for (let i = 0; i < k; i++) { drawn++; for (const [who, b] of [['laravel', papers[i]], ['node', papers[i + k]]]) writeFileSync(resolve(DIR, `${def.name.slice(5)} ${i + 1}.${who}.pdf`), b) }
    n++; if (!r.ok) failed++
    if (!r.ok || !quiet) print(r)
    const now = tree(), lost = [...seeded].filter((f) => !now.has(f)), left = [...now].filter((f) => !seeded.has(f))
    if (lost.length || left.length) { failed++; console.log(`FAIL  ${def.name}: ملفّاتٌ بقيت ${left.length} أو ضاعت ${lost.length} ${[...left, ...lost][0]}`); for (const f of left) unlinkSync(f) }
  }
}).finally(() => { for (const f of tree()) if (!had.has(f)) unlinkSync(f) })
if (drawn) { const py = spawnSync(process.env.C16_PYTHON ?? process.env.C15_PYTHON ?? 'python3', ['c16/pdf.py', DIR], { cwd: POC, encoding: 'utf8' }); console.log(py.stdout + py.stderr.slice(-600)); if (py.status) failed++ }
console.log(`${failed ? 'FAIL' : 'PASS'}  [c16] إرسالا المنصّة ${want} — ${n} سيناريو، ${failed} مختلف`); process.exit(failed ? 1 : 0)

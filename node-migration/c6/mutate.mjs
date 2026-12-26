// C6 — الطفرات: كلُّ حارسٍ وسطرِ مالٍ يُنزع في نسخة الخادم الجارية ثمّ تُشغَّل سيناريوهاتُه (أو متّجهاتُه)؛ ما لم يختلف شيءٌ فقد نجا.
//   node c6/mutate.mjs [جزء من الاسم] [--part=1/2] [--from=100] [--files=payments.ts,cancel.ts]  (القسمُ لنسختَي اختبارٍ معًا، والبدءُ من حيث وقف)      يعيد تشغيل خادم Node لكلّ طفرة ويعيد الملفّ كما كان دائمًا. جانبُ Laravel يُحسب مرّةً لكلّ سيناريو.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { OUT, POC } from './lib.mjs'
import MUTANTS from './mutants.mjs'
import { restart } from './node.mjs'
import { run } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { id, world } from './world.mjs'
const DIR = resolve(POC, 'server/app/invoices'), args = process.argv.slice(2), want = args.find((a) => !a.startsWith('--')) ?? '', files = args.find((a) => a.startsWith('--files='))?.slice(8).split(','), [part, parts] = (args.find((a) => a.startsWith('--part='))?.slice(7) ?? '1/1').split('/').map(Number)
const list = MUTANTS.filter((m) => m.join(' ').includes(want) && (!files || files.includes(m[0]))).filter((_, i) => i % parts === part - 1).slice(Number(args.find((a) => a.startsWith('--from='))?.slice(7) ?? 0)), original = {}, unfit = new Set(), survived = [], t0 = Date.now()
if (!existsSync(resolve(OUT, 'vectors.out.jsonl'))) spawnSync('node', ['c6/vectors.mjs'], { cwd: POC })
async function killer(all, names) {
  if (names === 'vectors') return spawnSync('node', ['c6/vectors.mjs', '--replay'], { cwd: POC }).status !== 0 && 'المتّجهات'
  if (!(await restart())) return 'لم يُقلع'
  for (const prefix of names.split(',')) {
    const chosen = all.filter((d) => d.name.startsWith(prefix) && !unfit.has(d.name))
    if (!chosen.length) throw new Error('لا سيناريو باسم ' + prefix)
    for (const d of chosen) if (!(await run(d, { cached: true })).ok) return d.name
  }
  return false
}
await world(actorsOf(() => true), async () => {
  const all = scenarios(id)
  try {
    // شاهدٌ بلا طفرة بعد إعادة تشغيلٍ مثلِها: ما لا يمرّ هنا لا يقتل
    if (!(await restart())) throw new Error('الخادمُ لم يُقلع')
    const names = new Set(list.flatMap((m) => (m[3] === 'vectors' ? [] : m[3].split(','))))
    for (const d of all.filter((x) => [...names].some((n) => x.name.startsWith(n)))) { const r = await run(d, { cached: true }); if (!r.ok) { unfit.add(d.name); console.log(`لا يشهد (يختلف بلا طفرة): ${d.name} ${r.crash ?? JSON.stringify(r.diffs[0])}`.slice(0, 400)) } }
    if (unfit.size > 3) throw new Error('سيناريوهاتٌ كثيرةٌ تختلف بلا طفرة')
    for (const [file, from, to, names] of list) {
      const path = resolve(DIR, file)
      original[path] ??= readFileSync(path, 'utf8')
      const hits = original[path].split(from).length - 1
      if (hits !== 1) throw new Error(`الطفرة لا تطابق موضعًا واحدًا (${hits}): ${file} «${from}»`)
      writeFileSync(path, original[path].replace(from, () => to))
      const dead = await killer(all, names)
      console.log(`${dead ? 'قُتلت' : '✗ نجت'}  ${file} «${from.trim().slice(0, 70)}»⇒«${to.trim().slice(0, 40)}» ${dead ? '← ' + dead : `(${names})`} ${Math.round((Date.now() - t0) / 1000)}s`)
      if (!dead) survived.push([file, from, to])
      writeFileSync(path, original[path])
    }
  } finally {
    for (const [p, c] of Object.entries(original)) writeFileSync(p, c)
    await restart()
  }
})
writeFileSync(resolve(OUT, 'mutants.json'), JSON.stringify({ total: list.length, survived }, null, 1))
console.log(`${survived.length ? 'FAIL' : 'PASS'}  [c6] الطفرات — ${list.length}: قُتلت ${list.length - survived.length}، ناجية ${survived.length}`)
process.exit(survived.length ? 1 : 0)

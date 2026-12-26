// C8 — أيُّ سيناريو يبلغ كلَّ شرطٍ من المولَّد، وبأيّ حُكم: يُلفّ كلُّ شرطٍ بعدّادٍ في نسخة الخادم الجارية، وتُشغَّل السيناريوهاتُ على Node وحده، ثمّ تعود الشيفرةُ كما كانت.
//   node c8/reach.mjs [بادئات]      ← c8/results/reach.json (وفي المختبر reach-lab.json). يقرؤه mutate_http.mjs --generated
import { execSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC } from '../c4/lib.mjs'
import { conditions, pagesOf } from './conditions.mjs'
import { side } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { id, N, q, world } from './world.mjs'
const DIR = resolve(POC, 'server/app/orders'), OUT = resolve(POC, 'c8/results'), LOG = resolve(OUT, 'reach.log'), list = conditions(DIR), files = Object.groupBy(list, (c) => c.file), original = {}
const want = process.argv.slice(2).filter((a) => !a.startsWith('--')).flatMap((a) => a.split(',')), restart = () => execSync('bash servers.sh restart-node', { cwd: POC, stdio: 'ignore' }), hits = {}, both = {}
const COUNT = `import { appendFileSync as c8write } from 'node:fs'\nconst c8hit = (k: string, v: any): any => { c8write(${JSON.stringify(LOG)}, k + (v ? '+' : '-') + '\\n'); return v }\n`
const skipped = []
try {
  for (const [file, cs] of Object.entries(files)) {
    const path = resolve(DIR, file); let s = (original[path] = readFileSync(path, 'utf8'))
    for (const c of cs.toSorted((a, b) => b.open - a.open)) s = s.slice(0, c.open) + `(c8hit('${c.key}', ${c.cond}))` + s.slice(c.end + 1)
    writeFileSync(path, COUNT + s)
  }
  restart()
  await world([...new Set([...actorsOf(scenarios({})), 'cashier_a', 'accountant_a', 'c8_branch', 'c8_orders'])], async () => {
    const all = [...scenarios(id), ...(process.env.C8_POLICIES ? [] : await pagesOf(q))].filter((d) => !want.length || want.some((w) => d.name.startsWith(w)))
    for (const def of all) {
      writeFileSync(LOG, '')
      try { await side(N, def) } catch (e) { skipped.push(`${def.name}: ${e.message.slice(0, 80)}`) }
      for (const line of new Set(readFileSync(LOG, 'utf8').split('\n').filter(Boolean))) { const k = line.slice(0, -1); (hits[k] ??= new Set()).add(def.name); (both[k] ??= new Set()).add(line.at(-1)) }
    }
    console.log(`سيناريوهات ${all.length}، تعذّر ${skipped.length} ${skipped.slice(0, 3)}`)
  })
} finally { for (const [p, c] of Object.entries(original)) writeFileSync(p, c); restart() }
const target = resolve(OUT, process.env.C8_POLICIES ? 'reach-lab.json' : 'reach.json')
if (want.length && existsSync(target)) for (const [k, names] of Object.entries(JSON.parse(readFileSync(target, 'utf8')))) for (const n of names) (hits[k] ??= new Set()).add(n) // بادئاتٌ تُزاد على خريطةٍ سبقت
writeFileSync(resolve(OUT, process.env.C8_POLICIES ? 'reach-lab.json' : 'reach.json'), JSON.stringify(Object.fromEntries(Object.entries(hits).map(([k, v]) => [k, [...v]])), null, 1))
const never = list.filter((c) => !hits[c.key]), one = list.filter((c) => both[c.key]?.size === 1)
for (const c of never) console.log(`لا يُبلَغ  ${c.key}  ${c.cond.replace(/\s+/g, ' ').slice(0, 150)}`)
console.log(`[c8] الشروط ${list.length}: لا يُبلَغ ${never.length}، بحكمٍ واحدٍ دائمًا ${one.length}`)

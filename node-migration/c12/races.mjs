// C12 — أيُّ سيناريو متزامنٍ له أكثرُ من نتيجةٍ مشروعة؟ كلُّ جانبٍ يُعاد وحدَه مرّاتٍ وتُعدّ نتائجُه المختلفة، فيُعرف السباقُ أمن Laravel هو أم من Node أم من الأداة.
//   node c12/races.mjs [--rounds 10] [--shard i/n] [--only نصّ]
import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { id, world, L, N } from './world.mjs'
import { side, compare } from './runner.mjs'
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const rounds = Number(arg('--rounds', 10)), [i, n] = arg('--shard', '1/1').split('/').map(Number), only = arg('--only', '')
await world(['super', 'psales', 'admin_a'], async () => {
  const dir = resolve(import.meta.dirname, 'scenarios'), all = []
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.mjs')).sort()) all.push(...(await import(resolve(dir, f))).default(id))
  for (const def of all.filter((d) => d.steps.some((s) => s.parallel) && d.name.includes(only)).filter((_, k) => k % n === i - 1)) {
    const kinds = [] // { sample, L: عدد, N: عدد }
    for (let r = 0; r < rounds; r++) for (const [who, base] of [['L', L], ['N', N]]) {
      const got = await side(base, def)
      let kind = kinds.find((k) => compare({ ...def, writes: undefined, expect: undefined }, structuredClone(k.sample), structuredClone(got)).ok)
      if (!kind) { kind = { sample: got, L: 0, N: 0 }; kinds.push(kind); if (kinds.length > 1) kind.why = compare({ ...def, writes: undefined, expect: undefined }, structuredClone(kinds[0].sample), structuredClone(got)).diffs.slice(0, 3) }
      kind[who]++
    }
    console.log(`${kinds.length === 1 ? 'واحدة' : 'متعدّدة'}  ${def.name}  ${kinds.map((k) => `L${k.L}/N${k.N}`).join('  ')}`)
    for (const k of kinds.slice(1)) for (const d of k.why) console.log(`     ${d.what}: ${JSON.stringify(d.laravel)?.slice(0, 500)}\n       ⇢ ${JSON.stringify(d.node)?.slice(0, 500)}`)
  }
})

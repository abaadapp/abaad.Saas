// C12 — كلّ سيناريوهات الكتابة:  node c12/writes.mjs [--only <جزء من الاسم>] [--shard i/n] [--quiet]
import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { id, world } from './world.mjs'
import { print, run } from './runner.mjs'
const at = process.argv.indexOf('--only'), only = at > 0 ? process.argv[at + 1].split('|') : null, quiet = process.argv.includes('--quiet')
const sh = process.argv.indexOf('--shard'), [part, of] = (sh > 0 ? process.argv[sh + 1] : '1/1').split('/').map(Number)
let bad = 0, n = 0
await world(['super', 'psales', 'admin_a'], async () => {
  const dir = resolve(import.meta.dirname, 'scenarios'), all = []
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.mjs')).sort()) all.push(...(await import(resolve(dir, f))).default(id))
  for (const def of all.filter((d) => !only || only.some((o) => d.name.includes(o))).filter((_, k) => k % of === part - 1)) { const r = await run(def).catch((e) => ({ name: def.name, ok: false, diffs: [{ what: 'تعذّر التشغيل', laravel: String(e.message), node: null }], statuses: [], node: [], wrote: '' })); n++; if (!r.ok) bad++; if (!r.ok || !quiet) print(r) }
})
console.log(`${bad ? 'FAIL' : 'PASS'}  [c12] كتابة — ${n} سيناريو، ${bad} ساقط`)
process.exit(bad ? 1 : 0)

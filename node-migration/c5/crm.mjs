// C5 — العملاءُ المحتملون في لوحة المنصّة (13 مسارًا) على عالَم C12 ومقارنته:  node c5/crm.mjs [--only جزء|جزء] [--shard i/n] [--quiet]
import { id, q, world } from '../c12/world.mjs'
import { print, run } from '../c12/runner.mjs'
import scenarios from './scenarios/crm.mjs'
const opt = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null }, only = opt('--only')?.split('|'), [part, of] = (opt('--shard') ?? '1/1').split('/').map(Number), quiet = process.argv.includes('--quiet')
let bad = 0, n = 0
await world(['super', 'psales', 'admin_a'], async () => {
  id.crm_users = Object.fromEntries((await q('select id, email from users')).map((u) => [u.email.split('@')[0], u.id])); id.crm_doc = (await q('select max(id) as id from signup_request_documents where signup_request_id = $1', [id.sr_issued]))[0].id
  for (const def of scenarios(id).filter((d) => !only || only.some((o) => d.name.includes(o))).filter((_, k) => k % of === part - 1)) {
    n++; const r = await run(def).catch((e) => ({ name: def.name, ok: false, diffs: [{ what: 'تعذّر التشغيل', laravel: String(e.stack).slice(0, 500), node: '' }] }))
    if (def.guestSession && r.diffs) { r.diffs = r.diffs.filter((d) => d.what !== 'الجلسة'); r.ok = !r.diffs.length }
    if (def.expect && r.statuses && String(r.statuses) !== String(def.expect)) { r.ok = false; r.diffs.push({ what: 'المتوقَّع من Laravel', laravel: r.statuses, node: def.expect }) }
    if (!r.ok) bad++; if (!r.ok || !quiet) print(r)
  }
})
console.log(`${bad ? 'FAIL' : 'PASS'}  [c5] العملاء المحتملون — ${n} سيناريو، ${bad} مختلف`); process.exit(bad ? 1 : 0)

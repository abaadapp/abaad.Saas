import { side } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { id, L, N, world, q } from './world.mjs'
const re = new RegExp(process.argv[2])
const all = (i) => scenarios(i).filter((d) => re.test(d.name))
await world(actorsOf(all({ sched: '{}' })), async () => { for (const d of all(id)) { const r = await side(L, d); console.log('  calls', JSON.stringify(r.calls).slice(0, 200), JSON.stringify(r.sessions).slice(0, 500)); console.log('#', d.name, r.replies.map((x) => `${x.status} ${JSON.stringify(x.json ?? x.page).slice(0, 420)}`).join('\n   ')); console.log('   ', Object.entries(r.rows).map(([t, v]) => `${t}:+${v.inserted?.length ?? 0}~${v.updated?.length ?? 0}`).join(' '), JSON.stringify(r.rows.boutique_dues ?? r.rows.boutique_entries ?? '').slice(0, 300)) } })
process.exit(0)

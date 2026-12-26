/** C3 — نظيرُ c3/queue-push.php من Node (للاختبار وحده). C3_UUIDS: معرّفاتٌ يُبنى بها الصفّ ليُقارَن بايتًا ببايت */
import { db } from '../t4/env.js'
import { freeze } from './clock.js'
import * as Q from './laravel_queue.js'
freeze(process.env.C3_NOW!)
const uuids = (process.env.C3_UUIDS ?? '').split(',').filter(Boolean)
// أصنافُ C16 حيث توجد: إدراجُها هو ما تنادي به خدماتُها (runtime › Job::dispatch)
const generated = async (s: any) => { const { generated } = await import('./generated.js'), { withCtx } = await import('./ctx.js'); await withCtx((x) => generated('whatsapp', x, async ({ classOf, R }) => { await R.dispatch(new (classOf('App\\Jobs\\' + s.class))(...s.args), s.queue ? [['onQueue', [s.queue]]] : []); return 0 })) }
for (const s of JSON.parse(process.argv[2])) {
  if (s.kind === 'job') { await generated(s); continue }
  const job = s.kind === 'archive' ? Q.buildBusinessArchive(s.id, s.o) : s.kind === 'purge' ? Q.purgeBusiness(s.id, s.o) : s.kind === 'order-mail' ? Q.newOrderMail(s.to, s.id, s.o) : Q.websiteLeadMail(s.to, s.id, s.inquiry, s.o)
  const id = await Q.push(db, job, { uuid: uuids[0] }); if (id !== null) uuids.shift()
}
await db.end()

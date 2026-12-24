/** C3 — نظيرُ c3/queue-push.php من Node (للاختبار وحده). C3_UUIDS: معرّفاتٌ يُبنى بها الصفّ ليُقارَن بايتًا ببايت */
import { db } from '../t4/env.js'
import { freeze } from './clock.js'
import * as Q from './laravel_queue.js'
freeze(process.env.C3_NOW!)
const uuids = (process.env.C3_UUIDS ?? '').split(',').filter(Boolean)
for (const s of JSON.parse(process.argv[2])) {
  const job = s.kind === 'archive' ? Q.buildBusinessArchive(s.id, s.o) : s.kind === 'purge' ? Q.purgeBusiness(s.id, s.o) : s.kind === 'order-mail' ? Q.newOrderMail(s.to, s.id, s.o) : Q.websiteLeadMail(s.to, s.id, s.inquiry, s.o)
  const id = await Q.push(db, job, { uuid: uuids[0] }); if (id !== null) uuids.shift()
}
await db.end()

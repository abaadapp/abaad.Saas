/** C3 — مواعيدُ يومٍ لما يملكه Node، وأوامرُ كلٍّ منها (13-day.mjs). ما يتكرّر في اليوم يُؤخذ أوّلَ مرّةٍ وعند كلّ موعدٍ يلزم لغيره */
import { DateTime, APP_TZ } from '../server/app/console/clock.js'
import { db } from '../server/app/console/ctx.js'
import { dueAt } from '../server/app/console/schedule.js'
import { plan } from '../server/app/console/serve_schedule.js'
const { owned } = await plan(), left = new Set(owned), times: string[] = [], entries: [string, string[]][] = []
const from = DateTime.fromISO(process.argv[2] + 'T00:00', { zone: APP_TZ })
for (let m = 0; m < 1440; m++) {
  const t = from.plus({ minutes: m }), due = dueAt(t).filter((e) => owned.includes(e) && !e.when)
  if (!due.some((e) => left.has(e))) continue
  const at = t.toFormat('yyyy-MM-dd HH:mm') + ':04'; times.push(at); for (const e of due) { left.delete(e); entries.push([at, e.command.split(' ')]) }
}
console.log(JSON.stringify({ times, entries })); await db.end()

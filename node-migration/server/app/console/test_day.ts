/** C3 — مواعيدُ يومٍ في مجدول Node واحدًا بعد واحد، بالساعة المجمَّدة عند كلٍّ (للاختبار: c3/scenarios/13-day.mjs). المعامل: JSON ["yyyy-MM-dd HH:mm:ss", …] */
import { appendFileSync } from 'node:fs'
import { freeze, now } from './clock.js'
import { db } from './ctx.js'
import { setTransport } from './mail.js'
import { minute, plan } from './serve_schedule.js'
if (process.env.C3_MAIL) setTransport(async (m) => { appendFileSync(process.env.C3_MAIL!, JSON.stringify(m) + '\n') })
const { owned } = await plan()
for (const t of JSON.parse(process.argv[2])) { freeze(t); await minute(now().startOf('minute'), owned) }
await db.end()

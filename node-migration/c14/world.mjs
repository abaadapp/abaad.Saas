// C14 (عن c4/world.mjs) — عالمُ الاختبار: القاعدةُ كما هي تُلتقط (مخطّط c14_base)، ثمّ تُزاد بيانات القسم وتُلتقط ثانيةً أساسًا للسيناريوهات، وتعود كما كانت عند الانتهاء.
import { createHmac } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { q, db, jarOf, fetchPage as fetchRaw, L, N } from '../auto/lib.mjs'
import * as state from '../auto/state.mjs'
import { OUT, POC } from './lib.mjs'
import { id, seed } from './seed.mjs'
export { id, q, db, jarOf, L, N, state }
/** ردُّ JSON عاديّ لطلب XHR يعدّه auto/lib صفحةَ Inertia بلا خصائص فلا يقارن منه شيئًا: هنا يُقارَن كلُّه */
export async function fetchPage(...args) {
  const r = await fetchRaw(...args)
  if (r.page && r.page.component === undefined) { r.json = r.page; r.page = null }
  return r
}

// النسخةُ الأصليّة: وحدةُ auto/state.mjs نفسها على مخطّطٍ آخر
const copy = resolve(OUT, 'original.mjs')
writeFileSync(copy, readFileSync(resolve(POC, 'auto/state.mjs'), 'utf8').replaceAll("'fnd_base'", "'c14_base'").replace("'./lib.mjs'", "'../../auto/lib.mjs'").replace(/process\.argv\[1\] === import\.meta\.filename/, 'false') + '\nexport const adopt = async () => { baseHashes = await tableHashes(BASE) }\n')
const original = await import(copy)

const jars = new Map()
/** جلسةُ دخولٍ حقيقيّة من Laravel؛ و«support:مفتاح» جلسةُ دعمٍ باسم صاحبها ببصمة ‎#470‎ */
export async function actor(key) {
  if (jars.has(key)) return jars.get(key)
  const [kind, who] = key.includes(':') ? key.split(':') : [null, key]
  // الجلسةُ هي التي أنشأها هذا الدخولُ نفسُه: ‏last_activity بالثواني، فدخولان في ثانيةٍ واحدة لا يُميَّزان به ويُقرأ وميضُ جلسةٍ أخرى
  const before = new Set((await q('select id from sessions')).map((r) => r.id)), taken = () => [...jars.values()].map((j) => j.sid)
  const jar = kind ? { ...(await (await import('../t2/lib.mjs')).login(who)) } : await jarOf(who)
  jar.id = id[who]
  const mine = (await q('select id from sessions where user_id = $1 order by last_activity desc, id', [jar.id])).map((r) => r.id).filter((sid) => !taken().includes(sid))
  jar.sid = mine.find((sid) => !before.has(sid)) ?? mine[0]
  if (kind === 'support') {
    const env = readFileSync(resolve(POC, 'laravel-ref/.env'), 'utf8').match(/^APP_KEY=(.*)$/m)[1].trim()
    const [admin] = await q("select id, remember_token from users where email = 'super@poc.test'")
    const fp = createHmac('sha256', env).update(`${admin.id}|${admin.remember_token ?? ''}`).digest('hex')
    await patch(jar.sid, { impersonator_id: Number(admin.id), impersonator_fp: fp })
  }
  jars.set(key, jar)
  return jar
}
export const patch = (sid, data) => q(`update sessions set payload = encode(convert_to((convert_from(decode(payload, 'base64'), 'UTF8')::jsonb || $2::jsonb)::text, 'UTF8'), 'base64') where id = $1`, [sid, JSON.stringify(data)])
export const payload = async (sid) => { const r = (await q('select payload from sessions where id = $1', [sid]))[0]; return r ? JSON.parse(Buffer.from(r.payload, 'base64').toString('utf8')) : null }

/** يشغّل العمل في العالم المزاد ثمّ يعيد القاعدة كما كانت مهما حدث */
export async function world(actors, work) {
  // تشغيلٌ سابقٌ قُطع قبل أن يعيد القاعدة: أصلُها ما زال في c14_base
  if ((await q("select 1 from information_schema.schemata where schema_name = 'c14_base'")).length) { await original.adopt(); await original.restoreBaseline(); console.log('# استُعيدت القاعدة من تشغيلٍ لم يكتمل') }
  await original.createBaseline()
  try {
    await seed(q)
    for (const a of actors) await actor(a) // الدخولُ قبل اللقطة: جلساتُهم منها
    await state.createBaseline()
    return await work()
  } finally {
    await original.restoreBaseline(); await original.dropBaseline(); await state.dropBaseline(); await db.end()
  }
}

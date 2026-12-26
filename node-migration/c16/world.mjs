// C16 (عن c9/world.mjs) — عالمُ الاختبار: القاعدةُ كما هي تُلتقط (مخطّط c16_base)، ثمّ تُزاد بيانات القسم من Laravel (c16/seed.php) وتُلتقط ثانيةً أساسًا للسيناريوهات، وتعود كما كانت عند الانتهاء. البنيةُ عن c4/world.mjs.
import { spawnSync } from 'node:child_process'
import { createHmac } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { q, db, jarOf, fetchPage, L, N } from '../auto/lib.mjs'
import * as state from '../auto/state.mjs'
export const POC = resolve(import.meta.dirname, '..'), OUT = resolve(POC, 'c16/results'); mkdirSync(OUT, { recursive: true })
export { q, db, fetchPage, L, N, state }
export const STUB = `http://127.0.0.1:${process.env.T11_STUB_PORT ?? 8981}`
const REST = `http://127.0.0.1:${process.env.C9_STUB_PORT ?? 8980}`
const copy = resolve(OUT, 'original.mjs')
writeFileSync(copy, readFileSync(resolve(POC, 'auto/state.mjs'), 'utf8').replaceAll("'fnd_base'", "'c16_base'").replace("'./lib.mjs'", "'../../auto/lib.mjs'").replace(/process\.argv\[1\] === import\.meta\.filename/, 'false') + '\nexport const adopt = async () => { baseHashes = await tableHashes(BASE) }\n')
const original = await import(copy)
export const id = {}
const jars = new Map()
/** جلسةُ دخولٍ حقيقيّة من Laravel؛ و«support:مفتاح» جلسةُ دعمٍ باسم صاحبها، و«2:مفتاح» جلسةٌ ثانيةٌ لمستخدمٍ واحد */
export async function actor(key) {
  if (jars.has(key)) return jars.get(key)
  if (key === 'visitor') { // زائرٌ بلا حساب: جلسةٌ أنشأها Laravel
    const r = await fetch(`${L}/login`, { redirect: 'manual' }), c = Object.fromEntries(r.headers.getSetCookie().map((x) => { const [k, ...v] = x.split(';')[0].split('='); return [k, v.join('=')] }))
    const jar = { c, ck: () => Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; '), sid: (await q('select id from sessions where user_id is null order by last_activity desc, id limit 1'))[0].id }
    jars.set(key, jar); return jar
  }
  const [kind, who] = key.includes(':') ? key.split(':') : [null, key]
  const jar = kind ? { ...(await (await import('../t2/lib.mjs')).login(who)) } : await jarOf(who)
  jar.id = (await q('select id from users where email = $1', [`${who}@poc.test`]))[0]?.id
  const mine = (await q('select id from sessions where user_id = $1 order by last_activity desc, id limit 50', [jar.id])).map((r) => r.id)
  jar.sid = kind ? mine.find((sid) => ![...jars.values()].some((j) => j.sid === sid)) : mine[0]
  if (!jar.sid) throw new Error(`لا جلسةَ لـ${key}: مقارنتُها ستكون فارغة`)
  if (kind === 'support') {
    const env = readFileSync(resolve(POC, 'laravel-ref/.env'), 'utf8').match(/^APP_KEY=(.*)$/m)[1].trim()
    const [admin] = await q("select id, remember_token from users where email = 'super@poc.test'")
    await patch(jar.sid, { impersonator_id: Number(admin.id), impersonator_fp: createHmac('sha256', env).update(`${admin.id}|${admin.remember_token ?? ''}`).digest('hex') })
  }
  jars.set(key, jar)
  return jar
}
export const patch = (sid, data) => q(`update sessions set payload = encode(convert_to((convert_from(decode(payload, 'base64'), 'UTF8')::jsonb || $2::jsonb)::text, 'UTF8'), 'base64') where id = $1`, [sid, JSON.stringify(data)])
export const payload = async (sid) => { const r = (await q('select payload from sessions where id = $1', [sid]))[0]; return r ? JSON.parse(Buffer.from(r.payload, 'base64').toString('utf8')) : null }
export const peek = async () => (await fetch(`${STUB}/__peek`)).json()
/** بديلُ ما سوى Meta (Paymob): c9/stub.mjs */
export const other = (rules) => fetch(`${REST}/__set`, { method: 'POST', body: JSON.stringify(rules) })
export const otherCalls = async () => (await fetch(`${REST}/__calls`)).json()
export const stub = (rules) => fetch(`${STUB}/__set`, { method: 'POST', body: JSON.stringify(rules) })
export const calls = async () => (await fetch(`${STUB}/__calls`)).json()

/** يشغّل العمل في العالم المزاد ثمّ يعيد القاعدة كما كانت مهما حدث */
export async function world(actors, work) {
  if ((await q("select 1 from information_schema.schemata where schema_name = 'c16_base'")).length) { await original.adopt(); await original.restoreBaseline(); console.log('# استُعيدت القاعدة من تشغيلٍ لم يكتمل') }
  await original.createBaseline()
  try {
    const p = spawnSync('php', [resolve(POC, 'c16/seed.php')], { encoding: 'utf8', env: { ...process.env, C16_WORLD: '1' } })
    if (p.status !== 0 || !p.stdout.trim().endsWith('}')) throw new Error(`seed: ${p.stdout.slice(0, 1500)}${p.stderr.slice(0, 1500)}`)
    Object.assign(id, JSON.parse(p.stdout.trim().split('\n').at(-1)))
    await stub([])
    for (const a of actors) await actor(a)
    await state.createBaseline()
    return await work()
  } finally {
    await original.restoreBaseline(); await original.dropBaseline(); await state.dropBaseline(); await db.end()
  }
}
/** فوق عالم القسم: طلبا تسجيلٍ وشركةٌ سدّدت ووقّعت (c16/seed_senders.php)، واللقطةُ تُؤخذ بعدها */
export async function seedSenders() {
  const p = spawnSync('php', [resolve(POC, 'c16/seed_senders.php')], { encoding: 'utf8', env: { ...process.env, C16_WORLD: '1' }, maxBuffer: 1 << 26 })
  if (p.status !== 0 || !p.stdout.trim().endsWith('}')) throw new Error(`seed_senders: ${p.stdout.slice(-1500)}${p.stderr.slice(-1500)}`)
  const more = JSON.parse(p.stdout.trim().split('\n').at(-1)); Object.assign(id, { ...more, jobs: { ...id.jobs, ...more.jobs } })
  await state.dropBaseline(); await state.createBaseline()
}

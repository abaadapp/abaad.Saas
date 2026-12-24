// C6 — عالمُ الاختبار: القاعدةُ كما هي تُلتقط (مخطّط c6_base)، ثمّ تُبذر بـc6/seed.php (مسارات Laravel نفسها) ويُضاف الفاعلون، وتُلتقط أساسًا للسيناريوهات، وتعود كما كانت عند الانتهاء.
import { createHmac } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { q, db, jarOf, fetchPage, L, N } from '../auto/lib.mjs'
import * as state from '../auto/state.mjs'
import { OUT, POC } from './lib.mjs'
import { start, stop } from './stub.mjs'
export { q, db, jarOf, fetchPage, L, N, state }

const copy = resolve(OUT, 'original.mjs')
writeFileSync(copy, readFileSync(resolve(POC, 'auto/state.mjs'), 'utf8').replaceAll("'fnd_base'", "'c6_base'").replace("'./lib.mjs'", "'../../auto/lib.mjs'").replace(/process\.argv\[1\] === import\.meta\.filename/, 'false') + '\nexport const adopt = async () => { baseHashes = await tableHashes(BASE) }\n')
const original = await import(copy)

/** فاعلون بصلاحيّةٍ واحدةٍ أو بلا الفعل المطلوب — المتجر 1 ما لم يُذكر */
const PEOPLE = [
  ['c6_view', { permissions: ['orders'], permissions_known: '2027-01' }],
  ['c6_issue', { permissions: ['orders', 'finance', 'customerInvoice.issue', 'customerPayment.create'], permissions_known: '2027-01' }],
  ['c6_none', { permissions: ['customers', 'inventory', 'dashboard'], permissions_known: '2027-01' }],
  ['c6_finance', { permissions: ['finance'], permissions_known: '2027-01' }],
  // الاعتمادُ الثنائيّ: من يطلب ولا يعتمد، ومن يعتمد ولا يطلب، ومن يرى السجلّ
  ['c6_asks', { permissions: ['orders', 'finance', 'customerInvoice.issue', 'customerInvoice.cancel', 'customerCreditNote.create', 'customerInvoice.editIssued'], permissions_known: '2027-01' }],
  ['c6_approves', { permissions: ['orders', 'financialCorrection.approve'], permissions_known: '2027-01' }],
  // كلُّ أبواب التصحيح إلّا اعتمادَه (مختبرُ السياسات)
  ['c6_fixes', { permissions: ['orders', 'finance', 'customerInvoice.issue', 'customerInvoice.cancel', 'customerPayment.create', 'customerCreditNote.create', 'customerInvoice.editDraft', 'customerInvoice.editIssued', 'customerInvoice.editPaid', 'customerInvoice.correctPeriod'], permissions_known: '2027-01' }],
  ['c6_history', { permissions: ['orders', 'customerInvoice.history'], permissions_known: '2027-01' }],
  ['c6_nobiz', { business_id: null }],
]
/** معرّفاتُ البذور: id.invoice.late … وid.user.c6_view */
export const id = { user: {} }
const put = async (table, row) => {
  const keys = Object.keys(row)
  const values = keys.map((k) => (row[k] !== null && typeof row[k] === 'object' ? JSON.stringify(row[k]) : row[k]))
  return Number((await q(`insert into ${table} (${keys.join(',')}) values (${keys.map((_, i) => '$' + (i + 1)).join(',')}) returning id`, values))[0].id)
}
async function seed() {
  const p = spawnSync('php', [resolve(POC, 'c6/seed.php')], { encoding: 'utf8', maxBuffer: 1 << 26 })
  if (p.status !== 0) throw new Error('c6/seed.php: ' + (p.stderr + p.stdout).slice(0, 1500))
  Object.assign(id, JSON.parse(p.stdout.trim().split('\n').at(-1)))
  const [me] = await q("select password from users where email = 'admin_a@poc.test'")
  const born = '2026-02-03 04:05:06'
  for (const [key, extra] of PEOPLE) await put('users', { business_id: 1, name: `موظف ${key}`, email: `${key}@poc.test`, role: 'cashier', status: 'نشط', password: me.password, created_at: born, updated_at: born, ...extra })
  // المعرّفُ الذي سيأخذه أوّلُ طلبٍ وأوّلُ تصحيحٍ يُنشأ داخل سيناريو
  id.nextOrder = Number((await q("select nextval('orders_id_seq') as n"))[0].n) + 1
  id.nextFix = Math.max(...Object.values(id.fix)) + 1
  for (const r of await q("select id, email from users where email like '%@poc.test'")) id.user[r.email.replace('@poc.test', '')] = Number(r.id)
}

const jars = new Map()
/** جلسةُ دخولٍ حقيقيّة من Laravel؛ و«support:مفتاح» جلسةُ دعمٍ باسم صاحبها ببصمة ‎#470‎؛ و«node:مفتاح» جلسةٌ ثانيةٌ لمن يستهلك وميضُه الطلبَ التالي */
export async function actor(key) {
  if (jars.has(key)) return jars.get(key)
  const [kind, who] = key.includes(':') ? key.split(':') : [null, key]
  const jar = kind ? { ...(await (await import('../t2/lib.mjs')).login(who)) } : await jarOf(who)
  jar.id = id.user[who]
  const mine = (await q('select id from sessions where user_id = $1 order by last_activity desc, id limit 50', [jar.id])).map((r) => r.id)
  jar.sid = kind ? mine.find((sid) => ![...jars.values()].some((j) => j.sid === sid)) : mine[0]
  if (kind === 'support') {
    const env = readFileSync(resolve(POC, 'laravel-ref/.env'), 'utf8').match(/^APP_KEY=(.*)$/m)[1].trim()
    const [admin] = await q("select id, remember_token from users where email = 'super@poc.test'")
    await patch(jar.sid, { impersonator_id: Number(admin.id), impersonator_fp: createHmac('sha256', env).update(`${admin.id}|${admin.remember_token ?? ''}`).digest('hex') })
  }
  jars.set(key, jar)
  return jar
}
export const patch = (sid, data) => q(`update sessions set payload = encode(convert_to((convert_from(decode(payload, 'base64'), 'UTF8')::jsonb || $2::jsonb)::text, 'UTF8'), 'base64') where id = $1`, [sid, JSON.stringify(data)])
export const payload = async (sid) => {
  const r = (await q('select payload from sessions where id = $1', [sid]))[0]
  return r ? JSON.parse(Buffer.from(r.payload, 'base64').toString('utf8')) : null
}

/** يشغّل العمل في العالم المبذور ثمّ يعيد القاعدة كما كانت مهما حدث */
export async function world(actors, work) {
  if ((await q("select 1 from information_schema.schemata where schema_name = 'c6_base'")).length) {
    await original.adopt()
    await original.restoreBaseline()
    await original.dropBaseline()
    console.log('# استُعيدت القاعدة من تشغيلٍ لم يكتمل')
  }
  await start()
  await original.createBaseline()
  try {
    await seed()
    for (const a of actors) await actor(a)
    await state.createBaseline()
    return await work()
  } finally {
    await original.restoreBaseline()
    await original.dropBaseline()
    await state.dropBaseline()
    await db.end()
    await stop()
  }
}

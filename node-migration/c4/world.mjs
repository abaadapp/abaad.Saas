// C4 — عالمُ الاختبار: القاعدةُ كما هي تُلتقط (مخطّط c4_base)، ثمّ تُزاد بيانات القسم وتُلتقط ثانيةً أساسًا للسيناريوهات، وتعود كما كانت عند الانتهاء.
import { createHmac } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { q, db, jarOf, fetchPage, L, N } from '../auto/lib.mjs'
import * as state from '../auto/state.mjs'
import { OUT, POC } from './lib.mjs'
export { q, db, jarOf, fetchPage, L, N, state }

// النسخةُ الأصليّة: وحدةُ auto/state.mjs نفسها على مخطّطٍ آخر
const copy = resolve(OUT, 'original.mjs')
writeFileSync(copy, readFileSync(resolve(POC, 'auto/state.mjs'), 'utf8').replaceAll("'fnd_base'", "'c4_base'").replace("'./lib.mjs'", "'../../auto/lib.mjs'").replace(/process\.argv\[1\] === import\.meta\.filename/, 'false') + '\nexport const adopt = async () => { baseHashes = await tableHashes(BASE) }\n')
const original = await import(copy)

/** الفاعلون المزادون: [المفتاح، الدور، أعمدة] في المتجر 1 ما لم يُذكر */
const PEOPLE = [
  ['c4_hr', 'cashier', { permissions: ['employees', 'dashboard', 'pos'], job_title: 'كاشير' }],
  ['c4_hrpay', 'cashier', { permissions: ['employees', 'payroll.view', 'pos', 'settings', 'dashboard'], permissions_known: '2027-01', job_title: 'كاشير' }],
  ['c4_hrold', 'sales', { permissions: ['employees', 'settings', 'finance', 'inventory'], permissions_known: null }],
  ['c4_settings', 'delivery', { permissions: ['settings'], permissions_known: '2027-01' }],
  ['c4_books', 'accountant', { permissions: ['settings', 'finance', 'books.close'], permissions_known: '2027-01' }],
  ['c4_mgr', 'manager', { whatsapp_inbox: 'reply', job_title: 'مدير فرع', permissions_known: '2027-01' }],
  ['c4_mgrview', 'manager', { whatsapp_inbox: 'view', permissions_known: '2026-12' }],
  ['c4_inbox', 'cashier', { whatsapp_inbox: 'view', permissions_known: '2027-01' }],
  ['c4_admin2', 'admin', { permissions: ['employees', 'settings', 'orders', 'dashboard'], permissions_known: '2027-01', job_title: 'مدير نشاط' }],
  ['c4_owner2', 'admin', { job_title: 'مدير نشاط', permissions_known: '2027-01' }],
  ['c4_sales', 'sales', { job_title: 'موظف مبيعات', permissions_known: '2027-01', branch: 'فرع الثاني — متجر أ (تجريبي)', dashboard_money: false, monthly_target: '100' }],
  ['c4_off', 'cashier', { job_title: 'كاشير', status: 'معطل', permissions_known: '2027-01' }],
  ['c4_nobiz', 'cashier', { business_id: null }],
  ['c4_portal', 'cashier', { business_id: 5, permissions: ['settings', 'pos'], permissions_known: '2027-01', job_title: 'كاشير' }],
  ['c4_boutique', 'cashier', { permissions: ['settings', 'products', 'boutique.dues'], permissions_known: '2027-01' }],
]
export const id = {}
const put = async (table, row) => {
  const keys = Object.keys(row)
  return Number((await q(`insert into ${table} (${keys.join(',')}) values (${keys.map((_, i) => `$${i + 1}`).join(',')}) returning id`, keys.map((k) => (row[k] !== null && typeof row[k] === 'object' && !(row[k] instanceof Date) ? JSON.stringify(row[k]) : row[k]))))[0].id)
}
async function seed() {
  const [me] = await q("select * from users where email = 'admin_a@poc.test'")
  const created = '2026-02-03 04:05:06'
  for (const [key, role, extra] of PEOPLE) id[key] = await put('users', { business_id: 1, name: `موظف ${key}`, email: `${key}@poc.test`, role, status: 'نشط', password: me.password, created_at: created, updated_at: created, ...extra })
  id.shopstaff = await put('users', { business_id: 2, name: 'موظف جار', email: 'c4_neighbour@poc.test', role: 'cashier', status: 'نشط', password: me.password, permissions_known: '2027-01' })
  for (const r of await q("select id, email from users where email like '%@poc.test'")) id[r.email.replace('@poc.test', '')] ??= Number(r.id)
  // حسابٌ على نطاق أبعاد: اسمُ الدخول
  id.taken = await put('users', { business_id: 2, name: 'محذوف', email: 'taken@abaadapp.om', role: 'cashier', status: 'نشط', password: 'x', deleted_at: created })
  for (const [name, role, biz] of [['كاشير', 'cashier', 1], ['مدير فرع', 'manager', 1], ['موظف مبيعات', 'sales', 1], ['محاسب', 'accountant', 1], ['أمين مخزن', 'inventory', 1], ['وظيفة فارغة', 'delivery', 1], ['وظيفة الجار', 'cashier', 2]]) id[`t_${name}`] = await put('job_titles', { business_id: biz, name, role, description: name === 'محاسب' ? 'وصف' : null, created_at: created, updated_at: created })
  const branches = (await q('select id from branches where business_id = 1 order by id')).map((r) => Number(r.id))
  ;[id.b1, id.b2] = branches
  id.b3 = await put('branches', { business_id: 1, name: 'فرع للحذف', phone: '99', created_at: created, updated_at: created })
  id.bdead = await put('branches', { business_id: 1, name: 'فرع محذوف', deleted_at: '2026-12-01 01:02:03', created_at: created, updated_at: created })
  id.bclash = await put('branches', { business_id: 1, name: 'فرع للحذف', deleted_at: '2026-12-01 01:02:03' })
  id.bother = Number((await q('select id from branches where business_id = 2 order by id limit 1'))[0].id)
  for (const [u, b] of [['c4_sales', id.b3], ['c4_hr', id.b1], ['c4_hr', id.b3], ['c4_mgr', id.b1]]) await q('insert into branch_user (user_id, branch_id) values ($1, $2)', [id[u], b])
  id.till = await put('pos_devices', { business_id: 1, branch_id: id.b3, name: 'صندوق', status: 'نشط', token_hash: 'x'.repeat(64), created_at: created, updated_at: created })
  const product = (await q('select id from products where business_id = 1 order by id limit 1'))[0]
  if (product) await q('insert into branch_stocks (business_id, branch_id, product_id, quantity) values (1, $1, $2, 3) on conflict do nothing', [id.b2, product.id]).catch(() => {})
  await q("insert into pos_till_tickets (business_id, user_id, cashier_id, nonce, issued_at, expires_at) values (1, $1, $1, 'c4-1', now(), now() + interval '1 day'), (1, $2, $1, 'c4-2', now(), now() + interval '1 day'), (1, $2, $2, 'c4-3', now(), now() + interval '1 day'), (1, $3, $3, 'c4-4', now(), now() + interval '1 day')", [id.c4_sales, id.c4_off, id.admin_a])
  // جلستان لموظّفٍ لا يدخل في الاختبار: يُسأل أبقيتا بعد تعطيله
  await q("insert into sessions (id, user_id, payload, last_activity) values ('c4a', $1, 'e30=', $2), ('c4b', $1, 'e30=', $2)", [id.c4_sales, Math.floor(Date.now() / 1000)]) // حديثتان: كنسُ Laravel العشوائيّ يمحو المنتهية
  // طلباتٌ باسم الموظّف في أشهرٍ مختلفة، ومعلَّقٌ وملغى لا يُحسبان
  for (const [n, at, total, held, status] of [[1, "now()", '12.345', false, 'مكتمل'], [2, "now() - interval '40 days'", '5.5', false, 'مكتمل'], [3, 'now()', '99', true, 'مكتمل'], [4, 'now()', '77', false, 'ملغي'], [5, "now() - interval '2 years'", '1.005', false, 'مكتمل']])
    await q(`insert into orders (business_id, user_id, number, total, subtotal, status, is_held, ordered_at, created_at, updated_at) values (1, $1, $2, $3, $3, $4, $5, (${at}) at time zone 'Asia/Muscat', now(), now())`, [id.c4_sales, `C4-${n}`, total, (await cancelled()) && status === 'ملغي' ? await cancelled() : status, held])
  // سجلُّ نشاطٍ بأعمارٍ مختلفة وأنواعٍ تُخفى عن بعضهم
  const ages = ['1 minute', '2 minutes', '11 minutes', '1 hour', '2 hours', '1 day', '6 days', '8 days', '20 days', '32 days', '70 days', '400 days', '800 days', '4000 days']
  for (const [i, age] of ages.entries()) await q(`insert into activity_logs (business_id, user_id, user_name, action, description, icon, color, ip, created_at, updated_at) values (1, $1, 'موظف c4_sales', $2, $3, 'pencil', 'info', '10.0.0.1', date_trunc('second', now() at time zone 'Asia/Muscat') - $4::interval, now())`, [id.c4_sales, i % 2 ? 'updated' : 'created', `حركة ${i} 100% خصم_خاص`, age])
  for (const [u, subject, text, imp] of [['c4_sales', 'boutique_settlement', 'سدّد ورقة البوتيك بمبلغ 12.500 ر.ع', null], ['c4_sales', 'boutique', 'شرط مرتجع البوتيك «أ»: على المتجر', null], ['c4_sales', 'till_review', 'مراجعة صندوق', null], ['admin_a', 'till_review', 'مراجعة صندوق للمالك', null], ['admin_a', null, 'حركة مالك', null], ['c4_sales', null, 'حركة دعم', 1]])
    await q("insert into activity_logs (business_id, user_id, user_name, action, subject_type, description, impersonator_id, impersonator_name, created_at) values (1, $1, $2, 'status', $3, $4, $5, $6, date_trunc('second', now() at time zone 'Asia/Muscat') - interval '5 hours')", [id[u], u, subject, text, imp, imp && 'مدير'])
}
let cancelledStatus = null
const cancelled = async () => (cancelledStatus ??= JSON.parse(readFileSync(resolve(POC, 't4/data/constants.json'), 'utf8')).ORDER_CANCELLED)

const jars = new Map()
/** جلسةُ دخولٍ حقيقيّة من Laravel؛ و«support:مفتاح» جلسةُ دعمٍ باسم صاحبها ببصمة ‎#470‎ */
export async function actor(key) {
  if (jars.has(key)) return jars.get(key)
  const [kind, who] = key.includes(':') ? key.split(':') : [null, key]
  const jar = kind ? { ...(await (await import('../t2/lib.mjs')).login(who)) } : await jarOf(who)
  jar.id = id[who]
  if (kind === 'support') {
    const env = readFileSync(resolve(POC, 'laravel-ref/.env'), 'utf8').match(/^APP_KEY=(.*)$/m)[1].trim()
    const [admin] = await q("select id, remember_token from users where email = 'super@poc.test'")
    const fp = createHmac('sha256', env).update(`${admin.id}|${admin.remember_token ?? ''}`).digest('hex')
    jar.sid = (await q('select id from sessions where user_id = $1 order by last_activity desc, id limit 50', [jar.id])).map((r) => r.id).find((sid) => ![...jars.values()].some((j) => j.sid === sid))
    await patch(jar.sid, { impersonator_id: Number(admin.id), impersonator_fp: fp })
  } else jar.sid = (await q('select id from sessions where user_id = $1 order by last_activity desc limit 1', [jar.id]))[0]?.id
  jars.set(key, jar)
  return jar
}
export const patch = (sid, data) => q(`update sessions set payload = encode(convert_to((convert_from(decode(payload, 'base64'), 'UTF8')::jsonb || $2::jsonb)::text, 'UTF8'), 'base64') where id = $1`, [sid, JSON.stringify(data)])
export const payload = async (sid) => { const r = (await q('select payload from sessions where id = $1', [sid]))[0]; return r ? JSON.parse(Buffer.from(r.payload, 'base64').toString('utf8')) : null }

/** يشغّل العمل في العالم المزاد ثمّ يعيد القاعدة كما كانت مهما حدث */
export async function world(actors, work) {
  // تشغيلٌ سابقٌ قُطع قبل أن يعيد القاعدة: أصلُها ما زال في c4_base
  if ((await q("select 1 from information_schema.schemata where schema_name = 'c4_base'")).length) { await original.adopt(); await original.restoreBaseline(); console.log('# استُعيدت القاعدة من تشغيلٍ لم يكتمل') }
  await original.createBaseline()
  try {
    await seed()
    for (const a of actors) await actor(a) // الدخولُ قبل اللقطة: جلساتُهم منها
    // كلُّ دخولٍ يكتب سطرَ نشاط، فتتوزّع السطورُ على عشرات الثواني وينتقل واحدٌ منها من دقيقةٍ إلى أخرى في كلّ زوج: تُوحَّد ثانيتُها بثانية السطور المزروعة
    await q("update activity_logs set created_at = z.t from (select created_at + interval '1 minute' as t from activity_logs where description like 'حركة 0 %' order by id desc limit 1) z where activity_logs.created_at > z.t")
    await state.createBaseline()
    return await work()
  } finally {
    await original.restoreBaseline(); await original.dropBaseline(); await state.dropBaseline(); await db.end()
  }
}

// C4 — إثباتُ ج٤-١…ج٤-٧ على Laravel الحيّ (وعلى Node التي تطابقه)، في القاعدة المعزولة وحدها. يخرج بـ0 حين يقع ما لم يُصلَح كما وُصف، ولا يقع ما أُصلح في main في أيّ الجانبين؛
// وبعد أن يُصلَح شيءٌ في Laravel يصير سطرُه «لم تقع» فيفشل الفحص: يُحدَّث النقلُ ويُوسَم سطرُه برقم الطلب.   node c4/findings.mjs [رقم]
import { fetchPage, id, L, N, actor, q, state, world } from './world.mjs'
import { xsrf } from './runner.mjs'
import { POC } from './lib.mjs'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const only = process.argv[2], PASSWORD = readFileSync(resolve(POC, 'secrets/test-user-password.txt'), 'utf8').trim()
const one = async (sql) => Object.values((await q(sql))[0] ?? { v: null })[0]
const TRIES = 25 // السباقُ لا يقع في كلّ مرّة: يُعاد حتى يقع، ويُذكر كم محاولةً لزمت
const FINDINGS = [
  ['ج٤-١', 'الفروعُ تُكتب والحفظُ مرفوض', async (send) => {
    const u = id.c4_sales, count = `select string_agg(branch_id::text, ',' order by branch_id) from branch_user where user_id = ${u}`, was = await one(count)
    const [row] = await q(`select name, email, role, job_title from users where id = ${u}`)
    // c4_hr لا يمنح مستوى واتساب، فيُرفض الحفظُ بعد أن كُتبت الفروع
    const r = await send('c4_mgrview', 'PUT', `/admin/employees/${u}`, { ...row, branches: [id.b1, id.b2], whatsapp_inbox: 'reply' })
    const errors = await one(`select count(*)::int from activity_logs where subject_id = ${u} and user_id = ${id.c4_mgrview}`), now = await one(count)
    return { happened: was !== now && errors === 0, detail: `الردّ ${r.status}، سطورُ السجلّ ${errors}، الفروع ${was} ← ${now}` }
  }],
  ['ج٤-٢', 'حدُّ الباقة يُتجاوز بطلبين متزامنين', async (send) => {
    const count = 'select count(*)::int from branches where business_id = 1 and deleted_at is null', was = await one(count)
    await q(`update plans set max_branches = ${was + 1} where id = (select plan_id from businesses where id = 1)`)
    const r = await Promise.all([1, 2, 3, 4].map((n) => send(n % 2 ? 'admin_a' : 'c4_owner2', 'POST', '/admin/branches', { name: `فرعُ سباقٍ ${n}` })))
    const now = await one(count)
    return { happened: now > was + 1, detail: `السقف ${was + 1}، وصار ${now} (${r.map((x) => x.status)})`, race: true }
  }],
  ['ج٤-٣', '‎status: null‎ يعطّل الموظّف ويُنهي جلساته', async (send) => {
    const u = id.c4_sales, [row] = await q(`select name, email, role, job_title, status from users where id = ${u}`), before = await one(`select count(*)::int from sessions where user_id = ${u}`)
    await send('admin_a', 'PUT', `/admin/employees/${u}`, { ...row, status: null })
    const now = await one(`select status from users where id = ${u}`), left = await one(`select count(*)::int from sessions where user_id = ${u}`)
    return { happened: row.status === 'نشط' && now === 'معطل' && before > 0 && left === 0, detail: `${row.status} ← ${now}، الجلسات ${before} ← ${left}` }
  }],
  ['ج٤-٤', 'رسالةٌ عربيّة في الواجهة الإنجليزيّة', async (send) => {
    await q("update users set locale = 'en'")
    await send('admin_a', 'POST', '/admin/settings', { inv_prefix: 'a%' })
    const page = await send('admin_a', 'GET', '/admin/branches'), said = JSON.stringify(page.page?.props?.errors ?? {})
    return { happened: /[\u0621-\u064a]/.test(said), detail: said.slice(0, 160) }
  }],
  ['ج٤-٥', 'صاحبا نشاطٍ يعطّل كلٌّ الآخر: متجرٌ بلا صاحبٍ نشط', async (send) => {
    await q(`update users set status = 'معطل' where business_id = 1 and role = 'admin' and id not in (${id.admin_a}, ${id.c4_owner2})`)
    const r = await Promise.all([send('admin_a', 'POST', `/admin/employees/${id.c4_owner2}/toggle`), send('c4_owner2', 'POST', `/admin/employees/${id.admin_a}/toggle`)])
    const active = await one("select count(*)::int from users where business_id = 1 and role = 'admin' and permissions is null and status = 'نشط' and deleted_at is null")
    return { happened: active === 0, detail: `أصحابٌ نشطون: ${active} (${r.map((x) => x.status)})`, race: true }
  }, 'PR #485'],
  ['ج٤-٦', 'الموقوفُ بجلسةٍ حيّة يبدّل بريدَ دخوله وكلمةَ مروره', async (send) => {
    const u = id.c4_owner2, was = await one(`select password from users where id = ${u}`)
    await q(`update users set status = 'موقوف' where id = ${u}`)
    const r = await send('c4_owner2', 'PUT', '/profile', { name: 'س', email: 'moved@poc.test', phone: '1', current_password: PASSWORD, password: 'Synthetic-9x!', password_confirmation: 'Synthetic-9x!' })
    const [now] = await q(`select email, password <> '${was}' as changed, status from users where id = ${u}`)
    return { happened: now.status === 'موقوف' && now.email === 'moved@poc.test' && now.changed, detail: `الردّ ${r.status}، الحال «${now.status}»، البريد ${now.email}، الكلمة ${now.changed ? 'تبدّلت' : 'كما هي'}` }
  }, 'PR #475'],
  ['ج٤-٧', 'مفتاحُ الإعداد يتكرّر بحفظين متزامنين', async (send) => {
    await q("delete from settings where business_id = 1 and key in ('pay_cash', 'pay_card', 'grace_days', 'inv_prefix')")
    await Promise.all([1, 2, 3, 4].map((n) => send(n % 2 ? 'admin_a' : 'c4_owner2', 'POST', '/admin/settings', { pay_cash: n % 2 === 0, pay_card: true, inv_prefix: `P${n}` })))
    const twice = await q("select key, count(*)::int as n, count(distinct value)::int as v from settings where business_id = 1 group by key having count(*) > 1 order by key")
    return { happened: twice.length > 0, detail: twice.map((r) => `${r.key}×${r.n}${r.v > 1 ? ' بقيمٍ مختلفة' : ''}`).join('، ') || 'لا مكرَّر', race: true }
  }],
  ['ج٤-٧ب', 'المكرَّرُ يُقرأ جوابين في صفحةٍ واحدة', async (send) => {
    await q("delete from settings where business_id = 1 and key in ('vat_enabled', 'vat_number')")
    await q("insert into settings (business_id, key, value) values (1, 'vat_enabled', '1')"); await q("insert into settings (business_id, key, value) values (1, 'vat_enabled', '0')")
    const { shop, steps } = (await send('admin_a', 'GET', '/admin/setup')).page.props, step = steps.find((s) => s.key === 'vat')
    return { happened: shop.vat_enabled === true && step.done === true, detail: `vat_enabled = ${shop.vat_enabled}، وخطوةُ الضريبة «أُجيبت» = ${step.done}` }
  }],
]
let failed = 0
await world(['admin_a', 'c4_owner2', 'c4_mgrview', 'c4_sales'], async () => {
  for (const [no, what, prove, fixed] of FINDINGS.filter(([n]) => !only || n.startsWith(only))) for (const [name, base] of [['Laravel', L], ['Node', N]]) {
    const send = async (who, method, path, body) => { const jar = await actor(who); return fetchPage(base, jar, path, { method, xhr: true, body: body && JSON.stringify(body), headers: { Referer: L + '/admin/dashboard', 'X-XSRF-TOKEN': xsrf(jar), ...(method === 'GET' ? {} : { 'Content-Type': 'application/json' }) } }) }
    let r, n = 0
    do { await state.restoreBaseline(); r = await prove(send); n++ } while (!r.happened && r.race && n < TRIES)
    // ما أُصلح في main لا يقع في أيّ الجانبين، وما لم يُصلَح يقع كما وُصف
    if (r.happened === Boolean(fixed)) failed++
    console.log(`${r.happened ? 'وقعت  ' : fixed ? 'أُصلحت' : 'لم تقع'} ${no} [${name}] ${what} — ${r.detail}${r.race ? ` (المحاولة ${n})` : ''}`)
  }
  await state.restoreBaseline()
})
console.log(`${failed ? 'FAIL' : 'PASS'}  [c4] ملاحظاتُ Laravel — ${failed} على غير ما وُصف`)
process.exit(failed ? 1 : 0)

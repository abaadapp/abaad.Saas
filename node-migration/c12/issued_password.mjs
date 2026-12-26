// C12 — كلمةُ الموظّف المولَّدة: معمّاةٌ في صفّ الجلسة، تُعرض مرّةً، وتُفتح في أيّ النظامين كتبها أيُّهما.
//   node c12/issued_password.mjs
import { actor, fetchPage, id, L, N, patch, payload, q, state, world } from './world.mjs'
import { open, seal } from './issued.mjs'
const SIDE = { Laravel: L, Node: N }; let n = 0, failed = 0
const check = (what, ok, got) => { n++; if (!ok) { failed++; console.log(`FAIL ${what} — ${JSON.stringify(got)?.slice(0, 300)}`) } }
const go = async (side, jar, method, path, body) => fetchPage(SIDE[side], jar, path, { method, xhr: true, body: body && JSON.stringify(body), headers: { Referer: L + '/admin/employees', 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN'] ?? ''), ...(body ? { 'Content-Type': 'application/json' } : {}) } })
const raw = async (sid) => Buffer.from((await q('select payload from sessions where id = $1', [sid]))[0].payload, 'base64').toString()
await world(['admin_a', 'super'], async () => {
  const staff = (await q("select id from users where business_id = 1 and role = 'cashier' and deleted_at is null order by id limit 1"))[0].id
  const doors = { 'إعادةُ تعيين': ['POST', `/admin/employees/${staff}/reset-password`, {}], 'موظّفٌ جديد': ['POST', '/admin/employees', { name: 'موظّف كلمة', login_username: 'c12kalima', job_title: 'كاشير كلمة' }] }
  for (const [door, [method, path, body]] of Object.entries(doors)) for (const wrote of ['Laravel', 'Node']) for (const reads of ['Laravel', 'Node']) {
    await state.restoreBaseline(); await q("insert into job_titles (business_id, name, role) select 1, 'كاشير كلمة', 'cashier'"); const jar = await actor('admin_a'), t = `${door}: كتبها ${wrote} وعرضها ${reads}`
    const r = await go(wrote, jar, method, path, body), kept = (await payload(jar.sid))?.issued_password, word = open(kept ?? '')
    check(`${t} — تُومَض معمّاة`, /^[a-zA-Z2-9]{10}$/.test(word ?? ''), { status: r.status, kept, errors: (await payload(jar.sid))?.errors ?? (await payload(jar.sid))?.toast }); if (!word) continue
    check(`${t} — لا تُقرأ في صفّ الجلسة`, !(await raw(jar.sid)).includes(word))
    const who = door === 'إعادةُ تعيين' ? staff : (await q("select max(id) as id from users where name = 'موظّف كلمة'"))[0].id, card = `/admin/employees/${who}`
    const first = await go(reads, jar, 'GET', card); check(`${t} — تُعرض`, first.page?.props.flash.password === word, first.page?.props.flash ?? first.status)
    const second = await go(reads, jar, 'GET', card); check(`${t} — مرّةً واحدة`, second.page && second.page.props.flash.password === null, second.page?.props.flash ?? second.status)
    check(`${t} — لا أثرَ بعدها`, !(await raw(jar.sid)).includes(word) && !('issued_password' in (await payload(jar.sid))))
  }
  // كلُّ قالبِ صفحةٍ في Node يقرأ الوميض بنفسه: يُعرض ما يُفتح وحدَه، كما في Laravel
  const other = Buffer.from(JSON.stringify({ iv: 'AAAAAAAAAAAAAAAAAAAAAA==', value: 'AAAA', mac: 'x', tag: '' })).toString('base64')
  const pages = [['admin_a', '/admin/employees'], ['admin_a', '/admin/settings'], ['admin_a', '/admin/customers'], ['admin_a', '/admin/dashboard'], ['admin_a', '/admin/orders'], ['admin_a', '/admin/customer-invoices'], ['admin_a', '/admin/expenses'], ['admin_a', '/admin/products'], ['admin_a', '/profile'], ['admin_a', '/admin/purchases/invoices'], ['admin_a', '/admin/integrations/whatsapp'], ['admin_a', '/admin/reports'], ['admin_a', '/pos/customers'], ['super', '/super-admin/businesses'], ['super', '/super-admin/dashboard'], ['super', '/super-admin/settings'], ['super', '/super-admin/subscriptions/invoices']]
  for (const [who, path] of pages) for (const [name, value, want] of [['معمّاة', seal('Synthetic2'), 'Synthetic2'], ['مقروءة', 'Synthetic2', null], ['بمفتاحٍ آخر', other, null], ['ليست نصًّا', 7, null]]) {
    const got = {}
    for (const side of ['Laravel', 'Node']) { await state.restoreBaseline(); const jar = await actor(who); await patch(jar.sid, { issued_password: value, _flash: { old: [], new: ['issued_password'] } }); const r = await go(side, jar, 'GET', path); got[side] = r.page ? r.page.props.flash?.password : `بلا صفحة ${r.status} ${r.notPorted ? 'notPorted' : (r.location ?? '')}` }
    check(`${path} — ${name}`, got.Laravel === want && got.Node === want, got)
  }
})
console.log(`${failed ? 'FAIL' : 'PASS'}  [c12] كلمةُ الموظّف المولَّدة — ${n} فحصًا، ${failed} ساقط`)
process.exit(failed ? 1 : 0)

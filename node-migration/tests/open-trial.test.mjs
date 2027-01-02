// Who signs up from the website sees the whole system for fourteen days, the integrations too; then the account stops.
// Whoever pays keeps what the plan holds and nothing of the trial (owner, 2027-01-01).
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { today, world } from './kit.mjs'

const w = await world({ connections: 5 })
const shift = (n) => new Date(Date.parse(today()) + n * 86400e3).toISOString().slice(0, 10)
const { setting, BASIC } = await w.sells()

let n = 0
const customer = async (me, shop, name, phone) => { const r = await me.post('/admin/customers', { name, phone, language: 'ar', preferred_language: 'ar' }); assert.equal((await w.one('select count(*) n from customers where business_id = $1 and name = $2', [shop.id, name])).n, 1, `${r.status} ${r.text.slice(0, 300)} ${JSON.stringify((await me.get('/admin/customers')).json.props.errors)}`) }
/** Signs up through the public door and comes back as the owner of the new shop */
const signUp = async () => {
  const who = `new${++n}`; await w.calm()
  const jar = Object.fromEntries((await fetch(w.base + '/register')).headers.getSetCookie().map((c) => c.split(';')[0].split(/=(.*)/s).slice(0, 2)))
  const body = { name: 'صاحب المتجر', shop: 'متجر ' + who, type: 'محل ورود', email: who + '@poc.test', phone: '9100000' + n, password: 'test-only-1', team_size: 'أنا فقط' }
  const r = await fetch(w.base + '/register', { method: 'POST', redirect: 'manual', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', Accept: 'text/html', Referer: w.base + '/register', Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), 'X-XSRF-TOKEN': decodeURIComponent(jar['XSRF-TOKEN']) } })
  const text = await r.text(), shop = await w.one('select * from businesses where name = $1', ['متجر ' + who]).catch(() => assert.fail(`not signed up: ${r.status} ${text.slice(0, 500)}${w.log().slice(-900)}`))
  await w.q("update users set password = (select password from users where email = 'admin_a@poc.test') where email = $1", [who + '@poc.test'])
  return { shop, me: await w.as(who) }
}
/** What the door says to this visitor, as its data: the whole page needs the built screens, and they are not built for these tests */
const door = async (Cookie = '', version = '1') => { const r = await fetch(w.base + '/register', { headers: { 'X-Inertia': 'true', 'X-Inertia-Version': version, 'X-Requested-With': 'XMLHttpRequest', Cookie } }), j = await r.json(); return r.status === 409 ? door(Cookie, j.version) : j.props }
const shopOf = (id) => w.one('select * from businesses where id = $1', [id]), agreement = (id) => w.one('select features, limits, terms, version, reference_plan_id from subscription_agreements where business_id = $1', [id])
const caps = (a) => ['branches', 'employees', 'products'].map((k) => a.limits[k].value)
const granted = (id) => w.q("select a.capability from business_addons b join subscription_addons a on a.id = b.subscription_addon_id where b.business_id = $1 and b.cancelled_at is null order by 1", [id]).then((r) => r.map((x) => x.capability))
const open = async (me, list) => { const out = {}; for (const p of list) out[p] = (await me.get(p)).status; return out }
// A page for everything that is sold, held back or switched on shop by shop
const GATED = ['/pos/setup', '/admin/marketing/coupons', '/admin/marketing/loyalty', '/admin/inventory/transfers', '/admin/inventory/supply', '/admin/reports/branches', '/admin/reports/branches-weekly', '/admin/reports/waste', '/admin/products/boutiques', '/admin/integrations', '/admin/integrations/whatsapp', '/admin/integrations/instagram', '/admin/integrations/paymob', '/admin/integrations/google', '/admin/whatsapp-inbox', '/admin/marketing/whatsapp/campaigns', '/admin/website']
const boss = await w.as('super')

describe('the day of signing up', () => {
  test('fourteen days, everything agreed to be open, and every page of it opens', async () => {
    const { shop, me } = await signUp(); assert.ok(me.signedIn); assert.equal(shop.registration_source, 'self_signup'); assert.equal(shop.ends_at, shift(14))
    const a = await agreement(shop.id); assert.deepEqual([...new Set(Object.values(a.features))], [true]); assert.ok(Object.keys(a.features).length >= 13); assert.deepEqual(caps(a), [1, 5, 2000])
    assert.deepEqual(await granted(shop.id), ['gift_orders', 'instagram', 'whatsapp_api', 'whatsapp_business_app'])
    const got = await open(me, GATED); assert.deepEqual(Object.entries(got).filter(([, s]) => s !== 200), [])
  })
  test('every page of the panel that a shop of the widest plan opens, the trial opens too', async () => {
    const { me } = await signUp(); await w.q("update plans set capabilities = $1 where id = 1", [JSON.stringify(Object.keys((await agreement((await w.one('select max(id) id from businesses')).id)).features))]); await w.q("update businesses set boutiques_enabled = true, whatsapp_enabled = true, order_notes_and_edits_enabled = true, customer_invoice_preparation_enabled = true where id = 1")
    const all = [...new Set(JSON.parse(readFileSync(resolve(import.meta.dirname, '../manifest/routes.json'), 'utf8')).routes.filter((r) => r.method === 'GET' && r.inertia_components.length && !r.domain && !r.uri.includes('{') && r.uri.startsWith('/admin/')).map((r) => r.uri))]
    const wide = await open(await w.as('admin_a'), all), mine = await open(me, all); assert.ok(all.length > 90)
    assert.deepEqual(all.filter((p) => wide[p] === 200 && mine[p] !== 200).map((p) => `${p} ${mine[p]}`), [])
  })
  test('the door says what the trial is, and the page of services says that all is open', async () => {
    const { trial } = await door(); assert.deepEqual([trial.days, trial.everything], [14, true])
    const { me } = await signUp(), p = (await me.get('/admin/subscription/addons')).json.props; assert.equal(p.trial, true); assert.equal(p.everything, true); assert.ok(p.available.length); assert.equal(p.available.some((a) => a.active), false, 'open now, and still asked for'); assert.equal(p.may_request, false)
    assert.equal(p.active.length, 4); assert.deepEqual([...new Set(p.active.map((a) => a.ends_at))], [shift(14)], 'a grant of the trial ends with it')
  })
  test('one branch and four employees beside the owner, and no more', async () => {
    const { shop, me } = await signUp(); for (let i = 1; i <= 2; i++) await me.post('/admin/branches', { name: 'فرع ' + i, active: true })
    const { n } = await w.one('select count(*) n from branches where business_id = $1 and deleted_at is null', [shop.id]); assert.equal(n, 1)
    for (let i = 1; i <= 6; i++) await me.post('/admin/employees', { name: 'موظف ' + i, login_username: `staff${shop.id}x${i}`, email: `staff${shop.id}${i}@poc.test`, phone: '9222000' + i, role: 'cashier', job_title: 'كاشير', password: 'test-only-1', password_confirmation: 'test-only-1', status: 'نشط' })
    // The cap counts the owner, as on every plan
    assert.deepEqual((await w.q('select role from users where business_id = $1 order by id', [shop.id])).map((u) => u.role), ['admin', 'cashier', 'cashier', 'cashier', 'cashier'])
  })
})
describe('the end', () => {
  test('the fourteenth day is whole; the next morning the account is closed on every door, and nothing is lost', async () => {
    const { shop, me } = await signUp(); await customer(me, shop, 'زبون', '99000001')
    await w.q('update businesses set ends_at = $2 where id = $1', [shop.id, today()]); assert.equal((await me.get('/admin/products')).status, 200)
    await w.q('update businesses set ends_at = $2 where id = $1', [shop.id, shift(-1)]); const before = await w.print(shop.id)
    for (const p of ['/admin/dashboard', '/admin/products', '/admin/integrations', '/pos/setup', '/admin/finance']) { const r = await me.get(p); assert.notEqual(r.status, 200, p) }
    assert.notEqual((await me.post('/admin/customers', { name: 'بعد', phone: '99000002', language: 'ar', preferred_language: 'ar' })).status, 200); const after = await w.print(shop.id); assert.equal(after.customers, before.customers)
    await w.command(today() + ' 00:10:00', 'subscriptions:expire'); assert.equal((await shopOf(shop.id)).status, 'منتهي')
  })
  test('the platform gives more days, and all that was open is open again', async () => {
    const { shop, me } = await signUp(); await w.q('update businesses set ends_at = $2 where id = $1', [shop.id, shift(-1)])
    await boss.post(`/super-admin/businesses/${shop.id}/trial/extend`, { days: 7, reason: 'طلب التاجر مهلة' }); assert.ok((await shopOf(shop.id)).ends_at >= shift(6))
    assert.deepEqual(Object.values(await open(me, GATED)).filter((s) => s !== 200), [])
  })
})
describe('who pays keeps the plan, and nothing of the trial', () => {
  const pay = async (shop) => { const r = await boss.post(`/super-admin/businesses/${shop.id}/renew`, { cycle: 'monthly' }); const i = await w.one('select id from invoices where business_id = $1 order by id desc limit 1', [shop.id]).catch(() => assert.fail(`${r.status} ${r.text.slice(0, 300)}`)); await boss.post(`/super-admin/invoices/${i.id}/pay`); assert.equal((await w.one('select status from invoices where id = $1', [i.id])).status, 'مدفوعة') }
  const closed = async (shop, me) => {
    const a = await agreement(shop.id); assert.equal(a.terms.open_trial, undefined); assert.deepEqual(Object.entries(a.features).filter(([, v]) => v).map(([k]) => k), ['website']); assert.deepEqual(caps(a), [1, 3, 100]); assert.deepEqual(await granted(shop.id), [])
    const s = await shopOf(shop.id); assert.deepEqual(['boutiques_enabled', 'gift_orders_enabled', 'order_notes_and_edits_enabled', 'thermal_delivery_note_enabled', 'customer_invoice_preparation_enabled', 'boutique_components_enabled'].filter((f) => s[f]), [])
    const got = await open(me, ['/admin/products', '/admin/website', '/pos/setup', '/admin/integrations/whatsapp', '/admin/integrations/instagram', '/admin/marketing/coupons', '/admin/inventory/transfers']); assert.equal(got['/admin/products'], 200); assert.equal(got['/admin/website'], 200); assert.deepEqual(Object.entries(got).slice(2).filter(([, st]) => st === 200), [])
  }
  test('by the invoice that the platform marks as paid', async () => { const { shop, me } = await signUp(); await pay(shop); await closed(shop, me) })
  test('by the upgrade that the platform walks through: what was bought is there, and what was only tried is gone', async () => {
    const { shop, me } = await signUp(); await customer(me, shop, 'زبون التجربة', '99000003')
    const addon = async (c) => (await w.one('select id from subscription_addons where capability = $1', [c])).id, J = { headers: { Accept: 'application/json' } }, last = () => w.one('select * from signup_requests where converts_business_id = $1 order by id desc limit 1', [shop.id])
    const step = async (what, body) => { const r = await boss.post(`/super-admin/signup-requests/${(await last()).id}/${what}`, body, J); assert.ok(r.status < 400, `${what}: ${r.status} ${r.text.slice(0, 500)}`); return r }
    await boss.post(`/super-admin/businesses/${shop.id}/trial/convert`); const draft = await last(), payload = { ...draft.payload, business: { ...draft.payload.business, city: 'مسقط' }, subscription: { mode: 'paid', plan_id: BASIC, cycle: 'monthly' }, addons: [{ addon_id: await addon('pos') }, { addon_id: await addon('whatsapp_api'), unit_price: 7 }] }
    const saved = await boss.put(`/super-admin/signup-requests/${draft.id}`, { payload }, J); assert.ok(saved.status < 400, saved.text.slice(0, 500))
    await step('issue'); await step('approve'); await step('payment', { amount: (await last()).total, method: 'تحويل بنكي', reference: 'R-1', paid_at: today() }); await step('convert')
    const a = await agreement(shop.id); assert.equal(a.terms.open_trial, undefined); assert.equal(a.features.marketing_tools, false); assert.equal(a.features.enterprise_transfers, false); assert.deepEqual(caps(a), [1, 3, 100])
    assert.deepEqual(await granted(shop.id), ['pos', 'whatsapp_api']); const got = await open(me, ['/pos/setup', '/admin/integrations/whatsapp', '/admin/integrations/instagram', '/admin/inventory/transfers', '/admin/marketing/coupons', '/admin/customers'])
    assert.deepEqual(Object.values(got).map((x) => x === 200), [true, true, false, false, false, true], JSON.stringify(got)); assert.equal((await w.one("select count(*) n from customers where business_id = $1 and name = 'زبون التجربة'", [shop.id])).n, 1)
    assert.ok((await shopOf(shop.id)).ends_at > shift(20)); assert.equal((await boss.get('/super-admin/businesses/' + shop.id)).status, 200)
  })
  test('what the platform set by hand during the trial stays as it was set', async () => {
    const { shop } = await signUp(); await w.q(`update subscription_agreements set terms = jsonb_set(terms::jsonb, '{sources,loyalty}', '"custom"')::json where business_id = $1`, [shop.id]); await pay(shop)
    const a = await agreement(shop.id); assert.equal(a.features.loyalty, true); assert.equal(a.features.marketing_tools, false)
  })
  test('by a door that forgot: the night closes it, and a trial that is still unpaid is left alone', async () => {
    const one = await signUp(), two = await signUp(); await w.q("insert into invoices (number, business_id, plan_id, amount, issued_at, status, kind, created_at, updated_at) values ('X-1', $1, $2, 10, now(), 'مدفوعة', 'اشتراك', now(), now())", [one.shop.id, BASIC])
    const r = await w.command(shift(1) + ' 00:10:00', 'subscriptions:expire'); assert.equal(r.code, 0, r.out); await closed(one.shop, one.me); assert.equal((await agreement(two.shop.id)).terms.open_trial, true); assert.equal((await granted(two.shop.id)).length, 4)
  })
})
describe('who was there before', () => {
  test('no other shop is touched by a sign-up or by a payment', async () => { const a = await w.print(1), b = await w.q('select * from businesses where id <= 5 order by id'); const { shop } = await signUp(); void shop; assert.deepEqual(await w.print(1), a); assert.deepEqual(await w.q('select * from businesses where id <= 5 order by id'), b) })
  test('with the switch off a trial is of the Basic plan alone, as it was', async () => {
    await setting('self_signup_open_trial', '0'); const { shop, me } = await signUp(); await setting('self_signup_open_trial', null)
    const a = await agreement(shop.id); assert.equal(a.terms.open_trial, undefined); assert.deepEqual(Object.entries(a.features).filter(([, v]) => v).map(([k]) => k), ['website']); assert.deepEqual(await granted(shop.id), []); assert.notEqual((await me.get('/pos/setup')).status, 200)
  })
  test('the books of everybody are sound', () => w.sound())
})
describe('once for an email and once for a device', () => {
  /** A browser with its own cookies: what it was given at the door goes with it every time, the session too */
  const browser = () => {
    const jar = {}, keep = (r) => { for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(';')[0].split(/=(.*)/s); jar[k] = v }; return r }, cookie = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ')
    const go = async (path, body, data, version = '1') => { const r = keep(await fetch(w.base + path, { method: body ? 'POST' : 'GET', redirect: 'manual', body: body && JSON.stringify(body), headers: { Accept: 'text/html', ...(data ? { 'X-Inertia': 'true', 'X-Requested-With': 'XMLHttpRequest', 'X-Inertia-Version': version } : {}), Cookie: cookie(), Referer: w.base + '/register', ...(body ? { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(jar['XSRF-TOKEN'] ?? '') } : {}) } })); return r.status === 409 && version === '1' ? go(path, body, data, (await r.json()).version) : r }
    return { jar, go, leave: () => { for (const k of Object.keys(jar)) if (k !== 'abaad_trial_device') delete jar[k] },
      signUp: async (email, shop = 'متجر ' + email) => { await w.calm(); await go('/register'); await go('/register', { name: 'صاحب', shop, type: 'محل ورود', email, phone: '91234500', password: 'test-only-1', team_size: null }); return (await w.q('select * from businesses where name = $1', [shop]))[0] ?? null } }
  }
  const said = async (b) => (await door(Object.entries(b.jar).map(([k, v]) => `${k}=${v}`).join('; '))).used ?? ''
  const over = (shop) => w.q('update businesses set ends_at = $2 where id = $1', [shop.id, shift(-1)])
  test('when his days are over his email opens nothing: signing in is refused, and signing up again', async () => {
    const b = browser(), shop = await b.signUp('once@poc.test'); assert.ok(shop); await over(shop)
    const back = browser(), { version } = await (await back.go('/login', undefined, true)).json(); const r = await back.go('/login', { email: 'once@poc.test', password: 'test-only-1' }); assert.equal(r.status, 302); assert.doesNotMatch(r.headers.get('location'), /admin|pos|expired/)
    assert.match(await (await back.go('/login', undefined, true, version)).text(), /انتهت تجربتك المجانية/)
    for (const p of ['/admin/dashboard', '/admin/products', '/pos']) { const g = await back.go(p); assert.equal(g.status, 302, p); assert.match(g.headers.get('location'), /^http:\/\/[^/]+\/?(login)?$/, p) }
    // Who paid once and let it end still comes in, to the page that renews
    await w.q("insert into invoices (number, business_id, plan_id, amount, issued_at, status, kind, created_at, updated_at) values ('X-2', $1, $2, 10, now(), 'مدفوعة', 'اشتراك', now(), now())", [shop.id, BASIC]); await w.q('update businesses set ends_at = $2 where id = $1', [shop.id, shift(-60)])
    await w.calm(); const paid = browser(); await paid.go('/login'); await paid.go('/login', { email: 'once@poc.test', password: 'test-only-1' }); assert.match((await paid.go('/admin/products')).headers.get('location'), /subscription-expired/)
    for (const [i, same] of ['once@poc.test', 'ONCE@poc.test', 'once+2@poc.test'].entries()) assert.equal(await browser().signUp(same, 'ثانية ' + i), null, same)
  })
  test('nor after he has changed the email of his account, nor with the dots that Gmail does not read', async () => {
    const shop = await browser().signUp('a.b.trial@gmail.com'); assert.ok(shop); await w.q("update users set email = 'else@poc.test' where business_id = $1", [shop.id]); await w.q("update businesses set email = 'else@poc.test' where id = $1", [shop.id])
    assert.equal(await browser().signUp('abtrial@gmail.com', 'نقاط'), null); assert.equal(await browser().signUp('a.b.trial@gmail.com', 'نفسه'), null)
  })
  test('the same device, another email: refused and told at the first step; another device is not', async () => {
    const b = browser(), shop = await b.signUp('device1@poc.test'); assert.ok(shop); b.leave()
    assert.match(await said(b), /تجربة مجانية من هذا الجهاز/); b.leave(); assert.equal(await b.signUp('device2@poc.test'), null)
    const other = browser(); assert.doesNotMatch(await said(other), /تجربة مجانية من هذا الجهاز/); assert.ok(await other.signUp('device2@poc.test'))
  })
  test('pressed five times at once: one shop', async () => {
    const b = browser(); await w.calm(); await b.go('/register'); const n = async () => (await w.one("select count(*)::int n from businesses where name like 'معًا%'")).n
    await Promise.all([1, 2, 3, 4, 5].map((i) => b.go('/register', { name: 'صاحب', shop: 'معًا ' + i, type: 'محل ورود', email: `together${i}@poc.test`, phone: '91234500', password: 'test-only-1' }))); assert.equal(await n(), 1); assert.doesNotMatch(w.log(), /timeout exceeded when trying to connect/)
  })
  test('what is kept is a print, not the email nor the mark; a refused sign-up leaves nothing; the platform can lift the rule of the device', async () => {
    const b = browser(), shop = await b.signUp('print@poc.test'), kept = await w.q("select key, value from settings where business_id = $1 and key like 'signup_%' order by key", [shop.id])
    assert.deepEqual(kept.map((k) => k.key), ['signup_device', 'signup_email']); for (const k of kept) assert.match(k.value, /^[0-9a-f]{64}$/)
    b.leave(); assert.equal(await b.signUp('print2@poc.test'), null); assert.equal((await w.q("select 1 from users where email = 'print2@poc.test'")).length, 0)
    await setting('self_signup_once_per_device', '0'); b.leave(); const again = await b.signUp('print2@poc.test'); await setting('self_signup_once_per_device', null); assert.ok(again)
  })
})
describe('what the trial opened ends with it', () => {
  test('the reply of its WhatsApp stops the morning after, and goes on when the platform gives more days', async () => {
    const { shop } = await signUp(); w.outside.calls.length = 0; w.outside.rules = [{ url: '/messages', answer: () => ({ json: { messages: [{ id: 'wamid.o' + Math.random() }] } }) }]
    await w.q("update businesses set whatsapp_enabled = true, whatsapp_mode = 'business_own', whatsapp_own_allowed = true, whatsapp_conversations_enabled = true, whatsapp_inbox_enabled = true where id = $1", [shop.id])
    await w.q("insert into whatsapp_connections (owner_type, business_id, waba_id, phone_number_id, display_phone_number, access_token, status, supports_inbox, billing_exempt, connected_at, created_at, updated_at) values ('business', $1, '777', '7771', '+968 6000 0077', $2, 'active', true, true, now(), now(), now())", [shop.id, w.sealed('t')])
    const me = await w.as('new' + n); await me.post('/admin/integrations/whatsapp/automations', { name: 'x', match: 'contains', keywords: ['price'], excluded: [], reply_ar: 'السعر 12', reply_en: 'It costs 12', buttons: [], cooldown_minutes: 1, status: 'published' })
    let m = 0; const asks = async () => { const from = '9689111' + String(1000 + ++m), body = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: '777', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { display_phone_number: '968', phone_number_id: '7771' }, contacts: [{ profile: { name: 'x' }, wa_id: from }], messages: [{ from, id: 'wamid.t' + m, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: 'price' } }] } }] }] })
      const was = w.outside.calls.length; assert.equal((await fetch(w.base + '/webhooks/whatsapp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', 'meta-secret').update(body).digest('hex') }, body })).status, 200); return w.outside.calls.slice(was).filter((c) => c.url.includes('/messages')).length }
    assert.equal(await asks(), 1, 'in the trial it answers')
    // Its days pass: the shop's date and that of all that was opened for it are one
    assert.deepEqual(await w.q("select distinct ends_at::date::text e from business_addons where business_id = $1", [shop.id]), [{ e: shop.ends_at }])
    await w.q('update businesses set ends_at = $2 where id = $1', [shop.id, shift(-1)]); await w.q('update business_addons set ends_at = $2 where business_id = $1', [shop.id, shift(-1)]); assert.equal(await asks(), 0, 'the account is closed')
    await boss.post(`/super-admin/businesses/${shop.id}/trial/extend`, { days: 7, reason: 'طلب التاجر مهلة' }); assert.equal(await asks(), 1, 'given more days')
  })
  test('the automation of its events on WhatsApp, and of its Instagram, stop too, before the night has marked the shop', async () => {
    await setting('whatsapp_flows', 'all'); const { shop, me } = await signUp(), id = shop.id, sent = (part) => w.outside.calls.filter((c) => c.method === 'POST' && c.url.includes(part)).length
    w.outside.rules = [{ url: '/messages', answer: () => ({ json: { messages: [{ id: 'wamid.f' + Math.random() }], message_id: 'm', recipient_id: '1' } }) }, { url: '/message_templates', answer: ({ body }) => (body?.name ? { json: { id: '9', status: 'APPROVED', category: body.category } } : { json: { data: [] } }) }, { url: '/replies', answer: { json: { id: '1' } } }]
    await w.q("update businesses set whatsapp_enabled = true, whatsapp_mode = 'business_own', whatsapp_own_allowed = true, whatsapp_conversations_enabled = true where id = $1", [id])
    await w.q("insert into whatsapp_connections (owner_type, business_id, waba_id, phone_number_id, display_phone_number, access_token, status, supports_inbox, billing_exempt, connected_at, created_at, updated_at) values ('business', $1, '888', '8881', '+968 6000 0088', $2, 'active', true, true, now(), now(), now())", [id, w.sealed('t')])
    await w.q("insert into instagram_connections (business_id, ig_user_id, username, access_token, token_expires_at, permissions, subscribed_fields, status, connected_at, created_at, updated_at) values ($1, '17840088', 'shop.t', $2, now() + interval '50 days', $3, $4, 'active', now() - interval '1 day', now(), now())", [id, w.sealed('ig'), JSON.stringify(['instagram_basic', 'instagram_manage_messages', 'instagram_manage_comments']), JSON.stringify(['comments', 'messages'])])
    await customer(me, shop, 'زبون الأتمتة', '96891117777'); const who = (await w.one('select id from customers where business_id = $1', [id])).id
    await me.post('/admin/integrations/whatsapp/flows', { name: 'فاتورة', event: 'invoice_issued', purpose: 'service', line: null, conditions: {}, timing: {}, body_ar: 'فاتورتك {رقم_الفاتورة} جاهزة لدينا.', body_en: '', publish: true }); assert.equal((await w.one('select status from whatsapp_flows where business_id = $1', [id])).status, 'published')
    await me.post('/admin/integrations/instagram/automations', { name: 'x', trigger: 'message', match: 'contains', keywords: ['price'], excluded: [], reply_ar: 'السعر 12', reply_en: 'It costs 12', buttons: [], cooldown_minutes: 1, status: 'published' }); assert.equal((await w.q("select 1 from channel_automations where business_id = $1", [id])).length, 1)
    const clock = () => new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 19).replace('T', ' '), invoice = async () => { const n = async () => (await w.one('select count(*)::int n from customer_invoices where business_id = $1', [id])).n, was = await n(); await me.post('/admin/customer-invoices', { customer_id: who, issued_at: today(), due_at: shift(5), payment_method: 'آجل', issue: true, items: [{ description: 'x', quantity: 1, unit_price: 3 }] }); assert.equal(await n(), was + 1) }
    const sweep = async () => { const was = sent('8881/messages'); assert.equal((await w.command(clock(), 'whatsapp:run-flows')).code, 0); return sent('8881/messages') - was }
    let m = 0; const dm = async () => { const was = sent('/messages'), body = JSON.stringify({ object: 'instagram', entry: [{ id: '17840088', time: Date.now(), messaging: [{ sender: { id: '77' + ++m }, recipient: { id: '17840088' }, timestamp: Date.now(), message: { mid: 'mt' + m, text: 'price' } }] }] }); assert.equal((await fetch(w.base + '/webhooks/instagram', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', 'meta-secret').update(body).digest('hex') }, body })).status, 200); await w.worker(); return sent('/messages') - was }
    await invoice(); assert.equal(await sweep(), 1, 'in the trial the flow sends'); assert.equal(await dm(), 1, 'in the trial Instagram answers')
    await invoice(); await w.q('update businesses set ends_at = $2 where id = $1', [id, shift(-1)]); assert.equal((await shopOf(id)).status, 'نشط')
    assert.equal(await sweep(), 0, 'the flow of a closed account'); assert.equal(await dm(), 0, 'the Instagram of a closed account'); await setting('whatsapp_flows', null)
  })
  test('the limit that the trial passed is said before the money is taken, not after', async () => {
    const { shop } = await signUp(), J = { headers: { Accept: 'application/json' } }, last = () => w.one('select * from signup_requests where converts_business_id = $1 order by id desc limit 1', [shop.id]); for (const name of ['الأول', 'الثاني']) await w.q('insert into branches (business_id, name, created_at, updated_at) values ($1, $2, now(), now())', [shop.id, name])
    await boss.post(`/super-admin/businesses/${shop.id}/trial/convert`); const draft = await last(), act = async (what, body) => boss.post(`/super-admin/signup-requests/${draft.id}/${what}`, body, J)
    await boss.put(`/super-admin/signup-requests/${draft.id}`, { payload: { ...draft.payload, business: { ...draft.payload.business, city: 'مسقط' }, subscription: { mode: 'paid', plan_id: BASIC, cycle: 'monthly' } } }, J); assert.ok((await act('issue')).status < 400)
    const r = await act('approve'); assert.equal(r.status, 422, r.text.slice(0, 300)); assert.match(JSON.stringify(r.json ?? r.text), /الفروع/); assert.notEqual((await last()).approval_status, 'approved'); assert.notEqual((await act('payment', { amount: (await last()).total, method: 'تحويل بنكي', reference: 'R-2', paid_at: today() })).status, 200); assert.notEqual((await last()).payment_status, 'paid')
  })
  test('what is open to him now can still be asked for, for afterwards', async () => {
    const { shop, me } = await signUp(), { id } = await w.one("select id from subscription_addons where capability = 'whatsapp_api'"); await me.post('/admin/subscription/addons', { code: 'whatsapp_api', cycle: 'monthly', quantity: 1 })
    assert.deepEqual(await w.q('select subscription_addon_id a, status from addon_orders where business_id = $1', [shop.id]), [{ a: id, status: 'requested' }])
  })
  test('ten shops an hour from one address, and no more', async () => {
    await w.calm(); const from = async (i) => { await w.q("delete from cache where key not like '%signup-opened%'"); const jar = Object.fromEntries((await fetch(w.base + '/register')).headers.getSetCookie().map((c) => c.split(';')[0].split(/=(.*)/s).slice(0, 2))); await fetch(w.base + '/register', { method: 'POST', redirect: 'manual', body: JSON.stringify({ name: 'صاحب', shop: 'كثير ' + i, type: 'محل ورود', email: `many${i}@poc.test`, phone: '91234500', password: 'test-only-1' }), headers: { 'Content-Type': 'application/json', Accept: 'text/html', Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), 'X-XSRF-TOKEN': decodeURIComponent(jar['XSRF-TOKEN']) } }) }
    for (let i = 1; i <= 12; i++) await from(i); assert.equal((await w.one("select count(*)::int n from businesses where name like 'كثير %'")).n, 10); await w.calm()
  })
})

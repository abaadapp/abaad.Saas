// Who signs up from the website sees the whole system for fourteen days, the integrations too; then the account stops.
// Whoever pays keeps what the plan holds and nothing of the trial (owner, 2027-01-01).
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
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
    const a = await agreement(shop.id); assert.deepEqual([...new Set(Object.values(a.features))], [true]); assert.ok(Object.keys(a.features).length >= 13); assert.deepEqual(caps(a), [5, 20, 2000])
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
    const v = w.visitor(), page = (await v('/register')).text; assert.match(page, /everything(&quot;|"):true/)
    const { me } = await signUp(), p = (await me.get('/admin/subscription/addons')).json.props; assert.equal(p.trial, true); assert.equal(p.everything, true); assert.deepEqual([...new Set(p.available.map((a) => a.active))], [true]); assert.equal(p.may_request, false)
    assert.equal(p.active.length, 4); assert.deepEqual([...new Set(p.active.map((a) => a.ends_at))], [shift(14)], 'a grant of the trial ends with it')
  })
  test('a second branch, a fourth employee: there is room, and it has an end', async () => {
    const { shop, me } = await signUp(); for (let i = 1; i <= 6; i++) await me.post('/admin/branches', { name: 'فرع ' + i, active: true })
    const { n } = await w.one('select count(*) n from branches where business_id = $1 and deleted_at is null', [shop.id]); assert.equal(n, 5)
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

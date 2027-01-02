// A campaign leaves from the merchant's own number, whether it is for the API alone or also on his phone, and from no other.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { w, owner, cashier, plus, link, NUMBER, WABA, sent } from './flows-kit.mjs'

// By day: no campaign leaves at night, and a test that runs at night would prove nothing
const hand = w.hand(), run = async () => { const r = await hand(plus(1) + ' 11:00:00', 'whatsapp:run-campaigns'); assert.equal(r.code, 0, r.out); await w.worker() }
const PHONES = ['96892230001', '96892230002']
const begin = async (kind, more = {}) => {
  for (const t of ['whatsapp_campaigns', 'whatsapp_campaign_templates', 'whatsapp_billings', 'cache']) await w.q(`delete from ${t}`)
  await w.q("delete from whatsapp_connections where owner_type = 'business'"); await link(kind, 1, more); await w.q('update customers set phone = null, contact_phone = null where business_id = 1')
  for (const p of PHONES) await w.q("insert into customers (business_id, name, phone, created_at, updated_at) values (1, 'x', $1, now(), now())", [p])
  const { id } = await w.one("insert into whatsapp_campaign_templates (business_id, waba_id, meta_name, title, language, body, status, created_at, updated_at) values (1, $1, 'eid', 'eid', 'ar', 'x', 'APPROVED', now(), now()) returning id", [WABA[kind]]); w.outside.calls.length = 0; return id
}
const press = async (template_id, who = owner) => { const audience = { segment: 'all', quiet_days: 0 }, { last_campaign } = (await owner.post('/admin/marketing/whatsapp/campaigns/preview', { audience, template_id })).json; await who.post('/admin/marketing/whatsapp/campaigns', { name: 'c', template_id, confirm_count: 2, last_campaign, consent: true, audience }); return w.q('select status from whatsapp_campaigns') }

for (const kind of ['api', 'business_app']) test(`${kind}: to each once, from this number, and its own account is charged`, async () => {
  const t = await begin(kind); assert.equal((await press(t)).length, 1); await run(); await run()
  assert.deepEqual(sent().map((c) => [c.url.includes(`/${NUMBER[kind]}/`), c.auth, c.body.to, c.body.type]).sort(), PHONES.map((p) => [true, `Bearer token-1-${kind}`, p, 'template']))
})
test('on the phone too, and who pays is not known: no campaign leaves, neither by this number nor by the platform’s; a cashier cannot start one', async () => {
  const t = await begin('business_app', { exempt: false }); await press(t); await run(); assert.equal(sent().length, 0)
  const u = await begin('business_app'); assert.equal((await press(u, cashier)).length, 0)
})
test('a campaign waiting when the number is cut: it stays, and nothing leaves by another number', async () => {
  const t = await begin('business_app'); await press(t); await owner.del('/admin/integrations/whatsapp/connect?kind=business_app'); assert.equal((await w.one("select status from whatsapp_connections where owner_type = 'business'")).status, 'inactive'); await run()
  assert.equal(sent().length, 0); assert.equal((await w.q('select 1 from whatsapp_campaigns')).length, 1)
})

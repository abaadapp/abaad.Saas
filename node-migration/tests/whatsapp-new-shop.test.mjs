// Who signs up on the website today: links the WhatsApp of his phone, answers out of the free replies, adds a card and goes on,
// with nothing done for him by the platform. What the platform did once for all is to open the way (the launch).
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { test } from 'node:test'
import { world } from './kit.mjs'

const w = await world({ connections: 5, settings: { META_WHATSAPP_CONFIG_ID: '7001', META_ABAAD_BUSINESS_IDS: '900' } }), { setting } = await w.sells(), boss = await w.as('super')
for (const [k, v] of [['whatsapp_enabled', '1'], ['whatsapp_coexistence', '1'], ['whatsapp_merchant_link', 'abaad_app'], ['whatsapp_flows', 'all']]) await setting(k, v)
const signUp = async (who) => {
  await w.calm(); const jar = Object.fromEntries((await fetch(w.base + '/register')).headers.getSetCookie().map((c) => c.split(';')[0].split(/=(.*)/s).slice(0, 2)))
  await fetch(w.base + '/register', { method: 'POST', redirect: 'manual', body: JSON.stringify({ name: 'صاحب', shop: 'متجر ' + who, type: 'محل ورود', email: who + '@poc.test', phone: '91000001', password: 'test-only-1', team_size: 'أنا فقط' }), headers: { 'Content-Type': 'application/json', Accept: 'text/html', Referer: w.base + '/register', Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), 'X-XSRF-TOKEN': decodeURIComponent(jar['XSRF-TOKEN']) } })
  const shop = await w.one('select * from businesses where name = $1', ['متجر ' + who]); await w.q("update users set password = (select password from users where email = 'admin_a@poc.test') where email = $1", [who + '@poc.test']); return { shop, me: await w.as(who) }
}
let n = 0
const meta = (funding) => { let asked = 0; w.outside.rules = [
  { url: '/oauth/access_token', answer: { json: { access_token: 'EXCHANGED-0123456789', expires_in: 5184000 } } },
  { url: '/debug_token', answer: { json: { data: { is_valid: true, app_id: '1001', expires_at: 0, granular_scopes: ['whatsapp_business_management', 'whatsapp_business_messaging'].map((scope) => ({ scope, target_ids: ['610'] })) } } } },
  { url: '/610/phone_numbers', answer: { json: { data: [{ id: '6190', display_phone_number: '+968 9000 0009', verified_name: 'x', platform_type: 'CLOUD_API' }] } } },
  { url: '/610/subscribed_apps', answer: () => ({ json: asked++ ? { data: [{ whatsapp_business_api_data: { id: '1001', name: 'App' } }], success: true } : { data: [] } }) },
  { url: 'fields=is_on_biz_app', answer: { json: { is_on_biz_app: true, platform_type: 'CLOUD_API' } } }, { url: '/smb_app_data', answer: { json: { request_id: 'R1' } } },
  { url: '/messages', answer: () => ({ json: { messages: [{ id: 'wamid.n' + ++n }] } }) }, { url: '/message_templates', answer: { json: { data: [] } } },
  { url: '/610', answer: { json: { id: '610', ownership_type: 'SELF', owner_business_info: { id: '42', name: 'Owner' }, ...funding } } }, { url: '/6190', answer: { json: { id: '6190' } } } ] }
const writes = async (from) => { const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: '610', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { display_phone_number: '96890000009', phone_number_id: '6190' }, contacts: [{ profile: { name: 'x' }, wa_id: from }], messages: [{ from, id: 'wamid.in' + ++n, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: 'مرحبا' } }] } }] }] }); return (await fetch(w.base + '/webhooks/whatsapp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', 'meta-secret').update(body).digest('hex') }, body })).status }
const sent = () => w.outside.calls.filter((c) => c.method === 'POST' && c.url.endsWith('/messages'))
const page = async (me) => { const r = await me.get('/admin/integrations/whatsapp-business'); assert.ok(r.json?.props, `${r.status} ${r.location ?? JSON.stringify(r.headers ?? {})} ${r.text?.slice(0, 200)}`); return r.json.props.business_app }

test('before the way is opened its page is not there; after it, every shop that signs up finds it', async () => {
  const { me } = await signUp('first'); assert.equal((await me.get('/admin/integrations/whatsapp-business')).status, 404)
  await boss.post('/super-admin/whatsapp/billing-lock/launch', { reason: 'قرار المالك للجميع', acknowledge: true }); assert.equal((await page(me)).available, true); assert.equal((await page((await signUp('second')).me)).available, true)
})
test('links, answers for free, adds a card, goes on alone: the platform touches nothing', async () => {
  const { shop, me } = await signUp('third'); meta({}); const r = await me.post('/admin/integrations/whatsapp/embedded-signup/callback', { code: 'AQD-short-lived-code-0123456789', waba_id: '610', phone_number_id: '6190', type: 'coexistence' }); assert.ok(r.status < 400, r.text.slice(0, 300)); await w.worker()
  const a = await page(me); assert.equal(a.link.coexistence, true); assert.equal(a.sends, false); assert.deepEqual([a.billing.free?.used, a.billing.free?.limit, a.billing.may_request], [0, 1000, true], JSON.stringify(a.billing))
  w.outside.calls.length = 0; assert.equal(await writes('96891110001'), 200); await w.worker(); assert.equal(sent().length, 1, 'the welcome of the shop'); assert.equal((await page(me)).billing.free.used, 1)
  meta({ primary_funding_id: 'F1' }); await w.q('delete from cache'); await me.post('/admin/integrations/whatsapp/billing/request', { kind: 'business_app' }); const b = await page(me); assert.deepEqual([b.sends, b.billing.state, b.billing.free], [true, 'proven', null]); assert.equal((await w.q("select 1 from whatsapp_billing_events where business_id = $1 and by_name = 'صاحب'", [shop.id])).length > 0, true)
})

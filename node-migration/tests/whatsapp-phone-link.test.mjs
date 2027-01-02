// Linking from a phone: Meta's page in the same tab, and back to Abaad with a code. The window of a computer is not touched.
// Meta is a stand-in on this machine: what it truly answers to a phone is for a trial with a real one.
import assert from 'node:assert/strict'
import { beforeEach, describe, test } from 'node:test'
import { world } from './kit.mjs'

const w = await world({ connections: 5, settings: { META_WHATSAPP_CONFIG_ID: '7001' } }), owner = await w.as('admin_a'), neighbour = await w.as('admin_b'), cashier = await w.as('cashier_a'), boss = await w.as('super')
await w.wholePlan()
for (const [k, v] of [['whatsapp_enabled', '1'], ['whatsapp_merchant_link_pilot', '1,2'], ['whatsapp_coexistence', '1']]) await w.q('insert into settings (business_id, key, value) values (null, $1, $2)', [k, v])
await w.q("update businesses set whatsapp_enabled = true, whatsapp_mode = 'business_own', whatsapp_own_allowed = true, whatsapp_conversations_enabled = true, whatsapp_inbox_enabled = true where id in (1, 2)")
const SWITCH = '/super-admin/whatsapp/merchant-link/phone', START = '/admin/integrations/whatsapp/embedded-signup/start', RETURN = '/admin/integrations/whatsapp/embedded-signup/return', CODE = 'AQD-short-lived-code-0123456789'
const meta = (onApp, { wabas = ['610'], exchange } = {}) => { let asked = 0; w.outside.rules = [
  { url: '/oauth/access_token', answer: exchange ?? { json: { access_token: 'EXCHANGED-TOKEN-0123456789', expires_in: 5184000 } } },
  { url: '/debug_token', answer: { json: { data: { is_valid: true, app_id: '1001', expires_at: 0, granular_scopes: ['whatsapp_business_management', 'whatsapp_business_messaging'].map((scope) => ({ scope, target_ids: wabas })) } } } },
  { url: '/610/phone_numbers', answer: { json: { data: [{ id: '6190', display_phone_number: '+968 9000 0009', verified_name: 'x', platform_type: 'CLOUD_API' }] } } },
  { url: '/610/subscribed_apps', answer: () => ({ json: asked++ ? { data: [{ whatsapp_business_api_data: { id: '1001', name: 'App' } }], success: true } : { data: [] } }) },
  { url: 'fields=is_on_biz_app', answer: { json: { is_on_biz_app: onApp, platform_type: 'CLOUD_API' } } }, { url: '/smb_app_data', answer: { json: { request_id: 'R1' } } }, { url: '/message_templates', answer: { json: { data: [] } } },
  { url: '/610', answer: { json: { id: '610', owner_business_info: { id: '42', name: 'Owner' } } } }, { url: '/6190', answer: { json: { id: '6190' } } } ] }
/** Where the phone is sent: the kit keeps no header of an answer, and the address is in one */
const start = async (type, who = owner) => {
  const cookie = who.cookie(), r = await fetch(w.base + START, { method: 'POST', redirect: 'manual', headers: { Cookie: cookie, 'X-XSRF-TOKEN': decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(cookie)[1]), 'X-Inertia': 'true', 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/json', Referer: w.base + '/admin/integrations/whatsapp-business' }, body: JSON.stringify({ type }) })
  assert.ok(r.status < 500, w.log()); const at = r.headers.get('x-inertia-location'); return at ? new URL(at) : null
}
const links = () => w.q("select business_id, coexistence, status, phone_number_id from whatsapp_connections where owner_type = 'business' order by id"), exchanged = () => w.outside.calls.filter((c) => c.url.includes('/oauth/access_token'))
const back = async (q, who = owner) => { const r = await who.get(`${RETURN}?${new URLSearchParams(q)}`); return r.location && new URL(r.location, w.base).pathname }
const told = async (path, who = owner) => (await who.get(path)).json.props.errors?.code ?? null
beforeEach(async () => { for (const t of ['whatsapp_billings', 'whatsapp_sender_adoptions', 'jobs', 'cache']) await w.q(`delete from ${t}`); await w.q("delete from whatsapp_connections where owner_type = 'business'"); await w.q("delete from settings where key = 'whatsapp_phone_link'"); await boss.post(SWITCH, { enabled: true }); w.outside.calls.length = 0 })

describe('the way of the phone', () => {
  test('goes to Meta’s own page with the same application, configuration and kind as the window, and back to us', async () => {
    const app = await start('coexistence'), api = await start('cloud_api')
    assert.match(app.href, /^https:\/\/m\.facebook\.com\/v[\d.]+\/dialog\/oauth\?/)
    assert.deepEqual(['client_id', 'config_id', 'response_type', 'override_default_response_type'].map((k) => app.searchParams.get(k)), ['1001', '7001', 'code', 'true'])
    assert.equal(new URL(app.searchParams.get('redirect_uri')).pathname, RETURN); assert.ok(app.searchParams.get('state').length >= 40); assert.notEqual(app.searchParams.get('state'), api.searchParams.get('state'))
    assert.equal(JSON.parse(app.searchParams.get('extras')).featureType, 'whatsapp_business_app_onboarding'); assert.equal('featureType' in JSON.parse(api.searchParams.get('extras')), false)
    assert.ok(!app.href.includes('meta-secret')); assert.equal(app.searchParams.get('display'), 'popup')
  })
  test('the number that stays on the phone: linked once, the code exchanged with the very address it was asked with, never registered again', async () => {
    meta(true); const u = await start('coexistence'), state = u.searchParams.get('state')
    assert.equal(await back({ code: CODE, state }), '/admin/integrations/whatsapp-business'); assert.deepEqual((await links()).map((c) => [c.business_id, c.coexistence, c.status, c.phone_number_id]), [[1, true, 'active', '6190']])
    const asked = exchanged(); assert.equal(asked.length, 1); assert.equal(new URL(asked[0].url, 'http://x').searchParams.get('redirect_uri'), u.searchParams.get('redirect_uri')); assert.equal(w.outside.calls.filter((c) => c.url.includes('/register')).length, 0)
    // The page is opened again with the same address: nothing is asked of Meta twice
    await back({ code: CODE, state }); assert.equal(exchanged().length, 1); assert.equal((await links()).length, 1)
  })
  test('a number for the system alone goes to its own page; and it sends nothing before who pays is known', async () => {
    meta(false); const u = await start('cloud_api'); assert.equal(await back({ code: CODE, state: u.searchParams.get('state') }), '/admin/integrations/whatsapp')
    assert.equal((await links())[0].coexistence, false); assert.equal((await w.one("select state from whatsapp_billings where waba_id = '610'")).state, 'problem', 'no card is seen in the account'); assert.equal(w.outside.calls.filter((c) => c.url.endsWith('/messages')).length, 0)
  })
  test('the window of a computer exchanges its code as it always did, without an address', async () => {
    meta(true); await owner.post('/admin/integrations/whatsapp/embedded-signup/callback', { code: CODE, waba_id: '610', phone_number_id: '6190', type: 'coexistence' })
    assert.equal(new URL(exchanged()[0].url, 'http://x').searchParams.get('redirect_uri'), null); assert.equal((await links()).length, 1)
  })
})
describe('what comes back is not trusted', () => {
  const nothing = async (q, who = owner) => { await back(q, who); assert.deepEqual(await links(), []); assert.equal(exchanged().length, 0) }
  test('without our secret, with a made one, with the neighbour’s, or after it was used', async () => {
    meta(true); await nothing({ code: CODE }); await nothing({ code: CODE, state: 'x'.repeat(40) })
    const state = (await start('coexistence')).searchParams.get('state'); await nothing({ code: CODE, state }, neighbour); await nothing({ code: CODE, state })
  })
  test('he refused at Meta, or no code came: said so, nothing kept', async () => {
    meta(true); await nothing({ error: 'access_denied', state: (await start('coexistence')).searchParams.get('state') }); assert.match(await told('/admin/integrations/whatsapp-business'), /لم يكتمل الربط في صفحة Meta/)
    await nothing({ state: (await start('coexistence')).searchParams.get('state') })
  })
  test('a number on plain WhatsApp, and two accounts at once: refused with the reason, and it reaches the page', async () => {
    meta(false); await back({ code: CODE, state: (await start('coexistence')).searchParams.get('state') }); assert.deepEqual(await links(), []); assert.match(await told('/admin/integrations/whatsapp-business'), /ليس على تطبيق واتساب للأعمال/)
    meta(true, { wabas: ['610', '611'] }); await back({ code: CODE, state: (await start('coexistence')).searchParams.get('state') }); assert.deepEqual(await links(), [])
  })
  test('Meta refuses the code: what was linked before stays as it was', async () => {
    meta(true); await back({ code: CODE, state: (await start('coexistence')).searchParams.get('state') }); const before = await links()
    meta(true, { exchange: { status: 400, json: { error: { code: 100, message: 'redirect_uri' } } } }); await back({ code: CODE, state: (await start('coexistence')).searchParams.get('state') }); assert.deepEqual(await links(), before)
  })
})
describe('who may', () => {
  test('a cashier is not sent to Meta; and nobody is while the platform has not opened it', async () => {
    assert.equal(await start('coexistence', cashier), null); await boss.post(SWITCH, { enabled: false }); assert.equal(await start('coexistence'), null)
    assert.equal((await owner.get('/admin/integrations/whatsapp-business')).json.props.business_app.embedded.phone_open, false)
  })
  test('only the platform opens it, and it is written who did; a kind that is not known is refused', async () => {
    await boss.post(SWITCH, { enabled: false }); await owner.post(SWITCH, { enabled: true }); assert.equal(await start('coexistence'), null)
    await boss.post(SWITCH, { enabled: true }); assert.equal(await start('other'), null); assert.ok(await start('coexistence')); assert.ok((await w.q("select 1 from activity_logs where description like '%الربط من الهاتف%'")).length >= 3)
  })
  test('closed while he was at Meta, for the shop, for this kind or for the phone: the code is not even exchanged, and the page he lands on is one he may see', async () => {
    const shut = { 'the phone': [() => boss.post(SWITCH, { enabled: false }), () => {}], 'the number of the shop': [() => w.q('update businesses set whatsapp_own_allowed = false where id = 1'), () => w.q('update businesses set whatsapp_own_allowed = true where id = 1')], 'the kind': [() => w.q("update settings set value = '0' where key = 'whatsapp_coexistence'"), () => w.q("update settings set value = '1' where key = 'whatsapp_coexistence'")] }
    for (const [what, [close, open]] of Object.entries(shut)) {
      meta(true); await boss.post(SWITCH, { enabled: true }); w.outside.calls.length = 0; const state = (await start('coexistence')).searchParams.get('state'); await close(); const at = await back({ code: CODE, state })
      assert.deepEqual([await links(), exchanged().length], [[], 0], what); assert.equal((await owner.get(at)).status, 200, `${what}: ${at}`); await open()
    }
  })
  test('the panel’s own asking in the background does not use up his tries', async () => {
    for (let i = 0; i < 12; i++) await owner.get('/admin/live/stamp'); assert.ok(await start('coexistence'))
  })
  test('linking a second number leaves the first, and the neighbour hears nothing', async () => {
    meta(true); await back({ code: CODE, state: (await start('coexistence')).searchParams.get('state') }); await start('coexistence', neighbour); assert.deepEqual((await links()).map((c) => c.business_id), [1])
  })
  test('where it stopped is written for the platform: from which phone it began and how it came back, with no code and no secret', async () => {
    const said = async () => (await w.q("select business_id, description from activity_logs where description like 'واتساب — بدأ الربط%' or description like 'واتساب — عاد من Meta%' order by id")).map((r) => [r.business_id, r.description])
    await w.q("delete from activity_logs"); meta(true); const state = (await start('coexistence')).searchParams.get('state'); await back({ code: CODE, state })
    const lines = await said(); assert.equal(lines.length, 2); assert.ok(lines.every(([b, d]) => b === 1 && !d.includes(CODE) && !d.includes(state))); assert.match(lines[1][1], /واكتمل الربط من الهاتف/)
    await back({ code: CODE, state }); assert.equal((await said()).length, 2, 'the same address again says nothing')
    assert.ok(JSON.stringify((await boss.get('/super-admin/activity')).json.props).includes('بدأ الربط من الهاتف'))
    await w.q("delete from whatsapp_connections where owner_type = 'business'"); meta(true); w.outside.rules.find((r) => r.url === '/610/phone_numbers').answer = { json: { data: [] } }; await back({ code: CODE, state: (await start('coexistence')).searchParams.get('state') }); assert.match((await said()).at(-1)[1], /بقيت خطوة/)
    meta(true); await back({ error: 'access_denied', state: (await start('coexistence')).searchParams.get('state') }); assert.match((await said()).at(-1)[1], /لم يكتمل الربط من الهاتف/)
  })
})

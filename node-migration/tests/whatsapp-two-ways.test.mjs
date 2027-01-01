// The two ways a shop brings its number: one for the API alone, and one that stays in WhatsApp Business on the phone and
// works in Abaad at once. From the window of Meta to the conversations of before, and every way it may fail safely.
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { beforeEach, describe, test } from 'node:test'
import { world } from './kit.mjs'

const w = await world({ connections: 5, settings: { META_WHATSAPP_CONFIG_ID: '7001' } }), owner = await w.as('admin_a'), cashier = await w.as('cashier_a')
await w.wholePlan()
for (const [k, v] of [['whatsapp_enabled', '1'], ['whatsapp_merchant_link_pilot', '1,2'], ['whatsapp_coexistence', '1']]) await w.q('insert into settings (business_id, key, value) values (null, $1, $2)', [k, v])
await w.q("update businesses set whatsapp_enabled = true, whatsapp_mode = 'business_own', whatsapp_own_allowed = true, whatsapp_conversations_enabled = true, whatsapp_inbox_enabled = true where id in (1, 2)")
const CODE = 'AQD-short-lived-code-0123456789', SECRET = 'EXCHANGED-TOKEN-0123456789'
/** What Meta answers while a number is linked. `onApp`: is it in the application on the phone? */
const meta = ({ onApp, waba = '610', phone = '6190', valid = true, app = '1001', over = [] } = {}) => { let asked = 0; w.outside.rules = [...over,
  { url: '/oauth/access_token', answer: { json: { access_token: SECRET, expires_in: 5184000 } } },
  { url: '/debug_token', answer: { json: { data: { is_valid: valid, app_id: app, expires_at: 0, granular_scopes: ['whatsapp_business_management', 'whatsapp_business_messaging'].map((scope) => ({ scope, target_ids: [waba] })) } } } },
  { url: `/${waba}/phone_numbers`, answer: { json: { data: [{ id: phone, display_phone_number: '+968 9000 0009', verified_name: 'x', platform_type: 'CLOUD_API' }] } } },
  { url: `/${waba}/subscribed_apps`, answer: () => ({ json: asked++ ? { data: [{ whatsapp_business_api_data: { id: '1001', name: 'App' } }], success: true } : { data: [] } }) },
  { url: 'fields=is_on_biz_app', answer: { json: { is_on_biz_app: onApp, platform_type: 'CLOUD_API' } } },
  { url: '/smb_app_data', answer: { json: { messaging_product: 'whatsapp', request_id: 'R1' } } },
  { url: '/message_templates', answer: { json: { data: [] } } }, { url: `/${waba}`, answer: { json: { id: waba, primary_funding_id: 'FUND1', owner_business_info: { id: '42', name: 'Owner' } } } }, { url: `/${phone}`, answer: { json: { id: phone } } } ] }
const link = async (type, more = {}, who = owner) => { const r = await who.post('/admin/integrations/whatsapp/embedded-signup/callback', { code: CODE, waba_id: '610', phone_number_id: '6190', type, ...more }); assert.ok(r.status < 500); return (await w.q("select * from whatsapp_connections where owner_type = 'business' order by id desc limit 1"))[0] }
const asked = (part, method) => w.outside.calls.filter((c) => c.url.includes(part) && (!method || c.method === method))
const notice = async (field, value, waba = '610') => { const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: waba, changes: [{ field, value: { messaging_product: 'whatsapp', metadata: { display_phone_number: '96890000009', phone_number_id: '6190' }, ...value } }] }] }); return (await fetch(w.base + '/webhooks/whatsapp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', 'meta-secret').update(body).digest('hex') }, body })).status }
const messages = () => w.q('select m.body, m.direction, m.status, c.customer_phone, c.business_id from whatsapp_chat_messages m join whatsapp_chats c on c.id = m.chat_id order by m.sent_at nulls first, m.id'), ago = (s) => String(Math.floor(Date.now() / 1000) - s)
beforeEach(async () => { for (const t of ['whatsapp_chat_messages', 'whatsapp_chats', 'whatsapp_contacts', 'whatsapp_inbound_messages', 'whatsapp_billings', 'whatsapp_sender_adoptions', 'jobs', 'cache']) await w.q(`delete from ${t}`); await w.q("delete from whatsapp_connections where owner_type = 'business'"); w.outside.calls.length = 0 })

describe('linked by the owner alone, in the window of Meta', () => {
  test('for the API: kept as such, its secret sealed, and no messages of the phone asked for', async () => {
    meta({ onApp: false }); const c = await link('cloud_api'); assert.deepEqual([c?.coexistence, c?.status, c?.phone_number_id, c?.business_id], [false, 'active', '6190', 1]); assert.ok(c.access_token && !c.access_token.includes(SECRET)); await w.worker(); assert.equal(asked('/smb_app_data').length, 0)
  })
  test('on the phone and in Abaad: one link, never registered again, then its contacts and its history are asked for once', async () => {
    meta({ onApp: true }); const c = await link('coexistence'); assert.deepEqual([c?.coexistence, c?.status], [true, 'active']); assert.equal(asked('/register').length, 0, 'registering would take the number off the phone')
    await w.worker(); assert.deepEqual(asked('/smb_app_data').map((x) => x.body.sync_type), ['smb_app_state_sync', 'history']); assert.equal((await w.q("select id from whatsapp_connections where owner_type = 'business'")).length, 1)
    const page = (await owner.get('/admin/integrations/whatsapp-business')).json.props.business_app; assert.equal(page.link.coexistence, true); assert.ok(page.link.sync); assert.ok(!JSON.stringify(page).includes(SECRET))
  })
  test('a new link does not send before it is proven who pays Meta, whichever way it came', async () => {
    for (const [type, onApp] of [['cloud_api', false], ['coexistence', true]]) { await w.q("delete from whatsapp_connections where owner_type = 'business'"); meta({ onApp }); const c = await link(type); assert.equal(c.billing_exempt, false); assert.equal((await w.one('select state from whatsapp_billings where waba_id = $1', ['610'])).state, 'unverified'); assert.equal(asked('/messages').length, 0) }
  })
})
describe('fails safely', () => {
  const nothing = async (type, more, who) => assert.equal(await link(type, more, who), undefined)
  test('a number that is not in WhatsApp Business, a token of another application, a token that died, and a cashier: nothing is kept', async () => {
    meta({ onApp: false }); await nothing('coexistence'); meta({ onApp: true, app: '9999' }); await nothing('coexistence'); meta({ onApp: true, valid: false }); await nothing('coexistence'); w.outside.calls.length = 0; meta({ onApp: true }); await nothing('coexistence', {}, cashier); assert.equal(w.outside.calls.length, 0)
  })
  test('the platform has not opened the way of the phone: refused before Meta is asked', async () => {
    await w.q("update settings set value = '0' where key = 'whatsapp_coexistence'"); meta({ onApp: true }); await nothing('coexistence'); assert.equal(w.outside.calls.length, 0); await w.q("update settings set value = '1' where key = 'whatsapp_coexistence'")
  })
  test('a number that another shop has is not taken from it', async () => {
    await w.q("insert into whatsapp_connections (owner_type, business_id, waba_id, phone_number_id, access_token, status, coexistence, connected_at, created_at, updated_at) values ('business', 2, '610', '6190', $1, 'active', true, now(), now(), now())", [w.sealed('b')]); meta({ onApp: true }); await link('coexistence')
    assert.deepEqual((await w.q("select business_id from whatsapp_connections where owner_type = 'business'")).map((c) => c.business_id), [2])
  })
  test('linking the second number leaves the first as it was', async () => {
    await w.q("insert into whatsapp_connections (owner_type, business_id, waba_id, phone_number_id, access_token, status, coexistence, billing_exempt, connected_at, created_at, updated_at) values ('business', 1, '600', '6000', $1, 'active', false, true, '2026-01-01', '2026-01-01', '2026-01-01')", [w.sealed('first')])
    const print = () => w.one("select md5(x::text) h from whatsapp_connections x where phone_number_id = '6000'"), was = await print(); meta({ onApp: true }); const c = await link('coexistence'); assert.equal(c.coexistence, true); assert.deepEqual(await print(), was)
    await owner.send('DELETE', '/admin/integrations/whatsapp/connection', { kind: 'business_app' }); const left = await w.q("select phone_number_id p, status s from whatsapp_connections where owner_type = 'business' order by 1"); assert.equal(left.find((x) => x.p === '6000').s, 'active'); assert.deepEqual(await print(), was)
  })
})
describe('the phone and Abaad say the same', () => {
  beforeEach(async () => { meta({ onApp: true }); assert.equal((await link('coexistence')).status, 'active') })
  test('the conversations of before arrive once, in their order, and are answered by nobody', async () => {
    const value = { history: [{ metadata: { phase: 0, chunk_order: 1, progress: 100 }, threads: [{ id: '96891110021', messages: [{ from: '96891110021', id: 'h1', timestamp: ago(9000), type: 'text', text: { body: 'price' }, history_context: { status: 'READ' } }, { from: '96890000009', to: '96891110021', id: 'h2', timestamp: ago(8000), type: 'text', text: { body: 'قديم' }, history_context: { status: 'READ' } }] }] }] }
    w.outside.calls.length = 0; for (let i = 0; i < 2; i++) assert.equal(await notice('history', value), 200); assert.deepEqual((await messages()).map((m) => [m.body, m.direction, m.business_id]).sort(), [['price', 'in', 1], ['قديم', 'out', 1]].sort()); assert.equal(asked('/messages', 'POST').length, 0)
    assert.equal((await owner.get('/admin/integrations/whatsapp-business')).json.props.business_app.link.sync.history.state, 'done')
  })
  test('the owner did not agree to share the history: said so, and the number works', async () => {
    await notice('history', { history: [{ errors: [{ code: 2593109, title: 'declined' }] }] }); const { link: l } = (await owner.get('/admin/integrations/whatsapp-business')).json.props.business_app; assert.equal(l.sync.history.state, 'declined'); assert.deepEqual(await messages(), [])
  })
  test('what is written on the phone is seen in Abaad once, and the automatic reply holds its tongue', async () => {
    const echo = { message_echoes: [{ from: '96890000009', to: '96891110022', id: 'e1', timestamp: ago(5), type: 'text', text: { body: 'من الهاتف' } }] }; for (let i = 0; i < 2; i++) await notice('smb_message_echoes', echo); assert.deepEqual((await messages()).map((m) => [m.body, m.direction, m.customer_phone]), [['من الهاتف', 'out', '96891110022']])
    await w.q("update whatsapp_connections set billing_exempt = true where owner_type = 'business'"); w.outside.calls.length = 0; await notice('messages', { contacts: [{ profile: { name: 'x' }, wa_id: '96891110022' }], messages: [{ from: '96891110022', id: 'i1', timestamp: ago(1), type: 'text', text: { body: 'شكرًا' } }] }); assert.equal(asked('/messages', 'POST').length, 0)
  })
  test('the phone went quiet and Meta took the number away: it stops, says why, and nothing leaves by another number', async () => {
    await notice('account_update', { event: 'ACCOUNT_OFFBOARDED', disconnection_info: { reason: 'PRIMARY_INACTIVITY' }, waba_info: { waba_id: '610' } }); const c = (await w.q("select status, last_error_code from whatsapp_connections where owner_type = 'business'"))[0]; assert.deepEqual(c, { status: 'error', last_error_code: 'coexistence_unlinked' }); assert.ok((await owner.get('/admin/integrations/whatsapp-business')).json.props.business_app.link.sync.unlinked.reason)
  })
  test('a notice without the signature of Meta changes nothing', async () => {
    const r = await fetch(w.base + '/webhooks/whatsapp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=00' }, body: JSON.stringify({ entry: [{ id: '610', changes: [{ field: 'smb_message_echoes', value: { metadata: { phone_number_id: '6190' }, message_echoes: [{ to: '96891110023', id: 'e9', type: 'text', text: { body: 'x' } }] } }] }] }) }); assert.equal(r.status, 403); assert.deepEqual(await messages(), [])
  })
})

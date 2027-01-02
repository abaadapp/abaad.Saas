// A WhatsApp campaign set for an hour leaves at that hour of the shops. What the screen sends is the moment at Greenwich.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { world } from './kit.mjs'

const w = await world({ connections: 5 }), owner = await w.as('admin_a'); await w.wholePlan()
for (const [k, v] of [['whatsapp_enabled', '1'], ['whatsapp_campaigns', 'all']]) await w.q('insert into settings (business_id, key, value) values (null, $1, $2)', [k, v])
await w.q("update businesses set whatsapp_enabled = true, whatsapp_mode = 'business_own', whatsapp_own_allowed = true where id = 1")
const { id } = await w.one("insert into whatsapp_campaign_templates (business_id, waba_id, meta_name, title, language, body, status, created_at, updated_at) values (1, '601', 'eid', 'eid', 'ar', 'x', 'APPROVED', now(), now()) returning id")
await w.q("insert into whatsapp_connections (owner_type, business_id, waba_id, phone_number_id, display_phone_number, access_token, status, supports_inbox, billing_exempt, connected_at, created_at, updated_at) values ('business', 1, '601', '6101', '+968 6000 0001', $1, 'active', true, true, now(), now(), now())", [w.sealed('wa-1')])
await w.q('update customers set phone = null, contact_phone = null where business_id = 1'); await w.q("insert into customers (business_id, name, phone, created_at, updated_at) values (1, 'x', '96892220000', now(), now())")
w.outside.rules = [{ url: '/messages', answer: { json: { messages: [{ id: 'wamid.1' }] } } }, { url: '', answer: { json: {} } }]

test('two o’clock in Muscat, sent as 10:00Z: nothing leaves at 10:01 or 13:59, and it leaves at 14:00', async () => {
  const day = new Date(Date.now() + 2 * 86400e3 + 4 * 3600e3).toISOString().slice(0, 10)
  await owner.post('/admin/marketing/whatsapp/campaigns', { name: 'c', template_id: id, confirm_count: 1, consent: true, audience: { segment: 'all', quiet_days: 0 }, scheduled_at: `${day}T10:00:00.000Z` })
  assert.equal((await w.one('select scheduled_at::text at from whatsapp_campaigns')).at, `${day} 14:00:00`)
  const run = async (hour) => { const r = await w.command(`${day} ${hour}:00`, 'whatsapp:run-campaigns'); assert.equal(r.code, 0, r.out); return w.outside.calls.filter((c) => c.method === 'POST' && c.url.endsWith('/messages')).length }
  assert.equal(await run('10:01'), 0); assert.equal(await run('13:59'), 0); assert.equal(await run('14:00'), 1)
})

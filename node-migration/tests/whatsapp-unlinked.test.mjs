// The link is cut, by the owner here or on the phone: nothing leaves by itself any more, not from another number either, and what
// happened meanwhile is not sent when it is linked again.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { w, owner, link, sent, sweep, published, runs, customer, fromSite, writes, signed } from './flows-kit.mjs'

const cut = (kind) => owner.send('DELETE', '/admin/integrations/whatsapp/connect', { kind }).then(async (r) => { const [c] = await w.q("select status, access_token from whatsapp_connections where owner_type = 'business' and coexistence = $1 order by id desc limit 1", [kind === 'business_app']); return { r, c } })
const only = async (kind) => { await w.q("delete from whatsapp_connections where owner_type = 'business'"); await link(kind) }

test('cut by the owner: an event, a delayed message and a reply to who writes, none leaves, and not from Abaad’s number', async () => {
  await only('business_app'); await published({}); await published({ name: 'لاحقًا', timing: { delay_minutes: 30 }, body_ar: 'شكرًا {الاسم} لك كثيرًا.', body_en: '' })
  await fromSite(await customer({ phone: '96891110051' })); await sweep(); const before = sent().length; assert.equal(before, 1)
  const { r, c } = await cut('business_app'); assert.ok(r.status < 400, String(r.status)); assert.notEqual(c?.status, 'active', JSON.stringify(c))
  await fromSite(await customer({ phone: '96891110052' })); await sweep(1); await sweep(31); await writes('business_app', '96891110053', 'مرحبا'); await sweep(32); assert.equal(sent().length, before)
  assert.deepEqual([...new Set((await runs()).filter((x) => x.status !== 'sent').map((x) => `${x.status} ${x.reason}`))], ['skipped no_connection'])
  // Linked again: what happened while it was cut stays unsent
  await only('business_app'); await sweep(33); await sweep(34); assert.equal(sent().length, before)
})
test('cut on the phone or at Meta: the same', async () => {
  await only('business_app'); await published({}); const s = await signed({ id: '602', changes: [{ field: 'account_update', value: { event: 'PARTNER_REMOVED', waba_info: { waba_id: '602', owner_business_id: '42' } } }] }); assert.equal(s, 200)
  await fromSite(await customer({ phone: '96891110054' })); await sweep(); await writes('business_app', '96891110055', 'مرحبا'); await sweep(1)
  assert.equal(sent().length, 0); assert.deepEqual((await runs()).map((x) => [x.status, x.reason]), [['skipped', 'connection_unusable']])
})

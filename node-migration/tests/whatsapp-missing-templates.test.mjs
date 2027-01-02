// A linked shop gets the templates it lacks by itself: each once, only in its own account, and a line that fell is not a refusal.
import assert from 'node:assert/strict'
import { test, describe } from 'node:test'
import { w, WABA, at, link, status, sent, forms } from './flows-kit.mjs'
import { view, hour, row, falls, says, mapping, sound } from './flows-templates-kit.mjs'

describe('a linked shop gets what it lacks, by itself', () => {
  const names = () => forms().map((c) => `${c.body.name}|${c.body.language}`), EVENTS = ['order_confirmed', 'order_ready', 'order_out_for_delivery', 'order_delivered', 'invoice_due_soon', 'invoice_overdue', 'invoice_paid']
  /** Meta that remembers: what is asked for is there at the next reading */
  const account = (...had) => { const data = [...had]; w.outside.rules.unshift({ url: '/uploads', answer: { json: { id: 'upload:1' } } }, { url: '/upload:1', answer: { json: { h: 'handle' } } }, { url: '/message_templates', answer: ({ body }) => { if (!body?.name) return { json: { data } }; data.push({ ...row(body.name, body.language, 'PENDING'), components: body.components }); return { json: { id: body.name, status: 'PENDING', category: body.category } } } }); return data }
  const open = (on = true) => w.q('update businesses set whatsapp_enabled = $1 where id = 1', [on])
  test('linked long ago, with no row and no template: each once in both languages; approved, it is tied to its event; asked again, nothing leaves', async () => {
    await w.q('delete from whatsapp_template_mappings where business_id = 1'); const data = account(row('abaad_order_ready', 'ar')); await hour()
    assert.deepEqual(names().sort(), EVENTS.flatMap((e) => ['ar', 'en'].map((l) => `abaad_${e}|${l}`)).filter((n) => n !== 'abaad_order_ready|ar').sort()); assert.ok(forms().every((c) => c.url.includes(`/${WABA.api}/`)))
    assert.deepEqual([(await mapping('order_ready')).meta_status, (await mapping('order_confirmed')).meta_status], ['APPROVED', 'PENDING']); const n = forms().length; await hour(); assert.equal(forms().length, n)
    await says('abaad_order_confirmed', 'ar', 'APPROVED'); assert.equal((await mapping('order_confirmed')).meta_status, 'APPROVED')
    assert.equal(await mapping('invoice_paid'), null); await says('abaad_invoice_paid', 'en', 'APPROVED'); assert.equal(await mapping('invoice_paid'), null, 'the language of the shop first'); await says('abaad_invoice_paid', 'ar', 'APPROVED'); assert.equal((await mapping('invoice_paid')).meta_status, 'APPROVED')
    assert.equal(sent().length, 0); assert.ok(data.length > 1)
  })
  test('refused, paused or disabled at Meta is there: not asked for again; nor is a text of her own changed', async () => {
    account(...EVENTS.flatMap((e, i) => ['ar', 'en'].map((l) => row('abaad_' + e, l, ['APPROVED', 'REJECTED', 'PAUSED', 'DISABLED'][i % 4])))); await hour(); assert.equal(forms().length, 0)
  })
  test('the line fell in the middle: what left stays, the rest leaves at the next hour', async () => {
    const data = account(); let k = 0; w.outside.rules.unshift({ url: '/message_templates', answer: ({ body }) => (!body?.name ? { json: { data } } : ++k > 3 ? { status: 429, json: { error: { code: 4, message: 'slow' } } } : (data.push(row(body.name, body.language, 'PENDING')), { json: { id: '1', status: 'PENDING', category: 'UTILITY' } })) })
    await hour(); assert.equal(data.length, 3); w.outside.rules.shift(); await hour(); assert.equal(new Set(data.map((t) => t.name + t.language)).size, 14); assert.equal(data.length, 14)
  })
  for (const [what, answer] of [['Meta is unwell', { status: 503, json: { error: { code: 2, message: 'Service temporarily unavailable' } } }], ['a bare 502', { status: 502, json: {} }], ['the key expired', { status: 401, json: { error: { code: 190, message: 'expired' } } }]]) test(`${what} while they are sent: none is called refused, and they leave when she is back`, async () => {
    w.outside.rules.unshift({ url: '/message_templates', answer: ({ body }) => (body?.name ? answer : { json: { data: [] } }) }); await hour(); assert.equal(forms().length, 1, 'it stops at the first'); const v = await view(); assert.ok(v.notices.events.flatMap((e) => e.languages).every((l) => l.status !== 'REFUSED'))
    w.outside.rules.shift(); const data = account(); await hour(); assert.equal(data.length, 14)
  })
  test('an account the number left, a key of another application, an account of a partner: not written in', async () => {
    account(); for (const bad of [{ phone: null }, { app: '999' }, { type: 'ON_BEHALF_OF' }]) { sound(bad); await hour(); assert.equal(forms().length, 0, JSON.stringify(bad)) }
    sound(); await hour(); assert.equal(forms().length, 14)
  })
  test('the owner of the account: a key not allowed to read it does not hold a sound shop back; Meta unwell at that moment does, until she answers', async () => {
    account(); const reads = (answer) => { sound(); w.outside.rules.unshift({ url: `/${WABA.api}?`, answer }) }
    for (const bad of [{ status: 502, json: {} }, { status: 400, json: { error: { code: 613, message: 'slow' } } }]) { reads(bad); await hour(); assert.equal(forms().length, 0, JSON.stringify(bad)) }
    reads({ status: 403, json: { error: { code: 200, message: 'Permissions error' } } }); await hour(); assert.equal(forms().length, 14)
  })
  test('linked by the merchant’s own application: the sample of the invoice goes up by that application', async () => {
    await w.q("update whatsapp_connections set link_type = 'own_app', token_app_id = '777888', app_secret = $1 where business_id = 1", [w.sealed('their-secret')]); account(); sound({ app: '777888' }); await hour()
    const up = w.outside.calls.filter((c) => c.url.includes('/uploads')); assert.ok(up.length); assert.ok(up.every((c) => c.url.includes('/777888/uploads'))); assert.ok(names().includes('abaad_invoice_paid|ar'))
  })
  test('an event turned off in its row, or with a template chosen for it, is left as it is', async () => {
    await w.q("update whatsapp_template_mappings set enabled = false where business_id = 1 and event_type = 'order_ready'"); await w.q("update whatsapp_template_mappings set template_name = 'my_own' where business_id = 1 and event_type = 'order_confirmed'"); account(row('my_own', 'ar')); await hour()
    assert.ok(!names().some((n) => /order_ready|order_confirmed/.test(n))); assert.ok(names().length); assert.deepEqual([(await mapping('order_confirmed')).template_name, (await mapping('order_confirmed')).meta_status], ['my_own', 'APPROVED'])
  })
  test('a shop without the feature, an unreadable account, a second number that sends no notices, the account of Abaad: nothing is asked for', async () => {
    account(); await open(false); await hour(); assert.equal(forms().length, 0); await open()
    falls(); await hour(); assert.equal(forms().length, 0); w.outside.rules.shift()
    await w.q("update whatsapp_connections set waba_id = '9000' where business_id = 1"); await hour(); assert.equal(forms().length, 0); await w.q("update whatsapp_connections set waba_id = '601' where business_id = 1")
    await link('business_app'); await w.q("insert into settings (business_id, key, value) values (1, 'whatsapp_number_notifications', 'api')"); await hour(); assert.ok(forms().length); assert.ok(forms().every((c) => c.url.includes(`/${WABA.api}/`))); await w.q("delete from settings where key = 'whatsapp_number_notifications'")
  })
})

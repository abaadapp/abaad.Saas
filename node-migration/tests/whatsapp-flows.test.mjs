// What a shop's own events send on WhatsApp: found after the fact, sent once, from the shop's own number of either kind,
// and never past the lock on who pays Meta.
import assert from 'node:assert/strict'
import { beforeEach, describe, test } from 'node:test'
import { w, WABA, owner, at, link, NUMBER, next, writes, status, sent, forms, sweep, errors, save, published, runs, customer, fromSite, onBoard, move, invoice } from './flows-kit.mjs'

for (const kind of ['api', 'business_app']) describe(`the number is ${kind === 'api' ? 'for the API alone' : 'on the phone and in Abaad at once'}: the same powers`, () => {
  beforeEach(async () => { if (kind === 'business_app') { await w.q("delete from whatsapp_connections where owner_type = 'business'"); await link(kind) } })

  test('an order of the website: one message by an approved form, in the customer’s language, and never twice', async () => {
    const f = await published({}); assert.deepEqual(forms().map((c) => [c.url.includes(`/${WABA[kind]}/`), c.body.language, c.body.category]), [[true, 'ar', 'UTILITY'], [true, 'en_US', 'UTILITY']])
    assert.deepEqual(forms()[0].body.components, [{ type: 'BODY', text: 'أهلًا {{1}}، طلبك {{2}} وصلنا.', example: { body_text: [['سارة', '1024']] } }])
    const ar = await fromSite(await customer({ phone: '96891110001' })), en = await fromSite(await customer({ phone: '96891110002', name: 'Sara', language: 'en' }))
    assert.equal((await w.command(at(), 'whatsapp:run-flows')).code, 0); await sweep(); await sweep(1)
    assert.deepEqual(sent().map((c) => [c.url.includes(`/${NUMBER[kind]}/`), c.auth, c.body.to, c.body.template.language.code, c.body.template.components[0].parameters.map((p) => p.text)]), [
      [true, `Bearer token-1-${kind}`, '96891110001', 'ar', ['سارة', ar.number]], [true, `Bearer token-1-${kind}`, '96891110002', 'en_US', ['Sara', en.number]]])
    assert.deepEqual((await runs()).map((r) => [r.flow_id, r.status, r.via, r.body]), [[f.id, 'sent', 'template', `أهلًا سارة، طلبك ${ar.number} وصلنا.`], [f.id, 'sent', 'template', `Hi Sara, we have your order ${en.number} now.`]])
  })
  test('the board: each step its own message, a step taken twice one message, and what stood there before says nothing', async () => {
    const old = await onBoard(await customer()); await move(old, 'جاهز')
    await published({ event: 'board_status', conditions: { statuses: ['جاهز', 'خرج للتوصيل'] }, body_ar: 'طلبك {رقم_الطلب} الآن {الحالة} لدينا.', body_en: '' }); await sweep(); assert.equal(sent().length, 0, 'an order that was ready before the automation')
    const o = await onBoard(await customer()); await sweep(); assert.equal(sent().length, 0)
    await move(o, 'جاهز'); await sweep(); await move(o, 'قيد التجهيز'); await sweep(); await move(o, 'جاهز'); await sweep(); await move(o, 'خرج للتوصيل'); await sweep()
    assert.deepEqual(sent().map((c) => c.body.template.components[0].parameters.map((p) => p.text)), [[o.number, 'جاهز'], [o.number, 'خرج للتوصيل']])
  })
  test('an invoice, its payment link, and the payment: each says the truth of its own amount', async () => {
    for (const [event, body_ar] of [['invoice_issued', 'فاتورتك {رقم_الفاتورة} بقيمة {الإجمالي} هنا {رابط_الفاتورة} شكرًا.'], ['payment_link_created', 'ادفع {المبلغ} من {رابط_الدفع} شكرًا.'], ['payment_received', 'استلمنا {المبلغ} للفاتورة {رقم_الفاتورة} شكرًا.']]) await published({ event, body_ar, body_en: '' })
    const who = await customer(), i = await invoice(who)
    await w.q("insert into customer_payment_links (business_id, customer_id, customer_invoice_id, reference, short_url, amount, currency, status, meta, expires_at, created_at, updated_at) values (1, $1, $2, 'l' || $5::text, 'https://pay.test/1', 1.25, 'OMR', 'pending', '{}', $3, $4, $4)", [who, i.id, at(600), at(), next()])
    await owner.post('/admin/customer-payments', { customer_id: who, amount: '1.100', method: 'نقدي', customer_invoice_id: i.id, request_key: 'k' + next() }); await sweep()
    const said = sent().map((c) => c.body.template.components[0].parameters.map((p) => p.text)).sort((a, b) => b.length - a.length)
    assert.equal(said.length, 3); assert.deepEqual(said[0].slice(0, 2), [i.number, `${Number(i.total).toFixed(3)} ر.ع`]); assert.match(said[0][2], /^http/)
    assert.deepEqual(said.slice(1).sort(), [['1.100 ر.ع', i.number], ['1.250 ر.ع', 'https://pay.test/1']]); await w.sound()
  })
  test('inside the 24 hours after the customer wrote: free words, and it is seen in the conversation', async () => {
    await published({}); await writes(kind, '96891110003', 'مرحبا'); w.outside.calls.length = 0
    const o = await fromSite(await customer({ phone: '96891110003' })); await sweep()
    assert.deepEqual(sent().map((c) => [c.body.type, c.body.text?.body]), [['text', `أهلًا سارة، طلبك ${o.number} وصلنا.`]])
    assert.equal((await w.q("select sender_name from whatsapp_chat_messages where direction = 'out' and body like '%وصلنا%'"))[0]?.sender_name, 'أتمتة · أتمتة')
  })
  test('delivered and read are written from the notices of Meta, in any order, and only by the number that sent it', async () => {
    await published({}); await fromSite(await customer()); await sweep(); const { wamid } = (await runs())[0], state = async () => (await runs())[0].status
    await link(kind === 'api' ? 'business_app' : 'api'); await status(kind === 'api' ? 'business_app' : 'api', wamid, 'read'); assert.equal(await state(), 'sent')
    await status(kind, wamid, 'read'); await status(kind, wamid, 'delivered'); assert.equal(await state(), 'read'); assert.ok((await runs())[0].delivered_at)
  })
  test('the lock on who pays Meta: not proven, nothing leaves, neither by this number nor by the platform’s', async () => {
    await published({}); await w.q("update whatsapp_connections set billing_exempt = false where owner_type = 'business'"); await fromSite(await customer()); await sweep()
    assert.equal(sent().length, 0); assert.equal((await runs())[0].status, 'skipped')
    const again = await save({ name: 'ثانية' }); assert.equal(again.row.name, 'أتمتة', 'published on a number that may not send'); assert.ok(again.errors.publish)
  })
})

describe('whose number, whose money', () => {
  test('the shop chose one of its two numbers, and that one is gone: silence, not the other number', async () => {
    await link('business_app'); await published({ line: 'business_app' }); await fromSite(await customer()); await sweep(); assert.ok(sent()[0].url.includes(NUMBER.business_app)); assert.equal(sent().length, 1)
    await w.q("update whatsapp_connections set status = 'inactive' where phone_number_id = $1", [NUMBER.business_app]); await fromSite(await customer()); await sweep(); assert.equal(sent().length, 1); assert.equal((await runs())[1].reason, 'no_connection')
  })
  test('a shop that sends from Abaad’s shared number has no automation of events: it cannot be published', async () => {
    await w.q("update businesses set whatsapp_mode = 'abaad_shared' where id = 1"); const { row, errors: e } = await save({}); await w.q("update businesses set whatsapp_mode = 'business_own' where id = 1")
    assert.equal(row, undefined); assert.ok(e.publish); assert.equal(w.outside.calls.length, 0)
  })
  test('Meta refuses for money: it is said, the lock is told, and the next customer is not tried', async () => {
    await w.q("update whatsapp_connections set billing_exempt = false where owner_type = 'business'"); await w.q("insert into whatsapp_billings (business_id, waba_id, state, proven_at, created_at, updated_at) values (1, '601', 'proven', now(), now(), now())")
    const { row } = await save({}); if (row?.status !== 'published') return assert.fail(JSON.stringify(await w.q('select state, code from whatsapp_billings')))
    w.outside.rules.unshift({ url: '/messages', answer: { status: 400, json: { error: { code: 131042, message: 'payment issue' } } } }); await fromSite(await customer()); await fromSite(await customer()); await sweep()
    assert.equal(sent().length, 1); assert.deepEqual((await runs()).map((r) => r.status), ['failed', 'skipped']); assert.ok(!sent().some((c) => c.url.includes('PLATFORM')))
  })
})
test('the money and the stock are as they were', () => w.sound())

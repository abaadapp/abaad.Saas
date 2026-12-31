// What an automation of events does not send, and why: what is old, late, cancelled, told already, not approved or not wanted.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { w, go, owner, URL_, plus, at, answers, signed, writes, status, sent, forms, sweep, flow, save, published, runs, customer, fromSite, onBoard, move, link, next, neighbour } from './flows-kit.mjs'

describe('what is not sent', () => {
  test('nothing of before the publishing, nothing while paused, and nothing of it after the restart', async () => {
    await fromSite(await customer()); await w.q('update orders set created_at = $1 where channel = $2', [at(-5), 'website']); const f = await published({}); await sweep(); assert.equal(sent().length, 0)
    await owner.post(`${URL_}/${f.id}/status`, { status: 'paused' }); const o = await fromSite(await customer()); await w.q('update orders set created_at = $1 where id = $2', [at(-2), o.id]); await sweep()
    await owner.post(`${URL_}/${f.id}/status`, { status: 'published' }); await sweep(); assert.equal(sent().length, 0); await fromSite(await customer()); await sweep(); assert.equal(sent().length, 1)
  })
  test('later means later, and an order cancelled meanwhile says nothing', async () => {
    await published({ timing: { delay_minutes: 30 } }); const a = await fromSite(await customer()), b = await fromSite(await customer()); await sweep(); assert.equal(sent().length, 0)
    await w.q("update orders set status = 'ملغي' where id = $1", [a.id]); await sweep(31); assert.deepEqual(sent().map((c) => c.body.template.components[0].parameters[1].text), [b.number]); assert.equal((await runs())[0].reason, 'cancelled')
  })
  test('the schedule slept for hours: what is late stays unsent', async () => { await published({}); await fromSite(await customer()); await w.q("update whatsapp_connections set status = 'active'"); await w.q("insert into whatsapp_flow_runs (business_id, flow_id, flow_name, event, source_key, recipient_phone, status, due_at) select 1, id, 'x', 'website_order', 'order:0:new', '96891110009', 'waiting', $1 from whatsapp_flows", [at(-180)]); await sweep(); assert.deepEqual((await runs()).map((r) => r.reason), ['too_late', null]) })
  test('changed, or paused and started again, while a message waited: the waiting one belongs to what was there before, and stays unsent', async () => {
    const f = await published({ timing: { delay_minutes: 30 } }); await fromSite(await customer()); await sweep(); assert.equal((await runs())[0].status, 'waiting'); await owner.put(`${URL_}/${f.id}`, flow({ event: 'payment_received', body_ar: 'استلمنا {المبلغ} شكرًا.', body_en: '' })); await sweep(31)
    const g = await published({ timing: { delay_minutes: 30 } }); await fromSite(await customer()); await sweep(); for (const to of ['paused', 'published']) await owner.post(`${URL_}/${g.id}/status`, { status: to }); await sweep(31); assert.equal(sent().length, 0); assert.deepEqual([...new Set((await runs()).map((r) => r.reason))], ['flow_stopped'])
  })
  test('delivered while nobody watched the board: not told days later because the order was touched for something else', async () => {
    const f = await published({ event: 'board_status', conditions: { statuses: ['تم التسليم'] }, body_ar: 'وصل طلبك {رقم_الطلب} إليك.', body_en: '' }), home = async (x) => { for (const to of ['جاهز', 'خرج للتوصيل', 'تم التسليم']) await move(x, to) }, o = await onBoard(await customer()); await sweep(); await owner.post(`${URL_}/${f.id}/status`, { status: 'paused' })
    await home(o); await w.q('update orders set updated_at = $1 where id = $2', [at(-3000), o.id]); await owner.post(`${URL_}/${f.id}/status`, { status: 'published' }); await w.q('update orders set updated_at = $1 where id = $2', [at(), o.id]); await sweep(); assert.equal(sent().length, 0)
    const b = await onBoard(await customer()); await sweep(); await w.q("update whatsapp_flow_marks set updated_at = $1 where kind = 'seen'", [at(-300)]); await home(b); await sweep(); assert.equal(sent().length, 0, 'after an absence the board is read in silence'); const c = await onBoard(await customer()); await sweep(); await home(c); await sweep(); assert.equal(sent().length, 1)
  })
  test('an order made in the conversation sends its own link and its own thanks: not sent again', async () => {
    await published({ event: 'payment_link_created', body_ar: 'ادفع {المبلغ} الآن شكرًا.', body_en: '' }); const who = await customer(), chat = (await w.one("insert into whatsapp_chats (business_id, phone_number_id, source_mode, customer_phone, created_at, updated_at) values (1, '6101', 'business_own', '96891110099', now(), now()) returning id")).id
    const l = (await w.one("insert into customer_payment_links (business_id, customer_id, reference, short_url, amount, currency, status, meta, created_at, updated_at) values (1, $1, 'chat' || $2::text, 'https://pay.test/2', 1, 'OMR', 'pending', '{}', $3, $3) returning id", [who, next(), at()])).id
    await w.q(`do $$ begin set local session_replication_role = replica; insert into whatsapp_order_sessions (business_id, chat_id, customer_phone, state, payment_link_id, created_at, updated_at) values (1, ${chat}, '96891110099', 'x', ${l}, now(), now()); end $$`); await sweep(); assert.equal(sent().length, 0); assert.equal((await runs())[0].reason, 'already_notified')
  })
  test('what happened first is told first, whatever order the database gives', async () => {
    await published({}); const [a, b, c] = [await fromSite(await customer()), await fromSite(await customer()), await fromSite(await customer())]
    // The rows are written again from the last to the first: read without an order, they come out so
    await w.q('update orders set created_at = $1 where id = $2', [at(2), a.id]); for (const o of [c, b]) await w.q('update orders set notes = $1 where id = $2', ['x', o.id]); await sweep(3)
    assert.deepEqual(sent().map((m) => m.body.template.components[0].parameters[1].text), [b.number, c.number, a.number])
  })
  test('one shop with a crowd does not hold the others', async () => {
    await link('api', 2); const mine = await published({}), theirs = (await save({}, neighbour)).row; assert.equal(theirs.business_id, 2); const row = (f, i, when) => w.q("insert into whatsapp_flow_runs (business_id, flow_id, flow_name, event, source_key, recipient_phone, facts, status, due_at, created_at) values ($1, $2, 'x', 'website_order', $3, '96891110098', '{\"ref\":\"none\",\"id\":0,\"values\":{\"order_number\":\"1\"},\"expect\":{}}', 'waiting', $4, now() + interval '5 hours')", [f.business_id, f.id, 'k' + i, when])
    for (let i = 0; i < 45; i++) await row(mine, i, at(-20)); await row(theirs, 1, at(-1)); await sweep(); const by = await w.q('select business_id b, count(*)::int n from whatsapp_flow_runs where status = $1 group by 1 order by 1', ['sent']); assert.deepEqual(by, [{ b: 1, n: 40 }, { b: 2, n: 1 }]); await sweep(); assert.equal(sent().length, 46)
  })
  test('the conditions: branch, amount, delivery and language are all asked', async () => {
    await published({ conditions: { min_total: 100 } }); await fromSite(await customer()); await sweep(); assert.deepEqual(await runs(), []); await w.q("update orders set created_at = created_at - interval '1 minute'")
    await published({ conditions: { min_total: 1, fulfillment: 'delivery', branches: [1], language: 'ar', payment: 'paid' } }); await fromSite(await customer()); await fromSite(await customer({ language: 'en' })); await sweep(); assert.equal(sent().length, 1)
  })
  test('the ready notice of the system already told the customer: not told twice', async () => {
    await published({ event: 'board_status', conditions: { statuses: ['جاهز'] }, body_ar: 'طلبك {رقم_الطلب} جاهز لدينا.', body_en: '' }); const o = await onBoard(await customer()); await sweep()
    await w.q("insert into whatsapp_messages (business_id, order_id, source_mode, event_type, dedupe_key, status, created_at, updated_at) values (1, $1, 'business_own', 'order_ready', 'k', 'sent', now(), now())", [o.id]); await move(o, 'جاهز'); await sweep(); assert.equal(sent().length, 0); assert.equal((await runs())[0].reason, 'already_notified')
  })
  test('a form that Meta has not approved does not leave; the notice of its approval opens it', async () => {
    answers('PENDING'); const f = await published({ body_en: '' }); await fromSite(await customer()); await sweep(); assert.equal(sent().length, 0); assert.equal((await runs())[0].reason, 'template_pending')
    const { name } = f.templates.ar, says = (waba, event) => signed({ id: waba, changes: [{ field: 'message_template_status_update', value: { event, message_template_name: name, message_template_language: 'ar' } }] })
    await says('999', 'APPROVED'); await fromSite(await customer()); await sweep(); assert.equal(sent().length, 0, 'another account’s notice opened it')
    await says('601', 'APPROVED'); await fromSite(await customer()); await sweep(); assert.equal(sent().length, 1)
  })
  test('the text was changed: a new form is asked for, and the approved one is not sent with other words', async () => {
    const f = await published({ body_en: '' }); await owner.put(`${URL_}/${f.id}`, flow({ body_ar: 'أهلًا {الاسم}، نص آخر لدينا.', body_en: '' })); const now_ = await w.one('select templates from whatsapp_flows'); assert.notEqual(now_.templates.ar.name, f.templates.ar.name); assert.equal(forms().length, 2)
    await owner.put(`${URL_}/${f.id}`, flow({ name: 'اسم آخر', body_ar: 'أهلًا {الاسم}، نص آخر لدينا.', body_en: '' })); assert.equal(forms().length, 2, 'asked again for the same words')
  })
  test('the network fell in the middle: failed and not sent again; Meta said slower: sent later, once', async () => {
    await published({}); w.outside.rules.unshift({ url: '/messages', answer: { down: true } }); await fromSite(await customer()); await sweep(); w.outside.rules.shift(); await sweep(6); assert.equal((await runs())[0].reason, 'network_error'); assert.equal((await runs())[0].status, 'failed')
    w.outside.calls.length = 0; w.outside.rules.unshift({ url: '/messages', answer: { status: 429, json: { error: { code: 130429, message: 'slow' } } } }); await fromSite(await customer()); await sweep(); w.outside.rules.shift(); assert.equal((await runs())[1].status, 'waiting'); await sweep(6); await sweep(12); assert.equal((await runs())[1].status, 'sent'); assert.equal(sent().length, 2)
  })
  test('ten failures in a row: it stops by itself and says so', async () => {
    const f = await published({}); w.outside.rules.unshift({ url: '/messages', answer: { status: 400, json: { error: { code: 131026, message: 'x' } } } }); for (let i = 0; i < 11; i++) await fromSite(await customer()); await sweep()
    assert.equal(sent().length, 10); const v = (await owner.get(URL_)).json.props.view.flows.find((x) => x.id === f.id); assert.equal(v.status, 'paused'); assert.ok(v.stopped)
  })
})

describe('offers are not notices', () => {
  const OFFER = { event: 'customer_created', body_ar: 'مرحبًا {الاسم} في متجرنا الجميل.', body_en: '' }
  test('no consent, no publishing; and it is a marketing form with a way to stop, whatever the shop called it', async () => {
    assert.ok((await save(OFFER)).errors.consent); assert.equal(forms().length, 0); await published({ ...OFFER, consent: true }); const [f] = forms(); assert.equal(f.body.category, 'MARKETING'); assert.equal(f.body.components.at(-1).buttons[0].text, 'إيقاف الرسائل')
  })
  test('who stopped the offers gets none, and still hears of the order; an import of customers is not greeted', async () => {
    await published({ ...OFFER, consent: true }); await published({}); await w.q("insert into whatsapp_optouts (business_id, phone, source, created_at) values (1, '96891110007', 'customer', now())")
    const noon = `${plus(1)} 12:00:00`, who = await customer({ phone: '96891110007', at: noon }), o = await fromSite(who); await w.q('update orders set created_at = $1 where id = $2', [noon, o.id]); for (let i = 0; i < 6; i++) await customer({ at: `${plus(1)} 11:59:00` })
    await go(`${plus(1)} 12:01:00`); assert.deepEqual((await runs()).map((r) => [r.event, r.status, r.reason]).sort(), [['customer_created', 'skipped', 'opted_out'], ['website_order', 'sent', null]])
  })
  test('at night it waits for the morning; and “stop” after it is heard as after a campaign', async () => {
    await published({ ...OFFER, consent: true }); await customer({ phone: '96891110008', at: `${plus(1)} 23:30:00` }); await go(`${plus(1)} 23:31:00`); assert.equal(sent().length, 0); assert.equal((await runs())[0].due_at, `${plus(2)} 08:00:00`)
    await go(`${plus(2)} 08:01:00`); assert.equal(sent().length, 1); await writes('api', '96891110008', 'إيقاف الرسائل'); assert.equal((await w.q("select 1 from whatsapp_optouts where phone = '96891110008'")).length, 1)
  })
  test('Meta moved the form to marketing: from then on it obeys the rules of marketing', async () => {
    const f = await published({ body_en: '' }); await w.q("update whatsapp_flows set templates = replace(templates::text, 'UTILITY', 'MARKETING')::json where id = $1", [f.id]); await w.q("insert into whatsapp_optouts (business_id, phone, source, created_at) values (1, '96891110006', 'customer', now())"); await fromSite(await customer({ phone: '96891110006' })); await sweep(); assert.equal((await runs())[0].reason, 'opted_out')
    await fromSite(await customer()); await sweep(); assert.equal((await runs())[1].reason, 'consent_missing')
    await writes('api', '96891110006', 'مرحبا'); w.outside.calls.length = 0; await fromSite(await customer({ phone: '96891110006' })); await sweep(); assert.deepEqual(sent().map((c) => c.body.type), ['text'], 'free words inside the window are not the form')
  })
})
test('the money and the stock are as they were', () => w.sound())

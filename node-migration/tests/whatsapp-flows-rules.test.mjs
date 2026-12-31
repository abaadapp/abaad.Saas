// What an automation of events does not send, and why: what is old, late, cancelled, told already, not approved or not wanted.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { w, owner, URL_, plus, at, answers, signed, writes, status, sent, forms, sweep, flow, save, published, runs, customer, fromSite, onBoard, move } from './flows-kit.mjs'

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
  test('the conditions: branch, amount, delivery and language are all asked', async () => {
    await published({ conditions: { min_total: 100 } }); await fromSite(await customer()); await sweep(); assert.deepEqual(await runs(), [])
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
    assert.equal((await w.command(`${plus(1)} 12:01:00`, 'whatsapp:run-flows')).code, 0); assert.deepEqual((await runs()).map((r) => [r.event, r.status, r.reason]).sort(), [['customer_created', 'skipped', 'opted_out'], ['website_order', 'sent', null]])
  })
  test('at night it waits for the morning; and “stop” after it is heard as after a campaign', async () => {
    await published({ ...OFFER, consent: true }); await customer({ phone: '96891110008', at: `${plus(1)} 23:30:00` }); await w.command(`${plus(1)} 23:31:00`, 'whatsapp:run-flows'); assert.equal(sent().length, 0); assert.equal((await runs())[0].due_at, `${plus(2)} 08:00:00`)
    await w.command(`${plus(2)} 08:01:00`, 'whatsapp:run-flows'); assert.equal(sent().length, 1); await writes('api', '96891110008', 'إيقاف الرسائل'); assert.equal((await w.q("select 1 from whatsapp_optouts where phone = '96891110008'")).length, 1)
  })
  test('Meta moved the form to marketing: from then on it obeys the rules of marketing', async () => {
    const f = await published({ body_en: '' }); await w.q("update whatsapp_flows set templates = replace(templates::text, 'UTILITY', 'MARKETING')::json where id = $1", [f.id]); await w.q("insert into whatsapp_optouts (business_id, phone, source, created_at) values (1, '96891110006', 'customer', now())"); await fromSite(await customer({ phone: '96891110006' })); await sweep(); assert.equal((await runs())[0].reason, 'opted_out')
  })
})
test('the money and the stock are as they were', () => w.sound())

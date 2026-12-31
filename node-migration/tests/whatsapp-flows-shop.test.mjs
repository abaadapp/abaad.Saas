// Automations of events by the day and the hour, what a shop may write in them, who may, and the switch of the platform.
import assert from 'node:assert/strict'
import { before, describe, test } from 'node:test'
import { w, go, owner, neighbour, cashier, day, URL_, plus, at, link, next, writes, status, sent, sweep, flow, errors, save, published, runs, customer, sell, fromSite, onBoard, invoice } from './flows-kit.mjs'

describe('days, hours and points', () => {
  const hour = (h, d = plus(1)) => go(`${d} ${h}`)
  test('before and after the day of an invoice, at the hour chosen, once; never when it is paid', async () => {
    await published({ event: 'invoice_overdue', timing: { days: 2, hour: 10 }, body_ar: 'بقي {المتبقي} على {رقم_الفاتورة} لدينا.', body_en: '' }); await published({ event: 'invoice_due_soon', timing: { days: 3, hour: 10 }, body_ar: 'تستحق {رقم_الفاتورة} قريبًا.', body_en: '' })
    const who = await customer(), late = await invoice(who, { due_at: plus(-1) }), soon = await invoice(who, { due_at: plus(4) }), paid = await invoice(who, { due_at: plus(-1) }); await invoice(who, { due_at: plus(5) })
    await owner.post('/admin/customer-payments', { customer_id: who, amount: String(paid.total), method: 'نقدي', customer_invoice_id: paid.id, request_key: 'k' + next() }); await hour('09:59:00'); assert.equal((await runs()).length, 0); await hour('10:01:00'); await hour('10:30:00'); await hour('11:30:00')
    assert.deepEqual((await runs()).map((r) => [r.label, r.status, r.reason]).sort(), [[late.number, 'sent', null], [soon.number, 'sent', null], [paid.number, 'skipped', 'already_paid']].sort()); assert.ok(sent().some((c) => JSON.stringify(c.body).includes(`${Number(late.total).toFixed(3)} ر.ع`)))
  })
  test('two hours before the hour of an order; moved to another hour, reminded for the new one', async () => {
    await published({ event: 'appointment', timing: { before_minutes: 120 }, body_ar: 'موعد طلبك {رقم_الطلب} في {الموعد} لدينا.', body_en: '' }); const o = await onBoard(await customer(), { at: at(140) }); await sweep(); assert.equal(sent().length, 0); await sweep(21); await sweep(22); assert.equal(sent().length, 1)
    await w.q('update orders set scheduled_for = $1 where id = $2', [at(400), o.id]); await sweep(23); await sweep(281); assert.equal(sent().length, 2)
  })
  test('a birthday once a year; a customer away for thirty days, once for each absence', async () => {
    const d = plus(1).split('-').map(Number); await published({ event: 'birthday', timing: { hour: 10 }, consent: true, body_ar: 'كل عام وأنت بخير يا {الاسم} من أسرتنا.', body_en: '' }); await published({ event: 'customer_inactive', timing: { days: 30, hour: 10 }, consent: true, body_ar: 'اشتقنا لك يا {الاسم} كثيرًا.', body_en: '' })
    await customer({ birth: [d[2], d[1]] }); await customer({ birth: [d[2] === 1 ? 2 : 1, d[1]] }); const away = await sell(await customer({ name: 'ليلى' })); await w.q('update orders set created_at = $1 where id = $2', [`${plus(-29)} 15:00:00`, away.id])
    await hour('10:01:00'); await hour('10:02:00'); assert.deepEqual((await runs()).map((r) => [r.event, r.status]), [['customer_inactive', 'sent'], ['birthday', 'sent']].sort((a, b) => (a[0] === 'birthday' ? -1 : 1)))
  })
  test('points: each earning, and the line crossed once', async () => {
    await published({ event: 'points_earned', body_ar: 'كسبت {النقاط} ورصيدك {رصيد_النقاط} نقطة.', body_en: '' }); await published({ event: 'points_reached', conditions: { threshold: 100 }, consent: true, body_ar: 'بلغ رصيدك {رصيد_النقاط} نقطة.', body_en: '' }); const who = await customer(), noon = `${plus(1)} 12:00:00`, earn = (p, b, order, note = null, key = null) => w.q("insert into point_transactions (business_id, customer_id, order_id, type, points, balance_after, note, source_key, created_at, updated_at) values (1, $1, $2, 'earn', $3, $4, $5, $6, $7, $7)", [who, order, p, b, note, key, noon]), o = []; for (let i = 0; i < 3; i++) o.push((await sell(null)).id)
    await w.q('delete from point_transactions'); for (const [i, [p, b]] of [[60, 60], [50, 110], [10, 120]].entries()) await earn(p, b, o[i])
    // Points given back, a correction, and a file of customers are written as earned too: nobody is thanked for them
    await earn(5, 125, o[0], 'ردّ نقاط', `till-return:${o[0]}:5-0`); await earn(7, 132, o[1], 'تصحيح فاتورة 1'); await earn(500, 632, null, 'ملف'); await hour('12:01:00')
    assert.deepEqual((await runs()).map((r) => [r.event, r.body]).sort(), [['points_earned', 'كسبت 10 ورصيدك 120 نقطة.'], ['points_earned', 'كسبت 50 ورصيدك 110 نقطة.'], ['points_earned', 'كسبت 60 ورصيدك 60 نقطة.'], ['points_reached', 'بلغ رصيدك 110 نقطة.']])
  })
})

describe('what a shop may write', () => {
  test('refused, each with its reason, and nothing is kept', async () => {
    const no = async (more, field) => { const { errors: e } = await save(more); assert.ok(e[field], `${field}: ${JSON.stringify(e)}`) }
    await no({ event: 'constructor' }, 'event'); await no({ event: 'drop table orders' }, 'event'); await no({ body_ar: 'مرحبًا {كلمة} لدينا.' }, 'body_ar'); await no({ body_ar: 'مرحبًا {{1}} لدينا.' }, 'body_ar'); await no({ body_ar: '{الاسم} مرحبًا بك.' }, 'body_ar'); await no({ body_ar: 'مرحبًا {الاسم}' }, 'body_ar'); await no({ body_ar: 'مرحبًا {الاسم} {رقم_الطلب} لدينا.' }, 'body_ar')
    await no({ body_ar: 'ادفع {رابط_الدفع} الآن.' }, 'body_ar'); await no({ body_ar: '', body_en: '' }, 'body_ar'); await no({ event: 'board_status', body_ar: 'x', body_en: '' }, 'conditions.statuses'); await no({ event: 'board_status', conditions: { statuses: ["جاهز' or 1=1"] } }, 'conditions.statuses'); await no({ conditions: { branches: [3] } }, 'conditions.branches'); await no({ conditions: { min_total: '1; delete' } }, 'conditions.min_total'); await no({ timing: { delay_minutes: 99999 } }, 'timing.delay_minutes'); await no({ line: 'platform' }, 'line')
    assert.deepEqual(await w.q('select id from whatsapp_flows'), []); assert.equal(w.outside.calls.length, 0)
  })
  test('what a customer is called is never read as an instruction', async () => { await published({}); const o = await fromSite(await customer({ name: '{رقم_الطلب}\n{{1}}  x' })); await sweep(); assert.deepEqual(sent()[0].body.template.components[0].parameters.map((p) => p.text), ['{رقم_الطلب} {{1}} x', o.number]) })
  test('Meta refuses the form: it is said, and no half-published automation is left', async () => { w.outside.rules.unshift({ url: '/message_templates', answer: { status: 400, json: { error: { code: 100, message: 'bad words' } } } }); const { row, errors: e } = await save({}); assert.equal(row, undefined); assert.match(e.body_ar, /bad words/) })
  test('a draft needs no number; every ready beginning can be published as it is', async () => {
    await w.q("delete from whatsapp_connections where owner_type = 'business'"); assert.equal((await save({ publish: false })).row.status, 'draft'); await link('api')
    for (const r of (await owner.get(URL_)).json.props.view.recipes) await published({ ...r, purpose: 'service', consent: true })
  })
})

describe('who may', () => {
  test('the owner writes; a cashier and the neighbour do not; the log and the page show the shop’s own only', async () => {
    const f = await published({}); await fromSite(await customer({ name: 'سرّ المتجر' })); await sweep(); assert.notEqual((await cashier.get(URL_)).status, 200)
    for (const [m, p, b] of [['put', `/${f.id}`, flow({ name: 'تعدٍّ' })], ['post', `/${f.id}/status`, { status: 'paused' }], ['del', `/${f.id}`]]) assert.equal((await neighbour.send(m === 'del' ? 'DELETE' : m.toUpperCase(), URL_ + p, b)).status, 404, m)
    assert.deepEqual((await neighbour.get(`${URL_}/runs?flow=${f.id}`)).json.items, []); assert.equal((await neighbour.get(URL_)).json.props.view.flows.length, 0); const mine = (await owner.get(`${URL_}/runs?status=sent`)).json.items; assert.equal(mine.length, 1); assert.equal(mine[0].customer, 'سرّ المتجر'); assert.equal((await w.one('select status, name from whatsapp_flows')).status, 'published')
  })
  test('deleted: what waited does not leave, and the log stays', async () => { const f = await published({ timing: { delay_minutes: 30 } }); await fromSite(await customer()); await sweep(); await owner.send('DELETE', `${URL_}/${f.id}`); await sweep(31); assert.equal(sent().length, 0); assert.deepEqual((await runs()).map((r) => [r.flow_id, r.status, r.flow_name]), [[null, 'skipped', 'أتمتة']]) })
})

describe('the switch of the platform', () => {
  before(() => w.calm())
  test('closed, it is as if it were not there: no page, no message, even with its tables absent; and open again it goes on', async () => {
    const f = await published({}), boss = await w.as('super'), set = (mode, pilot = '') => boss.post('/super-admin/whatsapp/flows/switch', { mode, pilot }); await set('off'); assert.equal((await owner.get(URL_)).status, 404); const o = await fromSite(await customer()); await sweep(); assert.equal(sent().length, 0)
    await set('pilot', '2'); assert.equal((await owner.get(URL_)).status, 404); assert.equal((await neighbour.get(URL_)).status, 200); await sweep(); assert.equal(sent().length, 0); await set('pilot', '1'); assert.equal((await owner.get(URL_)).status, 200); await sweep(); assert.equal(sent().length, 1); assert.ok(f && o)
    await set('off'); for (const t of ['flows', 'flow_runs', 'flow_marks']) await w.q(`alter table whatsapp_${t} rename to away_${t}`); try { await sweep(); assert.equal(await writes('api', '96891110005', 'مرحبا'), 200) } finally { for (const t of ['flows', 'flow_runs', 'flow_marks']) await w.q(`alter table away_${t} rename to whatsapp_${t}`) } await set('all')
  })
})
test('its tables broken in the middle of the day: the notices of Meta are still taken, and the customer’s words are kept', async () => {
  await published({}); await w.q('alter table whatsapp_flow_runs rename column wamid to broken'); try { assert.equal(await status('api', 'wamid.x', 'delivered'), 200); assert.equal(await writes('api', '96891110044', 'مرحبا'), 200) } finally { await w.q('alter table whatsapp_flow_runs rename column broken to wamid') }
  assert.equal((await w.q("select 1 from whatsapp_inbound_messages where from_phone = '96891110044'")).length, 1)
})
test('the money and the stock are as they were', () => w.sound())

// «Choose for yourself»: any section of the system, what happens in it, conditions on any field, and who is told.
// What an owner composes is keys and values; every query is the server's own, and the shop's own.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { w, owner, neighbour, cashier, URL_, at, plus, sent, sweep, go, errors, save, published, runs, customer, sell, invoice, next, writes } from './flows-kit.mjs'

const manager = await w.as('manager_a')
const custom = (c, more = {}) => ({ event: 'custom', conditions: { rules: [], to: 'numbers', numbers: ['96891234567'], ...c }, body_en: '', ...more })
const said = () => sent().map((c) => [c.body.to, ...(c.body.template?.components[0].parameters ?? []).map((p) => p.text)])
const view = async (who = owner) => (await who.get(URL_)).json.props.view
const product = (more = {}) => w.one('insert into products (business_id, name, price, cost, quantity, alert_qty, tracks_stock, active, created_at, updated_at) values ($1, $2, 5, 2, $3, 5, true, true, $4, $4) returning id', [more.shop ?? 1, more.name ?? 'ورد ' + next(), more.quantity ?? 50, at(-3000)]).then((r) => r.id)
const expense = (amount, more = {}) => w.one("insert into expenses (business_id, type, description, amount, method, status, branch_id, spent_at, created_at, updated_at) values ($1, 'إيجار', $2, $3, 'نقدي', 'مدفوع', 1, $4, $5, $5) returning id", [more.shop ?? 1, more.description ?? 'محل', amount, plus(0), more.at ?? at()]).then((r) => r.id)

test('every section, every field, every comparison and every trigger is a question the database answers', async () => {
  const { custom: c } = await view(); assert.ok(c.sources.length >= 25)
  assert.ok(!/select |join|business_id|password/i.test(JSON.stringify(c)), 'nothing of the queries reaches the screen')
  const value = { is: 'x', not: 'x', has: 'x', gte: '1', lte: '1', eq: '1' }
  for (const s of c.sources) {
    const rules = s.fields.flatMap((f) => c.ops[f.kind].map((op) => ({ field: f.key, op, ...(value[op] ? { value: value[op] } : ['in', 'out'].includes(op) ? { value: f.kind === 'branch' ? [1] : Object.keys(f.choices) } : {}) })))
    const all = [...s.fields.map((f) => ({ trigger: 'changed', field: f.key })), ...s.fields.filter((f) => f.kind.startsWith('date')).map((f) => ({ trigger: 'date', field: f.key }))]
    for (let i = 0; i < rules.length; i += 8) all.push({ trigger: 'becomes', rules: rules.slice(i, i + 8) })
    const body = 'خبر ' + s.fields.slice(0, 12).map((f) => s.variables[f.key].tokens[0]).join(' ثم ') + ' انتهى.'
    for (const one of all) {
      await w.q('delete from cache')
      const r = await owner.post(URL_, { name: s.key, event: 'custom', purpose: 'service', line: null, timing: { hour: 10 }, body_ar: body, body_en: '', publish: true, conditions: { source: s.key, rules: [], to: 'numbers', numbers: ['96891234567'], ...one } })
      assert.equal(r.status, 302); assert.deepEqual(await errors(), {}, `${s.key} ${JSON.stringify(one)}`)
    }
    // The sweep reads each of them. One that the database refuses leaves its mark where it was: «seen» of this minute, or the day of a date
    const minute = at(2); await go(minute)
    assert.deepEqual(await w.q("select m.kind from whatsapp_flow_marks m where m.subject_id = 0 and m.updated_at < $1", [minute]), [], s.key)
    await go(`${plus(1)} 10:05:00`)
    assert.equal((await w.q("select count(*)::int n from whatsapp_flows where status = 'published' and event = 'custom'"))[0].n, all.length)
    const seen = await w.q("select f.id from whatsapp_flows f where f.conditions->>'trigger' = 'date' and not exists (select 1 from whatsapp_flow_marks m where m.kind = 'daily' and m.subject_id = f.id)"); assert.deepEqual(seen, [], s.key);
    await w.q('delete from whatsapp_flow_marks'); await w.q('delete from whatsapp_flow_runs'); await w.q('delete from whatsapp_flows')
  }
})

describe('what happens', () => {
  test('a new record: an expense over the sum the owner chose is told to his own numbers, once each', async () => {
    await expense(900, { at: at(-5) }); await published(custom({ source: 'expenses', trigger: 'created', rules: [{ field: 'amount', op: 'gte', value: '100' }, { field: 'expense_type', op: 'has', value: 'إيجا' }], numbers: ['91234567', '+968 9765 4321'] }, { body_ar: 'مصروف {نوع_المصروف} بمبلغ {المبلغ} في {الفرع} الآن.' }))
    const branch = (await w.one('select name from branches where id = 1')).name
    await expense(50); await expense(250.5); await sweep(); await sweep(1)
    assert.deepEqual(said().sort(), [['96891234567', 'إيجار', '250.500 ر.ع', branch], ['96897654321', 'إيجار', '250.500 ر.ع', branch]])
    assert.deepEqual((await runs()).map((r) => [r.customer_id, r.status, Object.keys(JSON.parse(JSON.stringify(r.facts)).values ?? JSON.parse(r.facts).values).sort().join()]), [[null, 'sent', 'amount,branch,expense_type'], [null, 'sent', 'amount,branch,expense_type']], 'the log keeps what was said, not the whole record')
  })
  test('conditions that come true: stock reaches its limit; again only after it was filled; and what was low before says nothing', async () => {
    const low = await product({ quantity: 1 }), a = await product({ name: 'ورد جوري' })
    await published(custom({ source: 'products', trigger: 'becomes', rules: [{ field: 'low_stock', op: 'yes' }] }, { body_ar: 'المنتج {اسم_المنتج} بقي منه {الكمية_المتوفرة} فقط.' }))
    await sweep(); assert.equal(sent().length, 0); await w.q('update products set quantity = 0 where id = $1', [low])
    // The stamp of the row is not needed: some writers of stock leave it as it is
    await w.q('update products set quantity = 4 where id = $1', [a]); await sweep(); await sweep(); await w.q('update products set quantity = 3 where id = $1', [a]); await sweep()
    assert.deepEqual(said(), [['96891234567', 'ورد جوري', '4']])
    await w.q('update products set quantity = 40 where id = $1', [a]); await sweep(1); await w.q('update products set quantity = 2 where id = $1', [a]); await sweep(2)
    assert.deepEqual(said().map((r) => r[2]), ['4', '2'])
  })
  test('a value that changes: a new price is told, the same price written again is not', async () => {
    const a = await product({ name: 'باقة' }); await published(custom({ source: 'products', trigger: 'changed', field: 'price', rules: [{ field: 'active', op: 'yes' }] }, { body_ar: 'سعر {اسم_المنتج} صار {السعر} اليوم.' }))
    await w.q('update products set price = 5, name = $2 where id = $1', [a, 'باقة']); await sweep(); assert.equal(sent().length, 0)
    await product({ name: 'جديد' }); await sweep(); assert.equal(sent().length, 0, 'a new record is not a change')
    await w.q('update products set price = 7.25 where id = $1', [a]); await sweep(); await sweep(1); assert.deepEqual(said(), [['96891234567', 'باقة', '7.250 ر.ع']])
  })
  test('a date ahead or behind, at the hour chosen, once in its day', async () => {
    await w.q("insert into quotations (business_id, number, status, issued_at, valid_until, total, created_at, updated_at) values (1, 'Q-1', 'مُرسل', $1, $2, 10, $3, $3), (1, 'Q-2', 'مقبول', $1, $2, 10, $3, $3), (1, 'Q-3', 'مُرسل', $1, $4, 10, $3, $3)", [plus(-9), plus(3), at(-9000), plus(4)])
    await published(custom({ source: 'quotations', trigger: 'date', field: 'valid_until', rules: [{ field: 'status', op: 'in', value: ['مُرسل'] }] }, { timing: { hour: 11, days: 2 }, body_ar: 'العرض {رقم_العرض} ينتهي في {صالح_حتى} قريبًا.' }))
    for (const t of ['10:30', '11:02', '11:20']) await go(`${plus(1)} ${t}:00`)
    assert.deepEqual(said(), [['96891234567', 'Q-1', plus(3)]])
  })
})

describe('who is told', () => {
  test('the customer of the record, by name and in his language; a customer without a number is said so', async () => {
    const who = await customer({ name: 'Sara', phone: '96891110009', language: 'en' })
    await published(custom({ source: 'customer_invoices', trigger: 'becomes', rules: [{ field: 'status', op: 'in', value: ['صادرة'] }, { field: 'total', op: 'gte', value: 1 }], to: 'person' }, { body_ar: 'أهلًا {الاسم}، صدرت {رقم_الفاتورة} لك.', body_en: 'Hi {name}, invoice {invoice_number} is ready.' }))
    const i = await invoice(who); await sweep(); assert.deepEqual(said(), [['96891110009', 'Sara', i.number]]); assert.equal(sent()[0].body.template.language.code, 'en_US'); await w.sound()
  })
  test('the supplier of an order; never as marketing', async () => {
    const s = (await w.one("insert into suppliers (business_id, name, phone, created_at, updated_at) values (1, 'مزرعة', '96892220001', $1, $1) returning id", [at(-900)])).id
    const f = await published(custom({ source: 'purchase_orders', trigger: 'becomes', rules: [{ field: 'status', op: 'in', value: ['مُرسل'] }], to: 'person' }, { purpose: 'marketing', body_ar: 'أهلًا {الاسم}، أمر الشراء {رقم_أمر_الشراء} لكم.' })); assert.equal(f.purpose, 'service')
    await w.q("insert into purchase_orders (business_id, number, supplier_id, supplier_name, status, total, created_at, updated_at) values (1, 'PO-77', $1, 'مزرعة', 'مُرسل', 5, $2, $2)", [s, at()]); await sweep(); assert.deepEqual(said(), [['96892220001', 'مزرعة', 'PO-77']])
  })
  test('about the customer himself is marketing: consent is asked for and the stop button is there', async () => {
    const c = { source: 'customers', trigger: 'becomes', rules: [{ field: 'points', op: 'gte', value: 100 }], to: 'person' }, body = { body_ar: 'رصيدك {رصيد_النقاط} يا {الاسم} مبروك.' }
    assert.ok((await save(custom(c, body))).errors.consent); const f = await published(custom(c, { ...body, consent: true })); assert.equal(f.purpose, 'marketing')
  })
})

describe('what does not go out', () => {
  test('a change of many at once: the automation stops and says so, and nothing is sent', async () => {
    for (let i = 0; i < 60; i++) await product({ name: 'كثير ' + i })
    const f = await published(custom({ source: 'products', trigger: 'becomes', rules: [{ field: 'price', op: 'gte', value: 100 }] }, { body_ar: 'السعر {السعر} الآن.' }))
    await w.q("update products set price = 200 where name like 'كثير%'"); await sweep(); await sweep(1); assert.equal(sent().length, 0); assert.equal((await runs()).length, 0)
    assert.match((await view()).flows.find((x) => x.id === Number(f.id)).stopped, /سجلات كثيرة دفعة واحدة/)
    await w.q("delete from products where name like 'كثير%'")
  })
  test('what is no longer so when its time comes, or was deleted', async () => {
    const a = await product(), b = await product(); await published(custom({ source: 'products', trigger: 'becomes', rules: [{ field: 'quantity', op: 'lte', value: 5 }] }, { timing: { delay_minutes: 30 }, body_ar: 'بقي {الكمية_المتوفرة} فقط.' }))
    await w.q('update products set quantity = 1 where id = any($1)', [[a, b]]); await sweep(); await w.q('update products set quantity = 90 where id = $1', [a]); await w.q('update products set deleted_at = now() where id = $1', [b])
    await sweep(31); assert.equal(sent().length, 0); assert.deepEqual((await runs()).map((r) => r.reason), ['moved_on', 'moved_on'])
  })
  test('a file of many customers or products is not a new one each', async () => {
    await published(custom({ source: 'suppliers', trigger: 'created' }, { body_ar: 'مورّد {اسم_المورّد} جديد.' })); const t = at()
    await w.q("insert into suppliers (business_id, name, created_at, updated_at) select 1, 'ملف ' || g, $1, $1 from generate_series(1, 9) g", [t]); await sweep(); assert.equal(sent().length, 0)
  })
  test('the neighbour’s records and branches', async () => {
    await published(custom({ source: 'expenses', trigger: 'created' }, { body_ar: 'مصروف {المبلغ} جديد.' })); await expense(5, { shop: 2 }); await sweep(); assert.equal(sent().length, 0); assert.equal((await runs()).length, 0)
    const other = (await w.one('select id from branches where business_id = 2 limit 1')).id, r = await save(custom({ source: 'expenses', trigger: 'created', rules: [{ field: 'branch', op: 'in', value: [other] }] }, { body_ar: 'مصروف {المبلغ} جديد.' })); assert.ok(r.errors['conditions.rules'])
    assert.equal((await view(neighbour)).flows.length, 0)
  })
  test('a key that is not of the lists, a value that is not of the field, and a number that is not one', async () => {
    const ok = { source: 'products', trigger: 'becomes', rules: [{ field: 'quantity', op: 'lte', value: 5 }] }, body = { body_ar: 'بقي {الكمية_المتوفرة} فقط.' }, no = async (c, field, more = body) => { const r = await save(custom({ ...ok, ...c }, more)); assert.ok(r.errors[field], `${JSON.stringify(c)}: ${JSON.stringify(r.errors)}`) }
    await no({ source: 'users; drop table x' }, 'conditions.source'); await no({ source: '__proto__' }, 'conditions.source'); await no({ source: 'constructor' }, 'conditions.source'); await no({ trigger: 'x' }, 'conditions.trigger')
    for (const rule of [{ field: 'r.cost) or (1=1', op: 'lte', value: 5 }, { field: 'quantity', op: 'is', value: '5' }, { field: 'quantity', op: 'lte', value: '5 or 1=1' }, { field: 'quantity', op: 'lte' }, { field: 'toString', op: 'filled' }, { field: 'product_name', op: 'is', value: '' }]) await no({ rules: [rule] }, 'conditions.rules')
    await no({ rules: [] }, 'conditions.rules'); await no({ rules: Array(9).fill(ok.rules[0]) }, 'conditions.rules'); await no({ numbers: [] }, 'conditions.numbers'); await no({ numbers: ['12'] }, 'conditions.numbers'); await no({ numbers: Array.from({ length: 6 }, (_, i) => '9689123450' + i) }, 'conditions.numbers')
    await no({ trigger: 'changed', field: 'x' }, 'conditions.field'); await no({ trigger: 'date', field: 'price' }, 'conditions.field'); await no({}, 'body_ar', { body_ar: 'فاتورة {رقم_الفاتورة} هنا.' }); await no({}, 'body_ar', { body_ar: 'أهلًا {الاسم} هنا.' })
    // Quotes and percent signs are letters
    await published(custom({ ...ok, rules: [{ field: 'product_name', op: 'has', value: "' or 1=1 -- %" }] }, body)); await sweep(); assert.equal(sent().length, 0)
    const r = await save(custom(ok, body), cashier); assert.notEqual(r.row?.name, 'x'); assert.ok(r.r.status === 403 || r.errors.publish || r.r.status === 302)
  })
  test('after an absence longer than an hour it begins from things as they are', async () => {
    const a = await product(); const f = await published(custom({ source: 'products', trigger: 'becomes', rules: [{ field: 'low_stock', op: 'yes' }] }, { body_ar: 'بقي {الكمية_المتوفرة} فقط.' })); await w.q('update products set quantity = 1 where id = $1', [a])
    await w.q('update whatsapp_flow_marks set updated_at = $1 where kind = $2 and subject_id = 0', [at(-120), `c${f.id}`]); await sweep(); await sweep(1); assert.equal(sent().length, 0)
  })
  test('selling goes on as it did, and a deleted automation leaves no marks', async () => {
    const f = await published(custom({ source: 'orders', trigger: 'created', rules: [{ field: 'channel', op: 'in', value: ['pos'] }], to: 'person' }, { body_ar: 'شكرًا {الاسم}، بيعك {رقم_الطلب} بقيمة {الإجمالي} تم.' })), o = await sell(await customer({ phone: '96891110033' })); await sweep()
    assert.deepEqual(said(), [['96891110033', 'سارة', o.number, `${Number(o.total).toFixed(3)} ر.ع`]]); await w.sound()
    await owner.del(`${URL_}/${f.id}`); assert.equal((await w.q('select 1 from whatsapp_flow_marks where kind = $1', [`c${f.id}`])).length, 0)
  })
})

describe('what an independent reading found', () => {
  const till = { source: 'orders', trigger: 'created', rules: [] }
  test('a busy hour is not a burst: what was written before does not count again; and a sale to a passer-by has nobody to tell', async () => {
    await published(custom({ source: 'expenses', trigger: 'created' }, { body_ar: 'مصروف {المبلغ} جديد.' })); await published(custom({ ...till, to: 'person' }, { body_ar: 'شكرًا {الاسم} على زيارتك.' }))
    for (let m = 1; m <= 54; m += 6) { for (let i = 0; i < 7; i++) await expense(5, { at: at(m) }); await sweep(m) }
    assert.equal(sent().length, 63); assert.deepEqual(await w.q("select distinct status from whatsapp_flows"), [{ status: 'published' }])
    await sell(null); await sweep(); assert.equal((await w.q("select 1 from whatsapp_flow_runs where status = 'skipped'")).length, 0)
  })
  test('edited while the minute runs: the new conditions stand on their own beginning, and nobody hears of the old', async () => {
    for (let i = 0; i < 6; i++) await product({ name: 'سباق', quantity: 30 })
    const c = (value) => custom({ source: 'products', trigger: 'becomes', rules: [{ field: 'product_name', op: 'is', value: 'سباق' }, { field: 'quantity', op: 'lte', value }] }, { body_ar: 'بقي {الكمية_المتوفرة} فقط.' })
    const first = await published({ name: 'أولى', event: 'custom', conditions: { source: 'products', trigger: 'becomes', rules: [{ field: 'quantity', op: 'lte', value: -5 }], to: 'numbers', numbers: ['96891234567'] }, body_ar: 'بقي {الكمية_المتوفرة} فقط.', body_en: '' }), f = await published(c(5))
    // The minute has read both and stands at the first, held; meanwhile the second is changed
    const lock = await w.hold('select 1 from whatsapp_flows where id = $1 for update', [first.id]), minute = sweep(); await new Promise((r) => setTimeout(r, 600))
    const r = await owner.put(`${URL_}/${f.id}`, { ...c(50), name: 'x', purpose: 'service', line: null, timing: {}, publish: true }); await lock.free(); await minute; assert.equal(r.status, 303); assert.equal((await w.one('select name from whatsapp_flows where id = $1', [f.id])).name, 'x'); await sweep(1); assert.equal(sent().length, 0)
  })
  test('the ready notice has said it: not twice; a matter of its own is still told', async () => {
    const who = await customer({ phone: '96891110044' }), o = await sell(who); await w.q("update orders set status = 'قيد التجهيز' where id = $1", [o.id])
    await published(custom({ source: 'orders', trigger: 'becomes', rules: [{ field: 'status', op: 'in', value: ['جاهز'] }], to: 'person' }, { body_ar: 'طلبك {رقم_الطلب} جاهز لدينا.' })); await published(custom({ source: 'orders', trigger: 'becomes', rules: [{ field: 'is_gift', op: 'yes' }], to: 'person' }, { body_ar: 'هديتك {رقم_الطلب} مغلّفة لدينا.' }))
    await w.q("insert into whatsapp_messages (business_id, order_id, source_mode, event_type, dedupe_key, recipient_phone, status, created_at, updated_at) values (1, $1, 'business_own', 'order_ready', 'x1', '96891110044', 'sent', $2, $2)", [o.id, at()]); await w.q("update orders set status = 'جاهز', is_gift = true, updated_at = $2 where id = $1", [o.id, at()]); await sweep()
    assert.deepEqual((await runs()).map((r) => [r.status, r.reason]).sort(), [['sent', null], ['skipped', 'already_notified']])
  })
  test('the ways to pay are read by one name, however a section writes them', async () => {
    await published(custom({ source: 'customer_payments', trigger: 'created', rules: [{ field: 'method', op: 'in', value: ['تحويل بنكي'] }] }, { body_ar: 'دفعة {المبلغ} بطريقة {طريقة_الدفع} وصلت.' }))
    const who = await customer(), pay = (method) => owner.post('/admin/customer-payments', { customer_id: who, amount: '1.100', method, request_key: 'm' + next() }); await invoice(who); await pay('تحويل'); await pay('نقدي')
    await sweep(); assert.deepEqual(said(), [['96891234567', '1.100 ر.ع', 'تحويل بنكي']])
  })
  test('come back after so many days is marketing, whichever section it is written from', async () => {
    const c = (days) => [custom({ source: 'orders', trigger: 'date', field: 'created_at', to: 'person' }, { timing: { hour: 10, days }, body_ar: 'اشتقنا لك يا {الاسم} كثيرًا.' })]
    assert.ok((await save(c(-60)[0])).errors.consent); assert.equal((await published({ ...c(-60)[0], consent: true })).purpose, 'marketing')
  })
  test('what goes to the owner’s own number stays out of the shared inbox, and its words out of a clerk’s sight', async () => {
    await writes('api', '96891234567', 'مرحبا'); w.outside.calls.length = 0; await published(custom({ source: 'payroll', trigger: 'created' }, { body_ar: 'صافي {صافي_الرواتب} لهذا الشهر.' }))
    await w.q("insert into payroll_runs (business_id, number, period, status, net, created_at, updated_at) values (1, 'PR-1', $1, 'مسودة', 4321, $2, $2)", [plus(0), at()]); await sweep(); assert.equal(sent().length, 1)
    assert.equal((await w.q("select 1 from whatsapp_chat_messages where direction = 'out' and body like '%4,321%' or body like '%4321%'")).length, 0)
    assert.match((await owner.get(URL_ + '/runs')).json.items[0].body, /4.?321/)
    const { items } = (await manager.get(URL_ + '/runs')).json; assert.deepEqual([items.length, items[0].body, items[0].label], [1, null, null])
  })
  test('a date shared by hundreds stops the automation; it is not a bill', async () => {
    await w.q("insert into quotations (business_id, number, status, issued_at, valid_until, total, created_at, updated_at) select 1, 'B-' || g, 'مُرسل', $1, $2, 10, $3, $3 from generate_series(1, 120) g", [plus(-9), plus(20), at(-9000)])
    await published(custom({ source: 'quotations', trigger: 'date', field: 'valid_until', numbers: ['96891234567', '96891234568'] }, { timing: { hour: 11, days: 1 }, body_ar: 'العرض {رقم_العرض} ينتهي غدًا.' })); await go(`${plus(19)} 11:05:00`)
    assert.equal((await runs()).length, 0); assert.equal((await w.q('select stop_reason from whatsapp_flows'))[0].stop_reason, 'too_many')
  })
  test('an invoice is new the day it is issued, not while it is a draft', async () => {
    await published(custom({ source: 'customer_invoices', trigger: 'created' }, { body_ar: 'فاتورة {رقم_الفاتورة} صدرت.' })); const who = await customer(), d = await invoice(who, { issue: false }); await sweep(); assert.equal(sent().length, 0); assert.equal((await runs()).length, 0)
    await w.q("update customer_invoices set status = 'صادرة', number = 'INV-D', issued_by_at = $2, created_at = $3 where id = $1", [d.id, at(), at(-5000)]); await sweep(); assert.deepEqual(said(), [['96891234567', 'INV-D']])
  })
  test('Meta rates the number red: marketing rests, a notice of an order still goes', async () => {
    w.outside.rules.unshift({ url: 'whatsapp_business_manager_messaging_limit', answer: { json: { quality_rating: 'RED' } } }); const who = await customer(), c = { source: 'customers', trigger: 'becomes', to: 'person', rules: [{ field: 'points', op: 'gte', value: 100 }] }
    await published(custom(c, { body_ar: 'رصيدك {رصيد_النقاط} يا {الاسم} مبروك.', consent: true })); await published(custom({ source: 'orders', trigger: 'created', to: 'person' }, { body_ar: 'طلبك {رقم_الطلب} وصلنا.' }))
    await sell(who); await w.q('update customers set points = 500, updated_at = $2 where id = $1', [who, at()]); await sweep()
    assert.deepEqual((await runs()).map((r) => [r.marketing, r.status, r.reason]).sort(), [[false, 'sent', null], [true, 'skipped', 'quality_low']])
  })
})

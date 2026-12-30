// Every kind of merchant, every way a refund can end, to the baisa: what the books hold after each step, and that they are
// back where they should be. Half of an order of two pieces is refunded. RECORD=file keeps the numbers for the owner's paper.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { after, before, describe, test } from 'node:test'
import { today, world } from './kit.mjs'
import { shop } from './paymob-shop.mjs'

const w = await world({ connections: 5, env: { PAYMOB_REFUND_LOG: 'all', PAYMOB_REFUND_SETTLE: 'all', PAYMOB_BANK_MATCH: 'all', PAYMOB_PARTIAL_COLLECT: 'all', PAYMOB_REFUND_ENTRY: '2', PAYMOB_FEE_TAX: 'all' } })
const HELD = 'paymob_refunds_pending', record = [], one = async (sql, p) => Object.values(await w.one(sql, p))[0]; let s
const balances = async (bid = 2) => Object.fromEntries((await w.q("select a.system_key k, round(sum(l.debit - l.credit) * 1000)::int v from journal_lines l join accounts a on a.id = l.account_id where a.business_id = $1 group by 1", [bid])).map((x) => [x.k, x.v]))
const minus = (b, a) => Object.fromEntries(Object.keys(b).map((k) => [k, b[k] - (a[k] ?? 0)]).filter(([, v]) => v)), stock = async () => (await w.shelf(s.rose, [3]))[0]
const fine = async (what) => assert.deepEqual(await s.errors(), {}, what)
const back = async (i, cents) => { await s.back(i, cents, { created_at: `${today()}T09:00:00.000000` }); return one('select max(id) from paymob_refunds') }
const treat = async (r, body) => { await s.owner.post(`/admin/finance/paymob-refunds/${r}/treat`, { reason: 'بطلب العميل', token: crypto.randomUUID(), returned_on: today(), ...body }); await fine(JSON.stringify(body)) }
const undo = async (r) => { await s.owner.post(`/admin/finance/paymob-treatments/${await one('select max(id) from paymob_refund_treatments where paymob_refund_id = $1 and undone_at is null', [r])}/undo`); await fine('undo') }
/** What waits is in its own account and nowhere else; nobody owes what no order and no invoice says; everything balances */
const sound = async (what) => {
  const [, page, b, owed] = await Promise.all([w.sound(), s.page(), balances(), s.owner.get('/admin/finance/receivables')]), p = page.position, c = owed.json.props, r = c.reconciliation ?? c.reconcile
  assert.equal(p.unexplained, 0, what); assert.equal((b[HELD] ?? 0) / 1000, p.undecided.amount, `${what}: the temporary account`); assert.equal(r.balanced, true, `${what}: ${JSON.stringify(r)}`)
}
/** The numbers of one order of two pieces: whole, its half, and the tax inside it */
const KINDS = {
  'مسجّل، والضريبة فوق السعر': { vat: [5, 'exclusive'], whole: 10500, tax: 500, half: 5250, halfTax: 250 },
  'مسجّل، والسعر شامل الضريبة': { vat: [5, 'inclusive'], whole: 10000, tax: 476, half: 5000, halfTax: 238 },
  'غير مسجّل في الضريبة': { vat: [null], whole: 10000, tax: 0, half: 5000, halfTax: 0 },
  'مفتوح له تعديل الفواتير': { vat: [5, 'exclusive'], whole: 10500, tax: 500, half: 5250, halfTax: 250, edits: true },
}
const none = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v))
before(async () => { s = await shop(w, { round: true }) })
after(() => { if (process.env.RECORD) writeFileSync(process.env.RECORD, JSON.stringify(record, null, 1)) })

for (const [name, k] of Object.entries(KINDS)) describe(name, () => {
  const net = k.whole - k.tax, halfNet = k.half - k.halfTax, C = 1100, amount = k.half / 1000, low = k.halfTax ? { tax: k.halfTax / 1000, confirmed: true } : {}
  const SALE = none({ paymob_clearing: k.whole, sales_website: -net, tax_payable: -k.tax, cogs: 2 * C, inventory: -2 * C }), AWAY = { paymob_clearing: k.whole - k.half }
  before(async () => { await w.vat(2, ...k.vat); await w.q('update businesses set order_notes_and_edits_enabled = $1 where id = 2', [!!k.edits]) })
  /** Buys, is refunded a half, and goes through the steps. After each one the whole order's mark on the books is compared */
  // Editing of invoices changes only how a debt is collected and how a piece is taken off: those paths are walked for it
  const path = (title, steps, { old = 0, settled = false, edits = false } = {}) => (!k.edits || edits) && test(title, async () => {
    const start = await balances(), had = await stock(), i = await s.awaited(); i.cents = k.whole; await s.notice(i); Object.assign(i, await w.one('select o.id order_id, o.number from store_payment_intents i join orders o on o.id = i.order_id where i.id = $1', [i.id])); const line = { merchant: name, path: title, steps: [] }
    if (old) await w.q("update orders set ordered_at = ordered_at - $2::interval where id = $1", [i.order_id, `${old} days`])
    if (settled) { await s.pay([i], 0, k.whole / 1000); assert.equal((await s.last()).status, 'posted') }
    const see = async (step, want, pieces) => { if (settled) want = none({ ...want, paymob_clearing: (want.paymob_clearing ?? 0) - k.whole, bank: k.whole }); const now = minus(await balances(), start); assert.deepEqual(now, want, `${title}: ${step}`); assert.equal((await stock()) - had, pieces, `${title}: ${step}: the shelf`); await sound(`${title}: ${step}`); line.steps.push({ step, books: now, stock: pieces }) }
    await see('البيع', SALE, -2); const r = await back(i, k.half); await see('أكّدت Paymob الاسترجاع', none({ ...SALE, ...AWAY, [HELD]: k.half }), -2)
    for (const [step, act, want, pieces = -2] of steps) { await act(i, r); await see(step, none(want), pieces) }
    record.push(line)
  })
  const piece = async (i, sound_ = true) => [{ id: await one('select id from order_items where order_id = $1', [i.order_id]), quantity: 1, sound: sound_ }]
  const debt = ['العميل ما زال مطالبًا', (i, r) => treat(r, { kind: 'debt', amount }), { ...SALE, ...AWAY, receivable: k.half }]
  const paid = ['دفع ما عليه نقدًا', async (i) => { await s.owner.post(k.edits ? `/admin/orders/${i.number}/balance` : `/admin/finance/paymob-treatments/${(await s.owner.get(`/admin/orders/${i.number}`)).json.props.refundDebt}/collect`, { payment_method: 'نقدي', reason: 'دفع' }); await fine('collect') }, { ...SALE, ...AWAY, cash: k.half }]
  const cancelled = ['أُلغي الطلب كله', async (i) => { await w.q("update orders set status = 'قيد التجهيز' where id = $1", [i.order_id]); await s.cancel(i); await fine('cancel') }, {}, 0]
  const waits = ['تراجع', (i, r) => undo(r), { ...SALE, ...AWAY, [HELD]: k.half }]
  const lowered = ['خُفّض السعر', (i, r) => treat(r, { kind: 'reduction', amount, basis: 'discount', ...low }), { ...SALE, ...AWAY, sales_returns: halfNet, tax_payable: -(k.tax - k.halfTax) }]
  const gift = ['تعويض', (i, r) => treat(r, { kind: 'compensation', amount }), { ...SALE, ...AWAY, other_expenses: k.half }]
  const came = ['رجعت قطعة سليمة', async (i, r) => treat(r, { kind: 'reduction', amount, basis: 'return', pieces: await piece(i), ...low }), { ...SALE, ...AWAY, sales_returns: halfNet, tax_payable: -(k.tax - k.halfTax), cogs: C, inventory: -C }, -1]
  path('ما زال مطالبًا، ثم دفع', [debt, paid], { edits: true })
  path('ما زال مطالبًا، ثم تراجع', [debt, waits])
  path('ما زال مطالبًا، ثم أُلغي الطلب', [debt, cancelled])
  path('ما زال مطالبًا ودفع، ثم أُلغي الطلب', [debt, paid, cancelled], { edits: true })
  path('خُفّض السعر، ثم تراجع، ثم تعويض', [lowered, waits, gift])
  path('خُفّض السعر، ثم أُلغي الطلب', [lowered, cancelled])
  path('تعويض، ثم أُلغي الطلب', [gift, cancelled])
  path('رجعت قطعة في يوم البيع', [['صُحّح الطلب من صفحته', (i) => s.oneBack(i), { paymob_clearing: k.whole - k.half, sales_website: -(net - halfNet), tax_payable: -(k.tax - k.halfTax), cogs: C, inventory: -C }, -1]], { edits: true })
  path('أُلغي الطلب كله مباشرة', [cancelled])
  path('رجعت قطعة بعد أيام، ثم تراجع', [came, waits], { old: 3 })
  path('رجعت قطعة بعد أيام، ثم أُلغي الطلب', [came, cancelled], { old: 3 })
  path('رجعت قطعة تالفة بعد أيام', [['رجعت قطعة تالفة', async (i, r) => treat(r, { kind: 'reduction', amount, basis: 'return', pieces: await piece(i, false), ...low }), { ...came[2], cogs: 2 * C, inventory: -2 * C }]], { old: 3 })
  path('بعد التسوية: ما زال مطالبًا، ثم دفع', [debt, paid], { settled: true })
  path('بعد التسوية: رجعت قطعة بعد أيام', [came], { old: 3, settled: true })
})

describe('two doors, two people, two shelves', () => {
  before(async () => { await w.vat(2, 5); await w.q('update businesses set order_notes_and_edits_enabled = false where id = 2') })
  const old = (i) => w.q("update orders set ordered_at = ordered_at - interval '2 days' where id = $1", [i.order_id]), item = (i) => one('select id from order_items where order_id = $1', [i.order_id]), said = async () => Object.values(await s.errors()).flat().join()
  const goods = async (i) => ({ kind: 'reduction', amount: 5.25, basis: 'return', tax: 0.25, confirmed: true, pieces: [{ id: await item(i), quantity: 1, sound: true }] })
  test('handled, and then a piece is taken off the same day: refused at both doors until it is undone, so nothing is deducted twice', async () => {
    for (const body of [{ kind: 'compensation', amount: 5.25 }, { kind: 'reduction', amount: 5.25, basis: 'discount' }]) for (const edits of [false, true]) {
      await w.q('update businesses set order_notes_and_edits_enabled = $1 where id = 2', [edits]); const i = await s.bought(), r = await back(i, 5250); await treat(r, body); const had = await w.print(2)
      for (const door of ['admin', 'pos']) { await s.owner.put(`/${door}/orders/${i.number}/items/${await item(i)}`, { quantity: 1, reason: 'رجّع قطعة', settle: 'refunded', payment_method: 'بطاقة' }); assert.match(await said(), /مرتين/, door) }
      const now = await w.print(2); assert.deepEqual(Object.keys(had).filter((t) => had[t] !== now[t] && t !== 'activity_logs'), []); await undo(r); await s.oneBack(i); await sound('undone, then corrected')
    }
    await w.q('update businesses set order_notes_and_edits_enabled = false where id = 2')
  })
  test('a piece comes back while the till sells the same product: both finish', async () => {
    const lines = []; for (let n = 0; n < 4; n++) { const i = await s.bought(); await old(i); lines.push([await back(i, 5250), await goods(i)]) }
    const sent = await w.together(async (hold) => { await hold('select id from products where id = $1 for update', [s.rose]); const act = s.owner.post(`/admin/finance/paymob-refunds/${lines[0][0]}/treat`, { reason: 'رجعت', token: crypto.randomUUID(), returned_on: today(), ...lines[0][1] }); await new Promise((d) => setTimeout(d, 700)); await hold('select id from businesses where id = 2 for update'); return { act } }); await sent.act; await fine('one waits for the other')
    const buys = await Promise.all([1, 2, 3].map(() => s.awaited())); await Promise.all([...lines.slice(1).map(([r, body]) => s.owner.post(`/admin/finance/paymob-refunds/${r}/treat`, { reason: 'رجعت', token: crypto.randomUUID(), returned_on: today(), ...body })), ...buys.map((i) => s.notice(i))]); assert.equal(await one('select count(*)::int from paymob_refund_treatments where paymob_refund_id = any($1) and undone_at is null', [lines.map((l) => l[0])]), 4); await sound('together')
  })
  test('the piece that came back was sold again: its return cannot be undone, and no shelf goes below zero', async () => {
    const i = await s.bought(); await old(i); const r = await back(i, 5250); await treat(r, await goods(i)); const [all, shelf] = await w.shelf(s.rose, [3]); await w.q('update products set quantity = 0 where id = $1', [s.rose]); await w.q('update branch_stocks set quantity = 0 where product_id = $1 and branch_id = 3', [s.rose])
    const t = await one('select max(id) from paymob_refund_treatments where paymob_refund_id = $1', [r]); await s.owner.post(`/admin/finance/paymob-treatments/${t}/undo`); assert.match(await said(), /بيعت/); assert.equal(await one('select quantity from products where id = $1', [s.rose]), 0); await w.q('update products set quantity = $2 where id = $1', [s.rose, all]); await w.q('update branch_stocks set quantity = $2 where product_id = $1 and branch_id = 3', [s.rose, shelf]); await undo(r); await sound('undone')
  })
  test('the sales report takes the cost of the returned piece off, as the books do, in the branch of the order', async () => {
    const report = async () => ((p) => p.totals ?? p.summary)((await s.owner.get('/admin/reports/sales')).json.props), i = await s.bought(); await old(i); const r = await back(i, 5250), a = await report(), b = await balances(); await treat(r, await goods(i)); const c = await report(), d = minus(await balances(), b); assert.equal(Math.round((c.cogs - a.cogs) * 1000), -1100); assert.equal(d.cogs, -1100); assert.equal(Math.round((c.profit - a.profit) * 1000), -(d.sales_returns + d.cogs))
    assert.equal(await one("select e.branch_id from journal_entries e join paymob_refund_treatments t on t.journal_entry_id = e.id where t.paymob_refund_id = $1", [r]), 3)
  })
  test('a product deleted since has no shelf: it is said, and its cost does not come back alone', async () => { const i = await s.bought(); await old(i); const r = await back(i, 5250), body = await goods(i); await w.q('update products set deleted_at = now() where id = $1', [s.rose]); await s.owner.post(`/admin/finance/paymob-refunds/${r}/treat`, { reason: 'رجعت', token: crypto.randomUUID(), returned_on: today(), ...body }); assert.match(await said(), /أصنافك/); body.pieces[0].sound = false; await treat(r, body); await w.q('update products set deleted_at = null where id = $1', [s.rose]); await sound('deleted') })
  test('a debt is collected in the branch of its order only', async () => { const i = await s.bought(), r = await back(i, 5250); await treat(r, { kind: 'debt', amount: 5.25 }); const id = await one('select max(id) from paymob_refund_treatments', []), other = await one('insert into branches (business_id, name, created_at, updated_at) values (2, $1, now(), now()) returning id', ['آخر']); await s.owner.get(`/admin/branch/${other}/switch`); assert.equal((await s.owner.post(`/admin/finance/paymob-treatments/${id}/collect`, { payment_method: 'نقدي', reason: 'دفع' })).status, 404); s.owner = await w.as('admin_b'); await s.owner.post(`/admin/finance/paymob-treatments/${id}/collect`, { payment_method: 'نقدي', reason: 'دفع' }); await fine('collect'); assert.equal(await one('select balance_due::text from orders where id = $1', [i.order_id]), '0.000') })
})

describe('what is refused, and what leaves no mark', () => {
  before(async () => { await w.vat(2, 5); await w.q('update businesses set order_notes_and_edits_enabled = false where id = 2') })
  const item = (i) => one('select id from order_items where order_id = $1', [i.order_id]), said = async () => Object.values(await s.errors()).flat().join()
  const ask = async (r, body) => { const had = await w.print(2); await s.owner.post(`/admin/finance/paymob-refunds/${r}/treat`, { kind: 'reduction', amount: 5.25, basis: 'return', reason: 'رجعت', token: crypto.randomUUID(), returned_on: today(), ...body }); const why = await said(), now = await w.print(2); if (why) assert.deepEqual(Object.keys(had).filter((t) => had[t] !== now[t] && t !== 'activity_logs'), []); return why }
  test('a piece has one door: the page of the order on its day, the credit note after it; and never comes back twice', async () => {
    const i = await s.bought(), r = await back(i, 5250), pieces = [{ id: await item(i), quantity: 1, sound: true }]; assert.match(await ask(r, { pieces }), /يُصحَّح من صفحته/); assert.equal((await s.page()).position.refunds.find((q) => q.id === r).decide.pieces, undefined)
    await w.q("update orders set ordered_at = ordered_at - interval '2 days' where id = $1", [i.order_id]); assert.deepEqual((await s.page()).position.refunds.find((q) => q.id === r).decide.pieces.map((p) => p.left), [2]); assert.match(await ask(r, {}), /اختر القطع/); assert.match(await ask(r, { pieces: [{ ...pieces[0], quantity: 3 }] }), /بقي من/)
    const other = await s.bought(); assert.match(await ask(r, { pieces: [{ ...pieces[0], id: await item(other) }] }), /ليست من هذا الطلب/); assert.equal(await ask(r, { amount: 2, pieces: [{ ...pieces[0], quantity: 2 }] }), ''); assert.match(await ask(r, { amount: 2, pieces }), /بقي من/); await sound('twice')
  })
  test('the tax return of its month was filed: the order cannot be cancelled, and its goods come back by a credit note of today', async () => {
    const i = await s.bought(), had = await stock(); await w.q("update orders set ordered_at = ordered_at - interval '2 days' where id = $1", [i.order_id]); const yesterday = new Date(Date.parse(today()) - 86400e3).toISOString().slice(0, 10); await w.q("insert into settings (business_id, key, value) values (2, 'vat_filed_through', $1)", [yesterday])
    const closed = () => w.one("select count(*)::int n, sum(l.debit) d from journal_entries e join journal_lines l on l.journal_entry_id = e.id where e.business_id = 2 and e.entry_date <= $1", [yesterday]), was = await closed(), r = await (async () => { await s.back(i, 10500, { created_at: `${yesterday}T09:00:00.000000` }); return one('select max(id) from paymob_refunds') })()
    await s.cancel(i); assert.match(await said() + JSON.stringify((await s.owner.get('/admin/expenses')).json.props.flash ?? ''), /إقرار/); assert.equal(await ask(r, { amount: 10.5, tax: 0.5, confirmed: true, pieces: [{ id: await item(i), quantity: 2, sound: true }] }), ''); assert.deepEqual(await closed(), was, 'a filed month was written in'); assert.equal(await stock(), had + 2); assert.deepEqual((await w.one('select refunded_at::date::text a, entered_on::text b from paymob_refunds where id = $1', [r])), { a: yesterday, b: today() }); await w.q("delete from settings where key = 'vat_filed_through'"); await sound('filed')
  })
  test('article 48: the goods and the money both back within three months of the sale; the day it is written here does not count', async () => {
    const i = await s.bought(), r = await back(i, 5250), ago = (n) => new Date(Date.parse(today()) - n * 86400e3).toISOString().slice(0, 10), body = { tax: 0.25, confirmed: true, pieces: [{ id: await item(i), quantity: 1, sound: true }] }, when = (sold, refunded) => Promise.all([w.q('update orders set ordered_at = $2 where id = $1', [i.order_id, `${sold} 10:00:00`]), w.q('update paymob_refunds set refunded_at = $2 where id = $1', [r, `${refunded} 09:00:00`])])
    await when(ago(120), ago(60)); assert.match(await ask(r, { ...body, returned_on: null }), /تاريخ رجوع/); assert.match(await ask(r, { ...body, returned_on: ago(10) }), /ثلاثة أشهر/); assert.match(await ask(r, { ...body, returned_on: ago(121) }), /قبل تاريخ البيع/); await when(ago(120), ago(10)); assert.match(await ask(r, { ...body, returned_on: ago(60) }), /ثلاثة أشهر/, 'the money came late')
    await when(ago(120), ago(60)); assert.equal(await ask(r, { ...body, returned_on: ago(61) }), ''); const t = await w.one('select id, tax, confirmed from paymob_refund_treatments where paymob_refund_id = $1 and undone_at is null', [r]); assert.equal(t.tax, '0.250'); assert.ok(t.confirmed.includes(ago(61)) && t.confirmed.includes(ago(60)), t.confirmed)
    // Articles 155 and 144: what the adjusting document must carry
    await w.q("update businesses set address = 'مسقط، الخوير' where id = 2"); await w.q("insert into settings (business_id, key, value) values (2, 'vat_number', 'OM1100000001')"); const paper = (await s.owner.get(`/admin/finance/paymob-treatments/${t.id}/note`)).text
    for (const v of ['مستند معدل', 'مسقط، الخوير', 'OM1100000001', i.number, ago(120), today(), 'Mona Said', '× 1', '10.500', '0.500', '5.000', '5%', '0.250', '5.250']) assert.ok(paper.includes(v), `${v} is not on the paper`); await w.q("delete from settings where business_id = 2 and key = 'vat_number'"); await sound('article 48')
  })
  test('goods of a boutique are not returned here, and lowering their price leaves its account as it was', async () => {
    const box = await one("insert into boutiques (business_id, name, commission_rate, active, created_at, updated_at) values (2, 'بوتيك', 20, true, now(), now()) returning id"); await w.q('update businesses set boutiques_enabled = true where id = 2'); await w.q('update products set boutique_id = $1 where id = $2', [box, s.rose]); const i = await s.bought(), r = await back(i, 5250); await w.q("update orders set ordered_at = ordered_at - interval '2 days' where id = $1", [i.order_id]); await w.q('update products set boutique_id = null where id = $1', [s.rose])
    assert.equal(await one('select boutique_id from order_items where order_id = $1', [i.order_id]), box); assert.match(await ask(r, { pieces: [{ id: await item(i), quantity: 1, sound: true }] }), /أمانة لبوتيك، ولا ترجع وحدها/); const had = (await balances()).boutique_payable; assert.equal(await ask(r, { basis: 'discount' }), ''); assert.equal((await balances()).boutique_payable, had); await sound('boutique')
  })
  test('a tax that was not lowered stays declared: the VAT report keeps the value it was reckoned on, and the sales are less', async () => {
    const vat = async () => { const v = (await s.owner.get('/admin/reports/vat')).json.props.summary; return [v.taxable, v.output].map((n) => Math.round(n * 1000)) }, i = await s.bought(), a = await vat(), r = await back(i, 5250), start = await balances(); assert.equal(await ask(r, { basis: 'discount' }), ''); assert.deepEqual(await vat(), a); assert.deepEqual(minus(await balances(), start), { sales_returns: 5250, [HELD]: -5250 })
    const j = await s.bought(), b = await vat(), q = await back(j, 5250); assert.equal(await ask(q, { basis: 'discount', tax: 0.25, confirmed: true }), ''); const c = await vat(); assert.deepEqual([c[0] - b[0], c[1] - b[1]], [-5000, -250])
  })
  test('an invoice paid by its link: owed again, lowered or compensated, it says what its customer owes and no more', async () => {
    for (const [body, books, owes] of [[{ kind: 'debt' }, { receivable: 5250 }, 5.25], [{ kind: 'credit', tax: 0.25, confirmed: true }, { sales_returns: 5000, tax_payable: 250 }, 0], [{ kind: 'compensation' }, { other_expenses: 5250 }, 0]]) {
      const l = await s.linked(), start = await balances(), before_ = (await s.owner.get('/admin/finance/receivables')).json.props.totals?.total, r = await back(l, 5250); assert.deepEqual(minus(await balances(), start), { [HELD]: 5250, paymob_clearing: -5250 }); if (body.kind === 'credit') assert.match(await ask(r, { ...body, tax: 0 }), /تعديل ضريبتها/); assert.equal(await ask(r, body), ''); assert.deepEqual(minus(await balances(), start), { ...books, paymob_clearing: -5250 }, JSON.stringify(body)); const now = (await s.owner.get('/admin/finance/receivables')).json.props.totals?.total; if (now !== undefined) assert.equal(Math.round((now - before_) * 1000), owes * 1000); await sound(JSON.stringify(body))
    }
  })
  test('a merchant whose switch is off, or who had no refund: no new account, and nothing written', async () => { assert.equal(await one("select count(*)::int from accounts where business_id <> 2 and system_key = $1", [HELD]), 0); assert.equal(await one("select count(*)::int from accounts where business_id = 2 and system_key = $1", [HELD]), 1); assert.equal(await one("select count(*)::int from journal_entries where business_id <> 2 and source like '%Paymob%'"), 0) })
})

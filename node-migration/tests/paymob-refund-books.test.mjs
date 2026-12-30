// What a refund is in the books: recognised the moment Paymob says it, then decided by the owner, each decision with its
// document. Shop 2 is registered for VAT, shop 1 is not. An order or an invoice is 10.000 + 0.500 = 10.500; half is 5.250.
// Amounts in baisa, minus is credit.
import assert from 'node:assert/strict'
import { before, describe, test } from 'node:test'
import { today, world } from './kit.mjs'
import { DOOR, shop } from './paymob-shop.mjs'

const ON = { PAYMOB_REFUND_LOG: 'all', PAYMOB_REFUND_SETTLE: 'all', PAYMOB_BANK_MATCH: 'all', PAYMOB_PARTIAL_COLLECT: 'all', PAYMOB_REFUND_ENTRY: 'all', PAYMOB_FEE_TAX: 'all' }
const w = await world({ connections: 5, env: ON }), one = async (sql, p) => Object.values(await w.one(sql, p))[0]; let s
const back = async (i, cents = i.cents, more) => { await s.back(i, cents, { created_at: `${today()}T09:00:00.000000`, ...more }); return one('select max(id) from paymob_refunds') }
const treat = (id, body, who = s.owner) => who.post(`/admin/finance/paymob-refunds/${id}/treat`, { reason: 'بطلب العميل', token: crypto.randomUUID(), returned_on: today(), ...body }), ok = async (act) => { await act; assert.deepEqual(await s.errors(), {}) }
const no = async (act, field = 'amount') => { const had = await w.print(2); await act(); const e = await s.errors(); assert.ok(e[field] ?? Object.keys(e).length, 'not refused'); const now = await w.print(2); assert.deepEqual(Object.keys(had).filter((t) => had[t] !== now[t] && t !== 'activity_logs'), []); return Object.values(e).flat().join() }
const HELD = 'paymob_refunds_pending'
const balances = async () => Object.fromEntries((await w.q("select a.system_key k, (sum(l.debit - l.credit) * 1000)::int v from journal_lines l join accounts a on a.id = l.account_id where a.business_id = 2 group by 1")).map((x) => [x.k, x.v]))
const change = async (act) => { const a = await balances(); await act(); const b = await balances(); return Object.fromEntries(Object.keys(b).map((k) => [k, b[k] - (a[k] ?? 0)]).filter(([, v]) => v)) }
const stock = async () => (await w.shelf(s.rose, [3]))[0], row = async (id) => (await s.page()).position.refunds.find((r) => r.id === id)
/** Whatever was done: the balance is explained, the customers' account agrees with what they owe, everything balances */
const sound = async () => { await w.sound(); const p = (await s.page()).position; assert.equal(((await balances())[HELD] ?? 0) / 1000, p.undecided.amount, 'the temporary account'); assert.equal(p.unexplained, 0); assert.equal((p.waiting.amount + p.owed.amount + p.apart.amount).toFixed(3), p.balance.toFixed(3)); const r = (await s.owner.get('/admin/finance/receivables')).json.props; const rec = r.reconciliation ?? r.reconcile; assert.ok(rec, Object.keys(r).join()); assert.equal(rec.balanced, true, JSON.stringify(rec)) }
const invoiceOwes = async (l) => one('select (total - coalesce((select sum(a.amount) from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id where a.customer_invoice_id = i.id and p.cancelled_at is null), 0) - coalesce((select sum(amount) from customer_credit_notes n where n.customer_invoice_id = i.id), 0))::numeric(12,3)::text from customer_invoices i where id = $1', [l.invoice])
/** An order of a shop without VAT: 10.000 */
const untaxed = async () => { const i = await s.awaited(); i.cents = 10000; await s.notice(i); return i }
before(async () => { s = await shop(w, { round: true }); await w.vat(1, null) })

describe('the moment Paymob says it', () => {
  test('recognised once, on its day, whatever repeats: it waits apart, Paymob holds less, and nobody owes anything; no sale, tax, stock or bank moves', async () => {
    for (const make of ['bought', 'linked']) { const i = await s[make](), had = await stock(), id = s.next(); let r; assert.deepEqual(await change(async () => { for (let n = 0; n < 3; n++) r = await back(i, 5250, { id }) }), { [HELD]: 5250, paymob_clearing: -5250 }); assert.equal(await stock(), had); const x = await row(r); assert.deepEqual([x.dates.refunded, x.dates.entered, x.handled, x.decide.left], [today(), today(), 'none', 5.25]) } await sound()
  })
  test('told days later: entered on the day it happened, while that month is open', async () => { const i = await s.bought(), r = await back(i, 5250, { created_at: '2026-12-24T09:00:00.000000' }), x = await row(r); assert.deepEqual([x.dates.refunded, x.dates.entered], ['2026-12-24', '2026-12-24']); assert.equal(await one('select entry_date from journal_entries where id = (select entry_id from paymob_refunds where id = $1)', [r]), '2026-12-24'); await ok(treat(r, { kind: 'compensation', amount: 5.25 })) })
  test('settled without waiting for the owner: the money moved, and what it was can be said later', async () => { const i = await s.bought(), r = await back(i); assert.deepEqual(await change(() => s.pay([i, `refund:${r}`], 0, 0)), {}); assert.equal((await s.last()).status, 'posted'); assert.ok((await row(r)).decide); assert.deepEqual(await change(() => s.cancel(i)), { sales_website: 10000, tax_payable: 500, [HELD]: -10500, cogs: -2200, inventory: 2200 }); assert.equal((await row(r)).handled, 'done'); await sound() })
  test('its month is closed: entered today, its own day kept; no closed month is written in', async () => {
    const i = await s.awaited(); await s.notice(i, { created_at: '2026-11-30T09:00:00.000000' }); await w.q("insert into settings (business_id, key, value) values (2, 'books_closed_through', $1)", [new Date(Date.parse(today()) - 3 * 86400e3).toISOString().slice(0, 10)]); const r = await back(i, 5250, { created_at: '2026-12-01T09:00:00.000000' }); await w.q("delete from settings where key = 'books_closed_through'")
    const x = await row(r); assert.deepEqual([x.dates.refunded, x.dates.entered], ['2026-12-01', today()]); assert.match(await one('select description from journal_entries where id = (select entry_id from paymob_refunds where id = $1)', [r]), /2026-12-01/); await ok(treat(r, { kind: 'compensation', amount: 5.25 })); await sound()
  })
  test('a refund from before the switch: nothing is written until its owner asks, then once', async () => {
    const i = await s.bought(); await w.q("update store_payment_intents set gateway_returns = jsonb_build_object('payment', gateway_returns::jsonb->'payment', '777001', jsonb_build_object('kind', 'child', 'cents', 5250, 'at', $2::text)) where id = $1", [i.id, today() + 'T08:00:00']); assert.deepEqual(await change(() => w.command(`${today()} 10:00:00`, 'paymob:refunds-sync')), {}); const r = await one("select id from paymob_refunds where provider_refund_id = '777001'"); assert.equal((await row(r)).recognise, true)
    assert.deepEqual(await change(async () => { for (let n = 0; n < 2; n++) await s.owner.post(`/admin/finance/paymob-refunds/${r}/recognise`) }), { [HELD]: 5250, paymob_clearing: -5250 }); await ok(treat(r, { kind: 'compensation', amount: 5.25 })); await sound()
  })
})

describe('what it was', () => {
  test('a debt again: the invoice owes 5.250, or all; its sale and tax stay, and the invoice itself is not touched', async () => {
    for (const cents of [5250, 10500]) { const l = await s.linked(), i = await w.one('select * from customer_invoices where id = $1', [l.invoice]), r = await back(l, cents); assert.deepEqual(await change(() => ok(treat(r, { kind: 'debt', amount: cents / 1000 }))), { receivable: cents, [HELD]: -cents }); assert.equal(await invoiceOwes(l), (cents / 1000).toFixed(3)); assert.deepEqual({ ...(await w.one('select * from customer_invoices where id = $1', [l.invoice])), updated_at: 0 }, { ...i, updated_at: 0 }); assert.equal((await row(r)).handled, 'done'); await sound() }
  })
  test('a debt again on an order of the website: 5.250 due, collected later in cash, though the shop was never given the editing of its invoices', async () => {
    const i = await s.bought(), r = await back(i, 5250); assert.deepEqual(await change(() => ok(treat(r, { kind: 'debt', amount: 5.25 }))), { receivable: 5250, [HELD]: -5250 }); assert.equal(await one('select balance_due::numeric(12,3)::text from orders where id = $1', [i.order_id]), '5.250'); await sound()
    assert.equal((await s.owner.post(`/admin/orders/${i.number}/balance`, { payment_method: 'نقدي', reason: 'حصّل الباقي' })).status, 404, 'the editing of invoices was opened'); const at = (await s.owner.get(`/admin/orders/${i.number}`)).json.props.refundDebt, url = `/admin/finance/paymob-treatments/${at}/collect`; assert.equal((await (await w.as('admin_a')).post(url, { payment_method: 'نقدي', reason: 'حصّل الباقي' })).status, 404); assert.deepEqual(await change(async () => { for (let n = 0; n < 2; n++) await s.owner.post(url, { payment_method: 'نقدي', reason: 'حصّل الباقي' }) }), { cash: 5250, receivable: -5250 }); assert.equal((await s.owner.get(`/admin/orders/${i.number}`)).json.props.refundDebt, undefined); await sound()
  })
  test('a credit note on the invoice, with the tax the owner writes: 5.000 of returns and 0.250 of tax; the invoice owes nothing', async () => {
    const l = await s.linked(), r = await back(l, 5250); assert.deepEqual(await change(() => ok(treat(r, { kind: 'credit', amount: 5.25, tax: 0.25, basis: 'return', confirmed: true }))), { sales_returns: 5000, tax_payable: 250, [HELD]: -5250 }); assert.equal(await invoiceOwes(l), '0.000'); const t = (await row(r)).treatments[0]; assert.match(t.number, /^CN-/); assert.equal(await one('select customer_invoice_id from customer_credit_notes where number = $1', [t.number]), l.invoice); await sound()
  })
  test('the price of an order lowered, its goods staying with the customer: a note that names the order, and no stock moves', async () => {
    const i = await s.bought(), o = await w.one('select total, tax, subtotal, status from orders where id = $1', [i.order_id]), r = await back(i, 2100), had = await stock(); assert.equal((await row(r)).decide.tax, 0.1)
    assert.deepEqual(await change(() => ok(treat(r, { kind: 'reduction', amount: 2.1, tax: 0.1, basis: 'discount', confirmed: true }))), { sales_returns: 2000, tax_payable: 100, [HELD]: -2100 }); assert.equal(await stock(), had); assert.deepEqual(await w.one('select total, tax, subtotal, status from orders where id = $1', [i.order_id]), o, 'the sale itself was changed'); const d = (await row(r)).treatments[0], url = `/admin/finance/paymob-treatments/${d.id}/note`; assert.match(d.number, /^RCN-/); await sound()
    // The paper: the original and its day, the value before and after, the tax
    const paper = (await s.owner.get(url)).text; for (const v of [d.number, i.number, '10.500', '2.000', '0.100', '8.400', 'بطلب العميل']) assert.ok(paper.includes(v), v); assert.equal((await (await w.as('admin_a')).get(url)).status, 404)
  })
  test('a compensation apart from the price: an expense, and neither tax nor sales nor stock', async () => { const i = await s.bought(), r = await back(i, 2100), had = await stock(); assert.deepEqual(await change(() => ok(treat(r, { kind: 'compensation', amount: 2.1 }))), { other_expenses: 2100, [HELD]: -2100 }); assert.equal(await stock(), had); await sound() })
  test('the goods came back: from the order itself, and the piece returns to the shelf', async () => { const i = await s.bought(), r = await back(i, 5250), had = await stock(); assert.deepEqual(await change(() => s.oneBack(i)), { sales_website: 5000, tax_payable: 250, [HELD]: -5250, cogs: -1100, inventory: 1100 }); assert.equal(await stock(), had + 1); assert.equal((await row(r)).handled, 'done'); await sound() })
  test('one refund, two decisions: 3.000 a compensation and 2.250 a debt; and not a baisa more', async () => { const i = await s.bought(), r = await back(i, 5250); await ok(treat(r, { kind: 'compensation', amount: 3 })); assert.equal((await row(r)).handled, 'part'); await no(() => treat(r, { kind: 'debt', amount: 2.251 })); await ok(treat(r, { kind: 'debt', amount: 2.25 })); await no(() => treat(r, { kind: 'compensation', amount: 0.001 })); await sound() })
  test('the same decision from three windows at one moment: once', async () => { const i = await s.bought(), r = await back(i, 5250); assert.deepEqual(await change(() => Promise.all([1, 2, 3].map(() => treat(r, { kind: 'compensation', amount: 5.25 })))), { other_expenses: 5250, [HELD]: -5250 }); await sound() })
  test('taken back: the entry is reversed, the refund waits again, and is decided otherwise', async () => {
    for (const body of [{ kind: 'compensation', amount: 5.25 }, { kind: 'reduction', amount: 5.25, tax: 0.25, basis: 'discount', confirmed: true }, { kind: 'debt', amount: 5.25 }]) { const i = await s.bought(), r = await back(i, 5250); assert.deepEqual(await change(async () => { await ok(treat(r, body)); const t = (await row(r)).treatments[0].id; for (let n = 0; n < 2; n++) await s.owner.post(`/admin/finance/paymob-treatments/${t}/undo`) }), {}); assert.equal((await row(r)).decide.left, 5.25); await ok(treat(r, { kind: 'compensation', amount: 5.25 })); await sound() }
  })
})

describe('the tax is never lowered by itself', () => {
  test('not without its condition, nor above its share, nor after three months, nor on a cancelled order', async () => {
    const i = await s.bought(), r = await back(i, 5250), body = { kind: 'reduction', amount: 5.25, tax: 0.25, basis: 'discount' }; assert.match(await no(() => treat(r, body)), /سياسة خصم/); assert.match(await no(() => treat(r, { ...body, basis: 'return' })), /البضاعة عادت/); await no(() => treat(r, { ...body, tax: 0.252, confirmed: true }))
    await w.q("update orders set ordered_at = ordered_at - interval '3 months 2 days' where id = $1", [i.order_id]); assert.match(await no(() => treat(r, { ...body, basis: 'return', confirmed: true })), /ثلاثة أشهر/); assert.deepEqual(await change(async () => ok(treat(r, { kind: 'reduction', amount: 5.25, basis: 'return', pieces: [{ id: await one('select id from order_items where order_id = $1', [i.order_id]), quantity: 1, sound: false }] }))), { sales_returns: 5250, [HELD]: -5250 }, 'without its tax it is allowed'); await sound()
  })
  test('a shop that is not registered has none to lower, and its fee carries none', async () => {
    await w.vat(2, null); const i = await untaxed(), r = await back(i, 5000)
    assert.equal((await row(r))?.decide?.tax ?? null, null); assert.match(await no(() => treat(r, { kind: 'reduction', amount: 5, tax: 0.2, basis: 'discount', confirmed: true })), /غير مسجّل/); await w.vat(2, 5); await ok(treat(r, { kind: 'compensation', amount: 5 })); await sound()
  })
})

describe('the fees of Paymob', () => {
  const settled = (id) => w.one('select fee, fee_returned, fee_tax, fee_tax_deductible from paymob_settlements where id = $1', [id])
  test('kept with the refund: an expense; given back later: less of it, and what was given back is written', async () => {
    const [a, b] = [await s.bought(), await s.bought()], r = await back(a); assert.deepEqual(await change(() => s.pay([a, b, `refund:${r}`], 0.42, 10.08)), { bank: 10080, payment_gateway_fees: 420, paymob_clearing: -10500 }); const c = await s.bought()
    assert.deepEqual(await change(() => s.pay([c], 0.21, 10.5, { fee_returned: 0.21, reference: 'PM-9' })), { bank: 10500, paymob_clearing: -10500 }); assert.deepEqual(await settled((await s.last()).id), { fee: '0.000', fee_returned: '0.210', fee_tax: null, fee_tax_deductible: false }); const d = await s.bought(); assert.deepEqual(await change(() => s.pay([d], 0, 10.71, { fee_returned: 0.21, reference: 'PM-10' })), { bank: 10710, payment_gateway_fees: -210, paymob_clearing: -10500 }, 'more given back than taken, with no refund in it'); await ok(treat(r, { kind: 'compensation', amount: 10.5 })); await sound()
  })
  test('its tax: apart only with its invoice, its date and the word of a registered shop; read by the VAT report; never twice', async () => {
    const vat = async () => (await s.owner.get('/admin/reports/vat')).json.props.summary, had = await vat(), a = await s.bought(), body = { fee_tax: 0.02, fee_invoice: 'PINV-1', fee_invoice_date: today(), fee_tax_deductible: true }
    await no(() => s.pay([a], 0.42, 10.08, { ...body, fee_invoice_date: null }), 'items'); await no(() => s.pay([a], 0.42, 10.08, { ...body, fee_invoice: '' }), 'items'); assert.deepEqual(await change(() => s.pay([a], 0.42, 10.08, body)), { bank: 10080, payment_gateway_fees: 400, tax_input: 20, paymob_clearing: -10500 }); const now = await vat(); assert.equal((now.input - had.input).toFixed(3), '0.020')
    const b = await s.bought(); assert.match(await no(() => s.pay([b], 0.42, 10.08, body), 'items'), /مرّتين/); assert.deepEqual(await change(() => s.pay([b], 0.42, 10.08, { fee_tax: 0.02, fee_invoice: 'PINV-2' })), { bank: 10080, payment_gateway_fees: 420, paymob_clearing: -10500 }, 'without the word of the owner it stays in the expense')
    await w.vat(2, null); const c = await untaxed(); assert.match(await no(() => s.pay([c], 0.42, 9.58, { ...body, fee_invoice: 'PINV-3' }), 'items'), /غير مسجّل/); await w.vat(2, 5); await sound()
  })
})

describe('what the reports say', () => {
  test('the returns are shown apart, each with its original, and the net is the net of the books', async () => {
    const page = async () => (await s.owner.get(`/admin/finance/sales-returns?from=${today()}&to=${today()}`)).json.props, had = await page(); const [a, b] = [await s.bought(), await s.bought()], l = await s.linked(), [ra, , rl] = [await back(a, 2100), await back(b, 5250), await back(l, 5250)]
    await ok(treat(ra, { kind: 'reduction', amount: 2.1, tax: 0.1, basis: 'discount', confirmed: true })); await s.oneBack(b); await ok(treat(rl, { kind: 'credit', amount: 5.25, tax: 0.25, basis: 'return', confirmed: true })); const now = await page(); assert.deepEqual([now.totals.returns - had.totals.returns, Math.round((now.totals.tax - had.totals.tax) * 1000), now.totals.gross - had.totals.gross].map((v) => Math.round(v * 1000) / 1000), [12, 600, 30])
    const of = (n) => now.rows.find((r) => r.original === n); assert.deepEqual([of(a.number).net, of(a.number).tax, of(a.number).document.slice(0, 4), of(b.number).net, of(b.number).document], [2, 0.1, 'RCN-', 5, null]); assert.ok(of(b.number).refund); const inv = await one('select number from customer_invoices where id = $1', [l.invoice]); assert.equal(of(inv).net, 5); assert.equal(now.totals.net.toFixed(3), (await one("select sum(l.credit - l.debit)::numeric(12,3)::text from journal_lines l join accounts a on a.id = l.account_id join journal_entries e on e.id = l.journal_entry_id where a.business_id = 2 and a.system_key in ('sales', 'sales_website', 'sales_returns') and e.entry_date = $1", [today()]))); await sound()
  })
  test('what is owed to Paymob is a liability only after its statement said so; no entry and no movement of the bank', async () => {
    const waits = (await s.owner.get(DOOR + '/candidates')).json.payouts; await s.pay(waits, 0, Math.round(waits.reduce((t, p) => t + p.amount * 1000, 0)) / 1000); assert.equal((await s.last()).status, 'posted', JSON.stringify([await s.last(), await s.errors()])); assert.equal(await s.clearing(), '0.000'); const a = await s.bought(); await s.pay([a], 0, 10.5); await back(a); assert.equal(await s.clearing(), '-10.500')
    const sheet = async () => (await s.owner.get('/admin/finance/balance-sheet')).json.props, name = /مستحق لـPaymob/, x = await sheet(); assert.deepEqual([x.paymob, x.balanced, x.assets.find((r) => r.code === '1360').amount, x.liabilities.some((r) => name.test(r.name))], [{ amount: 10.5, matched: false }, true, -10.5, false])
    assert.deepEqual(await change(() => s.owner.post('/admin/finance/paymob-statement-checks', { stated_on: today(), stated: -10.5 })), {}); const y = await sheet(); assert.deepEqual([y.paymob.matched, y.balanced, y.assets.some((r) => r.code === '1360'), y.liabilities.find((r) => name.test(r.name)).amount, (y.totalAssets - x.totalAssets).toFixed(3)], [true, true, false, 10.5, '10.500'])
  })
})

describe('what comes after a decision', () => {
  test('an order owing again, then corrected or cancelled: the debt is counted once', async () => {
    await w.q('update businesses set order_notes_and_edits_enabled = true where id = 2'); const start = await balances()
    for (const then of ['oneBack', 'cancel']) { const i = await s.bought(), r = await back(i, 5250); await ok(treat(r, { kind: 'debt', amount: 5.25 })); await sound(); await s[then](i); await sound(); if (then === 'oneBack') { const t = (await row(r)).treatments[0]; await s.owner.post(`/admin/finance/paymob-treatments/${t.id}/undo`); assert.match(Object.values(await s.errors()).flat().join(), /عُدّل الطلب/); await sound() } }
    assert.equal((await balances()).receivable - (start.receivable ?? 0) <= 0, true, 'a customer still owes for goods that came back')
  })
  test('a price lowered or a compensation given, then the whole order cancelled: neither is left over', async () => {
    for (const body of [{ kind: 'reduction', amount: 5.25, tax: 0.25, basis: 'discount', confirmed: true }, { kind: 'compensation', amount: 5.25 }]) {
      const start = await balances(), i = await s.bought(), r = await back(i, 5250); await ok(treat(r, body)); await s.cancel(i); const t = await w.one('select undone_at, journal_entry_id from paymob_refund_treatments where paymob_refund_id = $1', [r]); assert.ok(t.undone_at, body.kind); assert.ok(await one('select count(*)::int from journal_entries where reverses_id = $1', [t.journal_entry_id])); const end = await balances(); for (const k of ['sales_returns', 'other_expenses', 'sales_website', 'tax_payable', 'receivable']) assert.equal((end[k] ?? 0) - (start[k] ?? 0), 0, `${body.kind} ${k}`); assert.equal((end.paymob_clearing ?? 0) - (start.paymob_clearing ?? 0), 0, 'the cancelled order left the balance'); await sound()
    }
  })
  test('the same window sent twice, one after the other or together, for a part of the refund: written once; the same key for another thing is refused', async () => {
    const i = await s.bought(), r = await back(i, 5250), token = crypto.randomUUID(), body = { kind: 'compensation', amount: 1, token }; assert.deepEqual(await change(async () => { await Promise.all([treat(r, body), treat(r, body)]); await ok(treat(r, body)) }), { other_expenses: 1000, [HELD]: -1000 }); await no(() => treat(r, { ...body, amount: 2 })); await no(() => treat(r, { ...body, token: undefined }), 'token'); await sound()
  })
  test('two refunds of one order: a decision takes no more than its own', async () => { const i = await s.bought(), r = await back(i, 2100); await back(i, 5250); await no(() => treat(r, { kind: 'compensation', amount: 2.101 })); await ok(treat(r, { kind: 'compensation', amount: 2.1 })); await sound() })
  test('a refund that was decided is not removed from the log, and one that was not leaves nothing behind', async () => {
    const i = await s.linked(), r = await back(i, 5250); await ok(treat(r, { kind: 'compensation', amount: 5.25 })); await w.q("update paymob_refunds set source = 'manual' where id = $1", [r]); const url = `/admin/finance/paymob-refunds/${r}/remove`; assert.match(await no(() => s.owner.post(url), 'number'), /تراجع عن معالجته/); assert.ok(await one('select count(*)::int from paymob_refunds where id = $1', [r]), 'removed'); await sound()
    const t = (await row(r)).treatments[0].id; assert.deepEqual(await change(async () => { await s.owner.post(`/admin/finance/paymob-treatments/${t}/undo`); await s.owner.post(url) }), { other_expenses: -5250, paymob_clearing: 5250 }); assert.equal(await one('select count(*)::int from paymob_refunds where id = $1', [r]), 0); await sound()
  })
  test('deciding and cancelling at one moment: both finish, and the books stand', async () => { for (let n = 0; n < 4; n++) { const i = await s[n % 2 ? 'linked' : 'bought'](), r = await back(i, 5250); await Promise.all([treat(r, { kind: 'compensation', amount: 5.25 }), n % 2 ? s.uncollect(i) : s.cancel(i)]); await sound() } })
  test('taken back in a later month: the month of the note stays as it was reported', async () => {
    const page = async (from, to) => (await s.owner.get(`/admin/finance/sales-returns?from=${from}&to=${to}`)).json.props.totals, i = await s.bought(), r = await back(i, 2100); await ok(treat(r, { kind: 'reduction', amount: 2.1, tax: 0.1, basis: 'discount', confirmed: true })); const t = (await row(r)).treatments[0].id, e = await one('select journal_entry_id from paymob_refund_treatments where id = $1', [t])
    await w.q("update journal_entries set entry_date = '2026-10-15' where id = $1", [e]); const had = await page('2026-10-01', '2026-10-31'), now = await page(today(), today()); assert.equal(had.returns, 2); await s.owner.post(`/admin/finance/paymob-treatments/${t}/undo`); assert.deepEqual(await page('2026-10-01', '2026-10-31'), had); assert.equal(((await page(today(), today())).returns - now.returns).toFixed(3), '-2.000')
  })
  test('an entry of the neighbour is never reversed', async () => { const i = await s.bought(), r = await back(i, 2100); await ok(treat(r, { kind: 'compensation', amount: 2.1 })); const t = await w.one('select id, journal_entry_id from paymob_refund_treatments where paymob_refund_id = $1', [r]), foreign = await one("insert into journal_entries (business_id, number, entry_date, description, source) values (1, 'JE-foreign', $1, 'x', 'x') returning id", [today()]); await w.q('update paymob_refund_treatments set journal_entry_id = $2 where id = $1', [t.id, foreign]); await no(() => s.owner.post(`/admin/finance/paymob-treatments/${t.id}/undo`)); assert.equal(await one('select count(*)::int from journal_entries where reverses_id = $1', [foreign]), 0); await w.q('update paymob_refund_treatments set journal_entry_id = $2 where id = $1', [t.id, t.journal_entry_id]); await w.q('delete from journal_entries where id = $1', [foreign]) })
  test('the switch put off after use: what was recognised is still given back when the order is corrected, and the reports do not change', async () => {
    const i = await s.bought(), r = await back(i, 5250), vat = async () => (await s.owner.get('/admin/reports/vat')).json.props.summary, a = await s.bought(); await s.pay([a], 0.42, 10.08, { fee_tax: 0.02, fee_invoice: 'PINV-OFF', fee_invoice_date: today(), fee_tax_deductible: true }); const had = await vat(); assert.ok(had.input > 0)
    await w.turn(null, { env: { PAYMOB_REFUND_ENTRY: '', PAYMOB_FEE_TAX: '' } }); s.owner = await w.as('admin_b'); assert.deepEqual(await change(() => s.oneBack(i)), { sales_website: 5000, tax_payable: 250, [HELD]: -5250, cogs: -1100, inventory: 1100 }); assert.equal((await vat()).input, had.input); assert.ok(r)
    await w.turn(null, { env: ON }); s.owner = await w.as('admin_b'); await sound()
  })
})

describe('who may', () => {
  test('neither one without the right, nor the neighbour, nor a shop whose switch is off', async () => {
    const i = await s.bought(), r = await back(i, 5250), cashier = await w.as('cashier_b'), other = await w.as('admin_a'), had = await balances(); await treat(r, { kind: 'compensation', amount: 1 }, cashier); assert.equal((await treat(r, { kind: 'compensation', amount: 1 }, other)).status, 404); assert.equal((await other.post(`/admin/finance/paymob-refunds/${r}/recognise`)).status, 404); assert.deepEqual(await balances(), had)
    assert.equal((await w.one('select count(*) n from journal_entries where business_id = 1 and source like $1', ['%Paymob%'])).n, 0)
    await w.turn(null, { env: { PAYMOB_REFUND_ENTRY: '1' } }); s.owner = await w.as('admin_b'); assert.equal((await treat(r, { kind: 'compensation', amount: 1 })).status, 404); assert.equal((await s.owner.get('/admin/finance/sales-returns')).status, 404); const j = await s.bought(); assert.deepEqual(await change(() => back(j, 5250)), {}, 'the switch is off and it was written')
  })
})

// A refund as a line of a payout. The numbers are those of the paper that the owner and the accountant read (examples 1 to 6):
// an order is 10.000 + 0.500 tax = 10.500, one of its two pieces 5.250. The switches are on for the neighbour, shop 1, too: what it is refused, it is refused as a neighbour.
import assert from 'node:assert/strict'
import { before, describe, test } from 'node:test'
import { today, world } from './kit.mjs'
import { DOOR, shop } from './paymob-shop.mjs'

const w = await world({ connections: 5, env: { PAYMOB_REFUND_LOG: '1,2', PAYMOB_REFUND_SETTLE: '1,2', PAYMOB_BANK_MATCH: '2', PAYMOB_PARTIAL_COLLECT: '1,2' } }); let s
const nothing = async (act) => assert.deepEqual(await w.booked(act), [], 'something was booked')
const lines = async (act) => (await w.booked(act)).map((e) => e[1])
const many = async () => (await w.one('select count(*) n from paymob_settlements')).n
const plus = (days) => new Date(Date.parse(today()) + days * 86400e3).toISOString().slice(0, 10)
/** Paymob gives it back and the owner handles the order; the refund as the payout names it */
const refund = async (i, cents = i.cents) => { await s.back(i, cents); return 'refund:' + (await w.one('select max(id) id from paymob_refunds')).id }
const given = async (i) => { const r = await refund(i); await (i.of === 'link' ? s.uncollect(i) : s.cancel(i)); return r }
const half = async (i) => { const r = await refund(i, 5250); await s.oneBack(i); return r }
const empty = async () => { const p = (await s.page()).position; assert.deepEqual([await s.clearing(), p.unexplained, p.apart.count], ['0.000', 0, 0]) }
before(async () => { s = await shop(w, { round: true }) })

describe('the six examples of the paper', () => {
  test('1 · no refund: 21.000 less 0.420 is 20.580, booked as before', async () => { const [a, b] = [await s.bought(), await s.bought()]; assert.deepEqual(await lines(() => s.pay([a, b], 0.42, 20.58)), [{ bank: '20.580', payment_gateway_fees: '0.420', paymob_clearing: '-21.000' }]); await empty() })
  test('2 · all of an order before the payout: 10.080', async () => { const [a, b] = [await s.bought(), await s.bought()], r = await given(a); assert.deepEqual(await lines(() => s.pay([a, b, r], 0.42, 10.08)), [{ bank: '10.080', payment_gateway_fees: '0.420', paymob_clearing: '-10.500' }]); await empty() })
  test('3 · a part of it before the payout: 15.330', async () => { const [a, b] = [await s.bought(), await s.bought()], r = await half(a); assert.deepEqual(await lines(() => s.pay([a, b, r], 0.42, 15.33)), [{ bank: '15.330', payment_gateway_fees: '0.420', paymob_clearing: '-15.750' }]); await empty() })
  test('4 · all of it after the payout: −10.500, called real, and taken from the next: 10.080', async () => {
    const a = await s.bought(); await s.pay([a], 0.21, 10.29); const r = await given(a), p = (await s.page()).position; assert.deepEqual([await s.clearing(), p.explained, p.owed.amount], ['-10.500', true, -10.5])
    const [b, c] = [await s.bought(), await s.bought()]; assert.deepEqual(await lines(() => s.pay([b, c, r], 0.42, 10.08)), [{ bank: '10.080', payment_gateway_fees: '0.420', paymob_clearing: '-10.500' }]); await empty()
  })
  test('5 · a part of it after the payout: 5.040', async () => { const a = await s.bought(); await s.pay([a], 0.21, 10.29); const r = await half(a), b = await s.bought(); assert.equal(await s.clearing(), '5.250'); assert.deepEqual(await lines(() => s.pay([b, r], 0.21, 5.04)), [{ bank: '5.040', payment_gateway_fees: '0.210', paymob_clearing: '-5.250' }]); await empty() })
  test('6 · more given back than sold: the refund waits, and the payout that comes is 3.906 or whatever it is', async () => {
    const a = await s.bought(); await s.pay([a], 0.21, 10.29); const r = await given(a); await w.q('update products set price = 2 where id = $1', [s.rose]); const d = await s.awaited(); await s.notice({ ...d, cents: 4200 }); await w.q('update products set price = 5 where id = $1', [s.rose])
    assert.equal(await s.clearing(), '-6.300'); const b = await s.bought(); assert.deepEqual(await lines(() => s.pay([d, b, r], 0.294, 3.906)), [{ bank: '3.906', payment_gateway_fees: '0.294', paymob_clearing: '-4.200' }]); await empty()
  })
})

describe('what moves, and what does not', () => {
  // Every table with a column of the shop is compared, whole. The names are the only ones that may differ
  const moved = async (act) => { const had = await w.print(2), lines = await w.q('select * from journal_lines order by id'); await act(); const now = await w.print(2); assert.deepEqual((await w.q('select * from journal_lines order by id')).slice(0, lines.length), lines, 'an entry that stood was changed'); return Object.keys(had).filter((t) => had[t] !== now[t]).sort() }
  const balances = async () => Object.fromEntries((await w.q("select a.code || ' ' || coalesce(a.system_key, '') k, (sum(l.debit - l.credit) * 1000)::int v from journal_lines l join accounts a on a.id = l.account_id where a.business_id = 2 group by 1")).map((x) => [x.k.split(' ')[1], x.v]))
  const change = async (act) => { const a = await balances(); await act(); const b = await balances(); return Object.fromEntries(Object.keys(b).map((k) => [k, b[k] - (a[k] ?? 0)]).filter(([, v]) => v)) }
  for (const of of ['bought', 'linked']) for (const part of [false, true]) test(`${of === 'linked' ? 'a link' : 'an order'}, ${part ? 'a part' : 'all'} of it, before and after the payout: the notice moves nothing, the owner's act moves the sale, the payout only the bank, the fee and the clearing`, async () => {
    for (const late of [false, true]) {
      const i = await s[of](), cents = part ? 5250 : 10500, back = cents; let r; if (late) await s.pay([i], 0.21, 10.29)
      const told = await moved(async () => { r = await refund(i, cents) }); assert.deepEqual(told.filter((t) => !['activity_logs', 'paymob_refunds', of === 'linked' ? 'customer_payment_links' : 'store_payment_intents'].includes(t)), [])
      const acted = await change(() => (of === 'linked' ? (part ? s.owner.post(`/admin/finance/payment-links/${i.id}/keep-rest`) : s.uncollect(i)) : part ? s.oneBack(i) : s.cancel(i)))
      // An order: the sale, its tax and its cost go back with it. A link: the invoice owes again, and its sale and tax stay
      assert.deepEqual(acted, of === 'linked' ? { paymob_clearing: -back, receivable: back } : { paymob_clearing: -back, sales_website: back / 1.05, tax_payable: back - back / 1.05, cogs: part ? -1100 : -2200, inventory: part ? 1100 : 2200 })
      let paid; const settled = await moved(async () => { paid = await change(() => (late ? s.pay([r], 0, -back / 1000) : s.pay([i, r], 0.105, (10500 - back - 105) / 1000))) }); if (!late && !part) { assert.deepEqual(paid, { bank: -105, payment_gateway_fees: 105 }) } else assert.deepEqual(paid, late ? { bank: -back, paymob_clearing: back } : { bank: 10500 - back - 105, payment_gateway_fees: 105, paymob_clearing: -(10500 - back) })
      assert.deepEqual(settled, ['activity_logs', 'journal_entries', 'paymob_settlement_items', 'paymob_settlements']); assert.equal((await s.last()).status, 'posted'); await empty(); await w.sound()
    }
  })
})

describe('what the bank really did', () => {
  test('a payout of zero: the sale and the refund close each other, with a fee and without', async () => {
    const [a, b, c] = [await s.bought(), await s.bought(), await s.bought()], r = await given(a); await nothing(() => s.pay([a, r], 0, 0)); assert.equal((await s.last()).status, 'posted')
    await s.pay([c], 0, 10.5); const q = await given(c); assert.deepEqual(await lines(() => s.pay([b, q], 0, 0)), []); assert.equal((await s.last()).status, 'posted'); await empty()
    const d = await s.bought(), e = await half(d); assert.deepEqual(await lines(() => s.pay([d, e], 5.25, 0)), [{ payment_gateway_fees: '5.250', paymob_clearing: '-5.250' }]); await empty()
  })
  test('Paymob takes the refund from the bank itself: 10.500 out, once', async () => {
    const a = await s.bought(); await s.pay([a], 0.21, 10.29); const r = await given(a); assert.deepEqual(await lines(() => s.pay([r], 0, -10.5)), [{ bank: '-10.500', paymob_clearing: '10.500' }]); await empty()
    const had = await many(); await nothing(() => s.pay([r], 0, -10.5)); assert.ok((await s.errors()).items); assert.equal(await many(), had)
  })
  test('the fee is what the statement says: kept, given back, or one more for the refund', async () => {
    for (const [fee, net] of [[0.42, 10.08], [0.21, 10.29], [0.52, 9.98]]) { const [a, b] = [await s.bought(), await s.bought()], r = await given(a); assert.deepEqual(await lines(() => s.pay([a, b, r], fee, net)), [{ bank: net.toFixed(3), payment_gateway_fees: fee.toFixed(3), paymob_clearing: '-10.500' }]) }
    const a = await s.bought(); await s.pay([a], 0.21, 10.29); const r = await given(a); assert.deepEqual(await lines(() => s.pay([r], -0.21, -10.29)), [{ bank: '-10.290', payment_gateway_fees: '-0.210', paymob_clearing: '10.500' }]); await empty()
  })
  test('without a refund a net of zero, a negative one and a negative fee stay refused', async () => { const a = await s.bought(), had = await many(); for (const [fee, net] of [[10.5, 0], [10.6, -0.1], [-1, 11.5]]) { await nothing(() => s.pay([a], fee, net)); assert.ok((await s.errors()).items) } assert.equal(await many(), had); await s.pay([a], 0.21, 10.29); await empty() })
  test('the tax of the fee is kept as its invoice says, and books nothing while the accountant has not decided', async () => {
    const a = await s.bought(); await nothing(() => s.pay([a], 0.42, 10.08, { fee_tax: 0.02 })); assert.ok((await s.errors()).items, 'without the number of the invoice'); await nothing(() => s.pay([a], 0.42, 10.08, { fee_tax: 0.43, fee_invoice: 'P-1' }))
    assert.deepEqual(await lines(() => s.pay([a], 0.42, 10.08, { fee_tax: 0.02, fee_invoice: 'P-1' })), [{ bank: '10.080', payment_gateway_fees: '0.420', paymob_clearing: '-10.500' }]); assert.deepEqual(await w.one('select fee_tax, fee_invoice from paymob_settlements order by id desc limit 1'), { fee_tax: '0.020', fee_invoice: 'P-1' })
  })
})

describe('never twice, never in silence', () => {
  test('a refund that nobody handled is held with its reason; handled, the same payout is posted', async () => {
    const [a, b] = [await s.bought(), await s.bought()], r = await refund(a); await nothing(() => s.pay([a, b, r], 0.42, 10.08)); const held = await s.last(); assert.equal(held.status, 'held'); assert.match(held.why, /ولم يُعالَج/); await s.cancel(a)
    assert.deepEqual(await lines(() => s.owner.post(`${DOOR}/${held.id}/retry`)), [{ bank: '10.080', payment_gateway_fees: '0.420', paymob_clearing: '-10.500' }]); await empty()
  })
  test('one refund in three payouts at one moment: taken once', async () => { const a = await s.bought(); await s.pay([a], 0, 10.5); const r = await given(a), had = await many(); assert.equal((await lines(() => Promise.all([1, 2, 3].map(() => s.pay([r], 0, -10.5))))).length, 1); assert.equal(await many(), had + 1); await empty() })
  test('the refund arrives six times, before and after it was settled: the books do not move again', async () => {
    const a = await s.bought(), id = s.next(); for (let i = 0; i < 3; i++) await s.back(a, a.cents, { id }); await s.cancel(a); const r = 'refund:' + (await w.one('select id from paymob_refunds where provider_refund_id = $1', [String(id)])).id; await s.pay([a, r], 0, 0); await nothing(async () => { for (let i = 0; i < 3; i++) await s.back(a, a.cents, { id }) }); await empty()
  })
  test('a payout that forgot the refund is told which one; nothing is chosen for the owner', async () => { const [a, b] = [await s.bought(), await s.bought()], r = await given(a), had = await many(); await nothing(() => s.pay([a, b], 0.42, 10.08)); assert.ok((await s.errors()).items.includes(a.number), JSON.stringify(await s.errors())); assert.equal(await many(), had); await s.pay([a, b, r], 0.42, 10.08); await empty() })
  test('something else took money from the account: the payout waits, with the amounts', async () => {
    const e = await w.one("insert into journal_entries (business_id, number, entry_date, description, posted, created_at, updated_at) values (2, 'X-1', current_date, 'x', true, now(), now()) returning id")
    await w.q("insert into journal_lines (journal_entry_id, account_id, debit, credit, created_at, updated_at) select $1, id, case system_key when 'cash' then 1 else 0 end, case system_key when 'cash' then 0 else 1 end, now(), now() from accounts where business_id = 2 and system_key in ('cash', 'paymob_clearing')", [e.id])
    const a = await s.bought(); await nothing(() => s.pay([a], 0.21, 10.29)); const held = await s.last(); assert.equal(held.status, 'held'); assert.match(held.why, /9\.500.*10\.500/)
    await w.q('delete from journal_lines where journal_entry_id = $1', [e.id]); await w.q('delete from journal_entries where id = $1', [e.id]); await s.owner.post(`${DOOR}/${held.id}/retry`); await empty()
  })
  test('a held payout that is cancelled gives its refund back to be chosen', async () => { const a = await s.bought(), r = await refund(a); await s.pay([a, r], 0, 0); await s.owner.post(`${DOOR}/${(await s.last()).id}/cancel`); await s.cancel(a); await s.pay([a, r], 0, 0); assert.equal((await s.last()).status, 'posted'); await empty() })
  test('a refund of another shop, or one that is not of this payment, is refused; so is one who may not', async () => {
    const a = await s.bought(), r = await given(a), had = await many(), other = await w.as('admin_a'), cashier = await w.as('cashier_b'); await nothing(async () => { await s.pay([r], 0, -10.5, {}, other); await s.pay([r], 0, -10.5, {}, cashier); await s.pay(['refund:999999'], 0, -10.5) }); assert.equal(await many(), had); await s.pay([a, r], 0, 0); await empty()
  })
  test('in steps: everything that waits until today, the refund too; posted once', async () => {
    const [a, b] = [await s.bought(), await s.bought()]; await given(a); const open = await s.owner.post(DOOR + '/drafts', { fee: 0.42, net: 10.08, settled_on: today() }), d = `${DOOR}/${open.json.id}`; const r = await s.owner.post(d + '/waiting', { through: plus(1) }); assert.deepEqual([r.json.count, r.json.gross], [3, 10.5], r.text)
    assert.deepEqual(await lines(async () => { for (let i = 0; i < 2; i++) await s.owner.post(d + '/post') }), [{ bank: '10.080', payment_gateway_fees: '0.420', paymob_clearing: '-10.500' }]); await empty(); assert.ok(b)
  })
  test('a draft with a refund asks again before it is posted: the order changed after it was added', async () => {
    const a = await s.bought(); await s.pay([a], 0, 10.5); const r = await half(a), d = `${DOOR}/${(await s.owner.post(DOOR + '/drafts', { fee: 0, net: -5.25, settled_on: today() })).json.id}`; await s.owner.post(d + '/items', { items: [r] }); await w.q("update orders set status = 'قيد التجهيز' where id = $1", [a.order_id]); await s.cancel(a)
    await nothing(() => s.owner.post(d + '/post')); assert.equal((await s.last()).status, 'draft'); assert.match((await s.last()).why, /أكثر مما ردّته/); await refund(a, 5250); assert.equal((await lines(() => s.owner.post(d + '/post'))).length, 1); await s.pay(['refund:' + (await w.one('select max(id) id from paymob_refunds')).id], 0, -5.25); await empty()
  })
  test('paid and given back before it was an order: the two lines close each other', async () => { const i = await s.awaited(); i.paid = s.next(); await s.back(i); await s.notice(i); const r = 'refund:' + (await w.one('select max(id) id from paymob_refunds')).id; await nothing(() => s.pay([i, r], 0, 0)); assert.equal((await s.last()).status, 'posted'); await empty() })
})

describe('a refund that Paymob did not tell us', () => {
  const add = (i, more, who = s.owner) => who.post('/admin/finance/paymob-refunds', { payment: i.key, number: String(s.next()), amount: 10.5, ...more })
  test('written by its number; the notice that comes later is the same refund', async () => {
    const a = await s.bought(), number = String(s.next()); await nothing(() => add(a, { number, payment: a.number })); await s.back(a, a.cents, { id: Number(number) }); await add(a, { number }); assert.ok((await s.errors()).number)
    assert.deepEqual(await w.q('select amount, source from paymob_refunds where provider_refund_id = $1', [number]), [{ amount: '10.500', source: 'manual' }]); await s.cancel(a); await s.pay([a, 'refund:' + (await w.one('select max(id) id from paymob_refunds')).id], 0, 0); await empty()
  })
  test('refused: more than was paid, the number of the payment itself, a payment of nobody, another shop, one who may not', async () => {
    const a = await s.bought(), had = (await w.one('select count(*) n from paymob_refunds')).n, other = await w.as('admin_a'), cashier = await w.as('cashier_b'); for (const more of [{ amount: 10.501 }, { number: String(a.paid) }, { payment: 'intent:999999' }, { amount: 0 }, { number: 'x' }]) { await add(a, more); assert.ok(Object.keys(await s.errors()).length, JSON.stringify(more)) }
    await add(a, {}, other); assert.ok((await s.errors(other)).payment); await add(a, {}, cashier); assert.equal((await w.one('select count(*) n from paymob_refunds')).n, had); await s.pay([a], 0, 10.5); await empty()
  })
  test('marked as refunded without an amount: held until its amount is written', async () => { const a = await s.bought(); await s.notice(a, { is_refunded: true }); await s.cancel(a); await s.pay([a], 0, 10.5); const held = await s.last(); assert.equal(held.status, 'held'); await s.owner.post(`${DOOR}/${held.id}/cancel`); await add(a, {}); await s.pay([a, 'refund:' + (await w.one('select max(id) id from paymob_refunds')).id], 0, 0); assert.equal((await s.last()).status, 'posted'); await empty() })
})

describe('a part of a payment link', () => {
  const owes = async (l) => (await w.one('select (total - coalesce((select sum(a.amount) from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id where a.customer_invoice_id = i.id and p.cancelled_at is null), 0))::numeric(12,3)::text o from customer_invoices i where id = $1', [l.invoice])).o
  const keep = (l, who = s.owner) => who.post(`/admin/finance/payment-links/${l.id}/keep-rest`)
  test('5.250 of 10.500: the invoice owes it again, once; no entry is edited; then the payout takes it', async () => {
    const l = await s.linked(), entry = await w.q('select * from journal_lines order by id'), r = await refund(l, 5250), row = async () => (await s.page()).position.refunds.find((r) => r.invoice_id === l.invoice); assert.deepEqual([(await row()).keep, (await row()).back], [l.id, 5.25]); assert.deepEqual(await lines(async () => { await Promise.all([keep(l), keep(l)]); await keep(l) }), [{ paymob_clearing: '-10.500', receivable: '10.500' }, { paymob_clearing: '5.250', receivable: '-5.250' }]); assert.equal(await owes(l), '5.250'); assert.ok(!('keep' in (await row())))
    assert.deepEqual((await w.q('select * from journal_lines order by id')).slice(0, entry.length), entry); assert.deepEqual(await lines(() => s.pay([l, r], 0.21, 5.04)), [{ bank: '5.040', payment_gateway_fees: '0.210', paymob_clearing: '-5.250' }]); await empty()
  })
  test('after it was settled: −5.250, and a direct debit closes it', async () => { const l = await s.linked(); await s.pay([l], 0.21, 10.29); const r = await refund(l, 5250); await keep(l); assert.equal(await s.clearing(), '-5.250'); await s.pay([r], 0, -5.25); await empty() })
  test('refused: nothing was given back, all of it was, or another shop asks', async () => { const l = await s.linked(); await nothing(() => keep(l)); assert.equal((await keep(l, await w.as('admin_a'))).status, 404); const r = await refund(l); await nothing(() => keep(l)); assert.equal(await owes(l), '0.000'); await s.uncollect(l); await s.pay([l, r], 0, 0); await empty() })
})

describe('found by an independent reader before anybody used it', () => {
  const one = async (sql, p) => Object.values(await w.one(sql, p))[0], newest = async () => 'refund:' + (await one('select max(id) from paymob_refunds')), offered = async () => (await s.owner.get(DOOR + '/candidates')).json.payouts.map((p) => p.key)
  test('a payment settled at what was left of it, and Paymob’s notice comes after: not deducted again', async () => {
    const a = await s.bought(); await s.oneBack(a); await w.q("insert into transactions (business_id, reference, type, kind, method, amount, order_id, occurred_at, created_at, updated_at) values (2, 'T-R', 'مصروف', 'order_refund', 'بطاقة', 5.25, $1, now(), now(), now())", [a.order_id]); await s.pay([a], 0.05, 5.2); assert.equal((await s.last()).status, 'posted'); assert.equal(await s.clearing(), '0.000'); await s.back(a, 5250); const r = await newest()
    assert.ok(!(await offered()).includes(r)); assert.equal((await s.page()).position.refunds.find((x) => 'refund:' + x.id === r).within, true); await nothing(() => s.pay([r], 0, -5.25)); assert.equal((await s.last()).status, 'held'); assert.match((await s.last()).why, /مرّتين/); await s.owner.post(`${DOOR}/${(await s.last()).id}/cancel`); await empty()
  })
  test('voided and settled, then its refund arrives under another number: not deducted again', async () => { const a = await s.bought(); await s.notice(a, { is_voided: true }); await s.cancel(a); await s.pay([a, await newest()], 0, 0); await s.back(a); assert.ok(!(await offered()).includes(await newest())); await empty() })
  test('a card expense stays among the movements of the bank', async () => {
    await w.q("insert into transactions (business_id, reference, type, method, amount, occurred_at, created_at, updated_at) values (2, 'T-E', 'مصروف', 'بطاقة', 5, now(), now(), now())"); const b = (await w.one("insert into bank_accounts (business_id, bank_name, active, is_primary, created_at, updated_at) values (2, 'y', true, false, now(), now()) returning id")).id
    const l = (await w.one("insert into bank_statement_lines (business_id, bank_account_id, date, amount, created_at, updated_at) values (2, $1, $2, -5, now(), now()) returning id", [b, today()])).id; await s.owner.post('/admin/bank/rematch', { bank_account_id: b }); assert.equal(await one('select match_status from bank_statement_lines where id = $1', [l]), 'مطابق'); await w.q('delete from bank_statement_lines'); await w.q('delete from transactions where kind is null and amount = 5 and business_id = 2'); await w.q('delete from bank_accounts where id = $1', [b])
  })
  test('an old payout that carried a refund is named with it, and what came before it is free again', async () => {
    const [a, b] = [await s.bought(), await s.bought()], r = await half(a); const e = await w.booked(async () => {}); assert.deepEqual(e, []); const old = (await w.one("insert into paymob_settlements (business_id, gross, fee, net, settled_on, status, created_at, updated_at) values (2, 15.75, 0, 15.75, current_date, 'legacy', now() + interval '5 hours', now()) returning id")).id
    const c = await s.bought(); await s.pay([c], 0, 10.5); assert.equal((await s.last()).status, 'held'); await s.owner.post(`${DOOR}/${old}/attribute`, { items: [a.key, b.key, r], note: 'كشف رقم 7' }); assert.deepEqual(await s.errors(), {}); await s.owner.post(`${DOOR}/${(await s.last()).id}/retry`); assert.equal((await s.last()).status, 'posted')
    await w.q('delete from paymob_settlement_items where paymob_settlement_id = $1', [old]); await w.q('delete from paymob_settlements where id = $1', [old]); await s.pay([a, b, r], 0, 15.75); await empty()
  })
  test('a link paid twice and a refund of unknown original: the owner says of which, and it settles', async () => {
    for (const second of [false, true]) {
      const l = await s.linked(), id = s.next(); await s.notice(l, { id: s.next() }); await s.back(l, 10500, { id, parent_transaction: undefined }); const r = 'refund:' + (await one('select id from paymob_refunds where provider_refund_id = $1', [String(id)])); assert.equal((await s.page()).position.refunds.find((x) => 'refund:' + x.id === r).ask, l.key)
      await s.owner.post('/admin/finance/paymob-refunds', { payment: l.key, number: String(id), amount: 10.5, second }); assert.deepEqual(await s.errors(), {}); if (second) await s.pay([l], 0, 10.5); else { await s.uncollect(l); await s.pay([l, r], 0, 0) } assert.equal((await s.last()).status, 'posted'); await empty()
    }
  })
  test('by hand on the wrong payment: the signed notice moves it; it is deleted by hand too, but not what Paymob said', async () => {
    const [a, b] = [await s.bought(), await s.bought()], id = s.next(), add = (i, number) => s.owner.post('/admin/finance/paymob-refunds', { payment: i.number, number: String(number), amount: 10.5 }), of = () => one('select store_payment_intent_id from paymob_refunds where provider_refund_id = $1', [String(id)])
    await add(a, id); assert.equal(await of(), a.id); await s.back(b, 10500, { id }); assert.equal(await of(), b.id); const extra = s.next(); await add(a, extra); const x = Number((await newest()).split(':')[1]); await s.owner.post(`/admin/finance/paymob-refunds/${x}/remove`); assert.equal(await one('select count(*) from paymob_refunds where id = $1', [x]), 0)
    await s.back(a); const told = Number((await newest()).split(':')[1]); await s.owner.post(`/admin/finance/paymob-refunds/${told}/remove`); assert.equal(await one('select count(*) from paymob_refunds where id = $1', [told]), 1); assert.equal((await (await w.as('admin_a')).post(`/admin/finance/paymob-refunds/${told}/remove`)).status, 404)
    await s.cancel(a); await s.cancel(b); await s.pay([a, b, `refund:${told}`, 'refund:' + (await one('select id from paymob_refunds where provider_refund_id = $1', [String(id)]))], 0, 0); assert.equal((await s.last()).status, 'posted'); await empty()
  })
  test('a statement of a past day is compared with the books of that day', async () => { const a = await s.bought(), say = (stated) => s.owner.post('/admin/finance/paymob-statement-checks', { stated_on: plus(-3), stated }), state = async () => (await s.page()).position.statement.state; await say(0); assert.equal(await state(), 'moved'); await say(10.5); assert.equal(await state(), 'differs'); await s.pay([a], 0, 10.5); await say(0); assert.equal(await state(), 'matched') })
  test('the points of what is still paid stay with the customer', async () => {
    for (const [k, v] of [['loyalty_enabled', '1'], ['loyalty_earn_rate', '1']]) await w.q('insert into settings (business_id, key, value) values (2, $1, $2)', [k, v]); const points = () => one('select points from customers where id = $1', [s.customer]), had = await points(), l = await s.linked(); const full = (await points()) - had; assert.equal(full, 10)
    const r = await refund(l, 5250); await s.owner.post(`/admin/finance/payment-links/${l.id}/keep-rest`); assert.equal((await points()) - had, 5); await s.pay([l, r], 0, 5.25); await empty(); await w.q("delete from settings where key like 'loyalty%'")
  })
})

describe('the statement of the bank and of Paymob', () => {
  const line = (date, amount, reference = null) => w.one("insert into bank_statement_lines (business_id, bank_account_id, date, description, reference, amount, created_at, updated_at) values (2, $1, $2, 'x', $3, $4, now(), now()) returning id", [bank, date, reference, amount]), rematch = () => s.owner.post('/admin/bank/rematch', { bank_account_id: bank })
  let bank; const states = async () => Object.fromEntries((await s.page()).settlements.map((x) => [x.id, x.bank_line?.state ?? null]))
  test('the net of a payout is found, a direct debit too, each line once; a difference is shown and books nothing', async () => {
    assert.ok(Object.values(await states()).every((x) => x === null), 'no statement, nothing said'); bank = (await w.one("insert into bank_accounts (business_id, bank_name, active, is_primary, created_at, updated_at) values (2, 'x', true, true, now(), now()) returning id")).id
    const pay = async (net, reference) => { const a = await s.bought(); await s.pay([a], Number((10.5 - net).toFixed(3)), net, { reference, bank_account_id: bank }); return (await s.last()).id }
    const [one, two, three, four] = [await pay(10.111, 'A'), await pay(10.111, 'B'), await pay(10.222, 'C'), await pay(10.333, 'D')], a = await s.bought(); await s.pay([a], 0, 10.5, { bank_account_id: bank }); await s.pay([await given(a)], 0, -10.5, { bank_account_id: bank, reference: 'E' }); const debit = (await s.last()).id
    await line(today(), 10.111); await line(today(), 10.212, 'C'); await line(today(), -10.5, 'E'); await nothing(rematch); const x = await states(); assert.deepEqual([x[one], x[two], x[three], x[four], x[debit]], ['matched', 'absent', 'differs', 'absent', 'matched'])
    assert.equal((await s.page()).settlements.find((y) => y.id === three).bank_line.difference, -0.01); await rematch(); assert.deepEqual(await states(), x)
  })
  test('a sale by card on the website is not looked for in the bank: its money comes in the payout', async () => {
    await w.q('delete from bank_statement_lines where business_id = 2'); await s.bought(); const l = await line(today(), 10.5); await rematch(); assert.equal((await w.one('select transaction_id t from bank_statement_lines where id = $1', [l.id])).t, null)
  })
  test('matched with Paymob is said only after its statement said the same, and no longer when something moved', async () => {
    const say = (stated, who = s.owner) => who.post('/admin/finance/paymob-statement-checks', { stated_on: today(), stated }), state = async () => (await s.page()).position.statement; await w.q('delete from paymob_statement_checks'); assert.equal(await state(), null)
    const now = Number(await s.clearing()); await nothing(() => say(now)); assert.equal((await state()).state, 'matched'); const a = await s.bought(); assert.equal((await state()).state, 'moved'); await say(now); assert.deepEqual([(await state()).state, (await state()).difference], ['differs', 10.5])
    // Given back at Paymob and not handled here: the difference is that very payment
    await s.back(a); await say(now); assert.equal((await state()).state, 'review'); await s.cancel(a); await say(now); assert.equal((await state()).state, 'matched')
  })
})
// Last: a restore drops the keys of the gateway, as it should, and nobody pays after it
test('a backup of the shop is taken and restored, with its refunds, payouts and matched lines', async () => {
    const read = async () => Object.fromEntries(await Promise.all(['paymob_refunds', 'paymob_settlement_items', 'paymob_settlements', 'paymob_statement_checks', 'bank_statement_lines'].map(async (t) => [t, (await w.one(`select count(*) || ':' || coalesce(md5(string_agg(x::text, '|' order by id)), '') v from ${t} x where business_id = 2`)).v])))
    const b = (await w.one("insert into bank_accounts (business_id, bank_name, active, is_primary, created_at, updated_at) values (2, 'z', true, false, now(), now()) returning id")).id, a = await s.bought(); await s.pay([a], 0.3, 10.2, { bank_account_id: b }); await w.q("insert into bank_statement_lines (business_id, bank_account_id, date, amount, created_at, updated_at) values (2, $1, $2, 10.2, now(), now())", [b, today()]); await s.owner.post('/admin/bank/rematch', { bank_account_id: b }); assert.ok((await w.one('select count(*) n from bank_statement_lines where paymob_settlement_id is not null')).n > 0)
    const had = await read(); await s.owner.post('/admin/backup/create'); const made = await s.owner.post('/admin/backup/latest/restore', { confirm: '1' }); assert.ok(made.status < 400, made.text); const flash = (await s.owner.get('/admin/expenses')).json.props; assert.match(JSON.stringify([flash.flash, flash.errors]), /تمت استعادة/); assert.deepEqual(await read(), had)
})
test('the books and the shelves are sound', () => w.sound())

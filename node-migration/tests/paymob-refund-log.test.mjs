// The log of what Paymob gave back, and why the account "Paymob under settlement" holds what it holds. Reading only:
// the books, the orders and the shelves are the same with the switch on and off. The switch is on for shop 2 alone.
import assert from 'node:assert/strict'
import { before, describe, test } from 'node:test'
import { world } from './kit.mjs'
import { shop } from './paymob-shop.mjs'

const w = await world({ connections: 5, env: { PAYMOB_REFUND_LOG: '2' } }); let s, twice
const nothing = async (act) => assert.deepEqual(await w.booked(act), [], 'something was booked')
const log = (i) => w.q(`select provider_refund_id id, provider_transaction_id of, kind, amount from paymob_refunds where ${i.of === 'intent' ? 'store_payment_intent_id' : 'customer_payment_link_id'} = $1 order by id`, [i.id])
const position = async () => (await s.page()).position
/** The five lines are the balance, whatever happened */
const adds = (p) => assert.equal((p.waiting.amount + p.owed.amount + p.apart.amount + p.old_payouts + p.unexplained).toFixed(3), p.balance.toFixed(3), JSON.stringify(p))
const about = async (i) => { const p = await position(); adds(p); return { why: p.apart.rows.find((r) => r.key === i.key)?.why ?? null, handled: p.refunds.filter((r) => r.label && (r.order === i.number || (i.invoice && r.invoice_id === i.invoice))).map((r) => r.handled), p } }
before(async () => { s = await shop(w) })

describe('why the balance is what it is', () => {
  test('paid out, then given back: −6.750, by our records real, and never called matched with Paymob', async () => {
    const i = await s.bought(); await s.pay([i], 0.1, 6.65); assert.equal((await s.last()).status, 'posted'); await s.back(i)
    // Paymob gave it back and nobody handled the order: the books still say zero, and that is said
    let a = await about(i); assert.deepEqual([a.p.balance, a.why, a.handled], [0, 'refund_not_handled', ['none']]); assert.equal(a.p.apart.rows[0].paymob, -6.75)
    await s.cancel(i); a = await about(i); assert.deepEqual([a.p.balance, a.p.explained, a.p.owed.count, a.p.owed.amount, a.why, a.handled, a.p.statement], [-6.75, true, 1, -6.75, null, ['done'], null]); assert.equal(a.p.refunds[0].settled, true)
  })
  test('given back before it was paid out: handled, it weighs nothing', async () => { const had = (await position()).balance, i = await s.bought(); await s.back(i); await s.cancel(i); const a = await about(i); assert.deepEqual([a.p.balance, a.why, a.handled], [had, null, ['done']]) })
  test('a part of 2.625: not handled, then handled by taking one rose back', async () => {
    const i = await s.bought(); await nothing(() => s.back(i, 2625)); let a = await about(i); assert.deepEqual([a.why, a.handled], ['refund_not_handled', ['none']]); await s.oneBack(i); a = await about(i); assert.deepEqual([a.why, a.handled], [null, ['done']])
  })
  test('cancelled here and Paymob gave nothing back: the money is still there, and the owner is told', async () => { const i = await s.bought(); await s.cancel(i); assert.equal((await about(i)).why, 'given_back_here_only'); await s.back(i); assert.equal((await about(i)).why, null) })
  test('a link of an invoice: not handled, then the collection is cancelled', async () => { const l = await s.linked(); await nothing(() => s.back(l)); let a = await about(l); assert.deepEqual([a.why, a.handled], ['refund_not_handled', ['none']]); await s.uncollect(l); a = await about(l); assert.deepEqual([a.why, a.handled], [null, ['done']]) })
  test('an entry by hand on the account is called unexplained, to the baisa', async () => {
    const e = await w.one("insert into journal_entries (business_id, number, entry_date, description, posted, created_at, updated_at) values (2, 'X-1', current_date, 'x', true, now(), now()) returning id")
    await w.q("insert into journal_lines (journal_entry_id, account_id, debit, credit, created_at, updated_at) select $1, id, case system_key when 'cash' then 0.007 else 0 end, case system_key when 'cash' then 0 else 0.007 end, now(), now() from accounts where business_id = 2 and system_key in ('cash', 'paymob_clearing')", [e.id])
    const p = await position(); adds(p); assert.deepEqual([p.explained, p.unexplained], [false, -0.007]); await w.q('delete from journal_lines where journal_entry_id = $1', [e.id]); await w.q('delete from journal_entries where id = $1', [e.id]); assert.equal((await position()).explained, true)
  })
})

describe('the log', () => {
  /** Every order in which three notices can come; the log and the payment must end the same */
  const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]
  for (const kind of ['bought', 'linked']) test(`payment and two refunds of a ${kind === 'linked' ? 'link' : 'website order'}, in every order and each twice: two rows, always the same`, async () => {
    for (const order of orders) {
      const i = kind === 'linked' ? await s.linked(false) : await s.awaited(); i.paid = s.next(); const [a, b] = [s.next(), s.next()]
      const say = [() => s.notice(i), () => s.back(i, 2000, { id: a }), () => s.back(i, 1500, { id: b })]; for (const n of order) { await say[n](); await say[n]() }
      assert.deepEqual((await log(i)).sort((x, y) => x.id - y.id), [{ id: String(a), of: String(i.paid), kind: 'refund', amount: '2.000' }, { id: String(b), of: String(i.paid), kind: 'refund', amount: '1.500' }], order.join())
    }
  })
  test('the same refund six times at one moment: one row', async () => { const i = await s.bought(), id = s.next(); await Promise.all([1, 2, 3, 4, 5, 6].map(() => s.back(i, 1000, { id }))); assert.equal((await log(i)).length, 1) })
  test('a notice signed with another key, a failed one and one in another currency write nothing', async () => { const i = await s.bought(); await s.back(i, 6750, {}, 'not-the-key'); await s.back(i, 6750, { success: false }); await s.back(i, 6750, { currency: 'EGP' }); assert.deepEqual(await log(i), []) })
  test('a false notice about a refund that is known changes nothing in it', async () => { for (const i of [await s.bought(), await s.linked()]) { const id = s.next(); await s.back(i, 1000, { id }); const had = await log(i); await s.back(i, 9000, { id, parent_transaction: 5 }, 'not-the-key'); assert.deepEqual(await log(i), had) } })
  test('voided is the whole; marked as refunded has no amount until Paymob says one', async () => {
    const i = await s.bought(); await s.notice(i, { is_voided: true }); assert.deepEqual((await log(i)).map((r) => [r.kind, r.amount]), [['void', '6.750']])
    const j = await s.bought(); await s.notice(j, { is_refunded: true }); assert.deepEqual((await log(j)).map((r) => [r.kind, r.amount]), [['marked', null]]); assert.equal((await about(j)).why, 'amount_unknown'); await s.back(j, 6750); assert.equal((await about(j)).why, 'refund_not_handled')
  })
  test('a link that was paid twice: the refund of the second payment is not a refund of the first', async () => { const l = await s.linked(), second = s.next(); await s.notice(l, { id: second }); twice = s.next(); await s.back(l, 10500, { id: twice, parent_transaction: second }); assert.deepEqual((await log(l)).map((r) => [r.kind, r.of]), [['other', String(second)]]); assert.equal((await about(l)).why, null) })
  test('an earlier try that was given back is not this payment', async () => { const i = await s.awaited(); await s.back(i, 6750, { created_at: '2026-12-23T09:00:00.000000', parent_transaction: 5 }); await s.notice(i); assert.deepEqual((await log(i)).map((r) => r.kind), ['other']); const p = await position(); adds(p); assert.ok(!p.apart.rows.some((r) => r.key === i.key)) })
  test('built anew from what was kept: the same rows, once', async () => {
    const read = () => w.q('select provider_refund_id, kind, amount from paymob_refunds where business_id = 2 and kind <> \'other\' and provider_refund_id <> $1 order by 1', [String(twice)]), had = await read(); assert.ok(had.length > 10); await w.q('delete from paymob_refunds')
    assert.ok((await position()).behind > 0); const run = (...a) => w.command('2026-12-30 10:00:00', 'paymob:refunds-sync', ...a); assert.match((await run('--dry')).out, /لم يُكتب شيء/); assert.deepEqual(await read(), [])
    for (let i = 0; i < 2; i++) { assert.equal((await nothing(async () => assert.equal((await run()).code, 0))), undefined); assert.deepEqual(await read(), had) } assert.equal((await position()).behind, 0)
    // What was not kept anywhere is not guessed
    assert.equal((await w.one('select kind from paymob_refunds where provider_refund_id = $1', [String(twice)])).kind, 'unsure'); assert.ok((await position()).apart.rows.some((r) => r.why === 'origin_unknown'))
  })
})

describe('who sees it', () => {
  test('a shop whose switch is off has its screen as it was, and nothing is written for it', async () => { const other = await w.as('admin_a'); assert.ok(!('position' in (await s.page(other)))); assert.equal((await w.one('select count(*) n from paymob_refunds where business_id <> 2')).n, 0) })
  test('one who may not open the finance does not see it', async () => { const cashier = await w.as('cashier_b'), r = await cashier.get('/admin/finance/payment-links'); assert.ok(r.status !== 200 || !r.json?.props?.position) })
  test('the log refuses a second row of one operation, and one that belongs to no payment', async () => {
    const [r] = await w.q('select * from paymob_refunds limit 1'), add = (of) => w.q("insert into paymob_refunds (business_id, store_payment_intent_id, customer_payment_link_id, provider_refund_id, kind, amount, currency, source) values (2, $1, $2, $3, 'refund', 1, 'OMR', 'notice')", of)
    await assert.rejects(add([r.store_payment_intent_id, r.customer_payment_link_id, r.provider_refund_id]), /paymob_refunds_once/); await assert.rejects(add([null, null, 'n']), /of_one_payment/)
  })
})
test('the books and the shelves are sound', () => w.sound())

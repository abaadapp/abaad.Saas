// The way back: refunds are settled here, then the version before serves the same database, works on it, and we come back.
// Nothing is lost, no entry is written twice, no entry that stood is changed. The real older versions run, so their folders
// are given; without them the test says that it did not run:
//   git worktree add --detach /tmp/before <commit of Node before the refunds>; NT_OLD_NODE=/tmp/before node node-migration/tests/run.mjs paymob-return
//   git worktree add --detach /tmp/laravel origin/main (with its vendor/);     NT_OLD_LARAVEL=/tmp/laravel …
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { today, world } from './kit.mjs'
import { DOOR, shop } from './paymob-shop.mjs'

const ON = { PAYMOB_REFUND_LOG: '2', PAYMOB_REFUND_SETTLE: '2', PAYMOB_BANK_MATCH: '2', PAYMOB_PARTIAL_COLLECT: '2' }, ENTRY = { ...ON, PAYMOB_REFUND_ENTRY: '2', PAYMOB_FEE_TAX: '2' }
for (const [name, folder, laravel] of [['Node before the refunds', process.env.NT_OLD_NODE, false], ['Laravel', process.env.NT_OLD_LARAVEL, true]]) describe(`back to ${name}`, { skip: folder ? false : 'its folder is not given: see the head of this file' }, async () => {
  if (!folder) return
  const w = await world({ connections: 5, env: ON }), s = await shop(w, { round: true })
  const one = async (sql, p) => Object.values(await w.one(sql, p))[0], newest = async () => 'refund:' + (await one('select max(id) from paymob_refunds')), offered = async () => (await s.owner.get(DOOR + '/candidates')).json.payouts
  const ledger = () => w.q('select l.id, l.journal_entry_id, l.account_id, l.debit, l.credit, e.entry_date, e.source, e.posted from journal_lines l join journal_entries e on e.id = l.journal_entry_id order by l.id')
  const balances = async () => Object.fromEntries((await w.q("select coalesce(a.system_key, a.code) k, sum(l.debit - l.credit)::numeric(14,3)::text v from journal_lines l join accounts a on a.id = l.account_id where a.business_id = 2 group by 1 order by 1")).map((r) => [r.k, r.v]))
  const refund = async (i, cents = i.cents) => { await s.back(i, cents); return newest() }, status = (id) => one('select status from paymob_settlements where id = $1', [id])
  const say = []; const note = (...a) => say.push(a.join(' '))

  test('settled there, worked on here, and finished there', async () => {
    // Before: settled with a refund in it; a refund that waits; a held payout; a draft; a part of a link
    const a = await s.bought(), ra = await refund(a, 5250); await s.oneBack(a); await s.pay([a, ra], 0.21, 5.04, { reference: 'R-1' }); assert.equal((await s.last()).status, 'posted')
    const b = await s.bought(); await s.pay([b], 0.21, 10.29); const rb = await refund(b); await s.cancel(b); await s.pay([rb], 0, -10.5); assert.equal((await s.last()).status, 'posted')
    const c = await s.bought(); await s.pay([c], 0.21, 10.29); const rc = await refund(c); await s.cancel(c)
    const d = await s.bought(), rd = await refund(d); await s.pay([d, rd], 0, 0); const held = (await s.last()).id; assert.equal(await status(held), 'held')
    const e = await s.bought(), re = await refund(e, 5250); await s.oneBack(e); const open = await s.owner.post(DOOR + '/drafts', { fee: 0, net: 5.25, settled_on: today() }), draft = open.json.id; await s.owner.post(`${DOOR}/${draft}/items`, { items: [e.key, re] })
    const l = await s.linked(), rl = await refund(l, 5250); await s.owner.post(`/admin/finance/payment-links/${l.id}/keep-rest`); const f = await s.bought(), g = await s.bought()
    const stood = await ledger(), before = await balances(), registry = await w.q('select id, provider_refund_id, amount, kind from paymob_refunds order by id'), items = await w.q('select * from paymob_settlement_items where paymob_settlement_id not in ($1, $2) order by id', [held, draft]); note('before', JSON.stringify(before))

    await w.turn(folder, { laravel }); s.owner = await w.as('admin_b'); assert.ok(s.owner.signedIn, 'the owner is not let in')
    const page = await s.owner.get('/admin/finance/payment-links'); assert.equal(page.status, 200); assert.ok(!('position' in page.json.props)); assert.equal((await s.owner.get(DOOR + '/candidates')).status, 200)
    // The notices that were heard come again, and a new one comes for an order that nobody handled yet
    assert.deepEqual(await w.booked(async () => { for (const [i, r] of [[a, ra], [b, rb], [c, rc], [l, rl]]) await s.notice(i, { id: Number(await one('select provider_refund_id from paymob_refunds where id = $1', [r.split(':')[1]])), has_parent_transaction: true, parent_transaction: i.paid, amount_cents: [a, l].includes(i) ? 5250 : 10500, created_at: '2026-12-23T11:00:00.000000' }); await s.back(f) }), [])
    // What was settled is not offered, nor taken when asked for by name
    const keys = (await offered()).map((p) => p.key); for (const i of [a, b, c]) assert.ok(!keys.includes(i.key)); assert.deepEqual(await w.booked(async () => { await s.pay([a], 0, 10.5); await s.pay([b], 0, 10.5); await s.pay([ra], 0, 5.25) }), [])
    // The held payout stays held, and is cancelled; the draft is posted or stays, but never wrongly
    assert.deepEqual(await w.booked(() => s.owner.post(`${DOOR}/${held}/retry`)), []); assert.equal(await status(held), 'held'); await s.owner.post(`${DOOR}/${held}/cancel`); assert.equal(await status(held), 'cancelled')
    const posted = await w.booked(() => s.owner.post(`${DOOR}/${draft}/post`)); note('the draft there:', await status(draft), JSON.stringify(posted)); if (posted.length) assert.deepEqual(posted.map((x) => x[1]), [{ bank: '5.250', paymob_clearing: '-5.250' }]); else { await s.owner.post(`${DOOR}/${draft}/cancel`); assert.equal(await status(draft), 'cancelled') }
    // A payout of an order without a refund, while a refund of 10.500 waits: held, nothing booked. Orders are cancelled as every day
    note('a plain payout there:', JSON.stringify((await w.booked(() => s.pay([g], 0.21, 10.29))).map((x) => x[1])), (await s.last()).status, (await s.last()).why ?? ''); await s.cancel(d); await s.cancel(f)
    assert.deepEqual((await ledger()).slice(0, stood.length), stood, 'an entry that stood was changed'); assert.deepEqual(await w.q('select id, provider_refund_id, amount, kind from paymob_refunds order by id'), registry, 'the log was touched'); assert.deepEqual(await w.q('select * from paymob_settlement_items where id = any($1) order by id', [items.map((i) => i.id)]), items); await w.sound()

    await w.turn(); s.owner = await w.as('admin_b'); const run = await w.command(`${today()} 10:00:00`, 'paymob:refunds-sync'); assert.equal(run.code, 0, run.out); const p = (await s.page()).position; assert.deepEqual([p.unexplained, p.behind], [0, 0])
    for (const x of (await s.page()).settlements.filter((y) => ['held', 'draft'].includes(y.status))) await s.owner.post(`${DOOR}/${x.id}/${x.status === 'held' ? 'retry' : 'post'}`)
    for (const x of (await s.page()).settlements.filter((y) => ['held', 'draft'].includes(y.status))) await s.owner.post(`${DOOR}/${x.id}/cancel`)
    const left = await offered(); note('waits here:', left.map((x) => `${x.key} ${x.amount} ${x.booked}`).join(', ')); assert.ok(left.some((x) => x.key === rd), 'the refund of the payout cancelled there is lost'); assert.ok(left.some((x) => x.key === rc)); for (const r of [ra, rb]) assert.ok(!left.some((x) => x.key === r), 'offered twice')
    assert.deepEqual(left.filter((x) => x.booked !== 'clearing'), []); const net = Math.round(left.reduce((t, x) => t + x.amount * 1000, 0)) / 1000; await s.pay(left, 0, net); assert.equal((await s.last()).status, 'posted', JSON.stringify([await s.last(), await s.errors()]))
    const end = (await s.page()).position; assert.deepEqual([await s.clearing(), end.unexplained, end.apart.count, end.owed.count, (await offered()).length], ['0.000', 0, 0, 0, 0]); note('after', JSON.stringify(await balances()))
    // Every refund was taken once: what the settlements hold is what was paid less what was given back
    assert.equal(await one("select sum(i.amount)::numeric(12,3)::text from paymob_settlement_items i join paymob_settlements t on t.id = i.paymob_settlement_id where t.status = 'posted'"), await one("select ((select sum(amount) from store_payment_intents where status = 'paid') + (select sum(amount) from customer_payment_links where status = 'paid') - (select sum(amount) from paymob_refunds where kind = 'refund'))::numeric(12,3)::text"))
    assert.deepEqual((await ledger()).slice(0, stood.length), stood); await w.sound(); console.log(say.join('\n'))
  })
  test('a backup taken here is restored there, and the refunds are still known when we come back', async () => {
    const a = await s.bought(), ra = await refund(a, 5250); await s.oneBack(a); await s.pay([a, ra], 0, 5.25); const b = await s.bought(); await s.pay([b], 0, 10.5); const rb = await refund(b); await s.cancel(b); const bank = await one("insert into bank_accounts (business_id, bank_name, active, is_primary, created_at, updated_at) values (2, 'x', true, false, now(), now()) returning id")
    const c = await s.bought(); await s.pay([c], 0, 10.5, { bank_account_id: bank }); await w.q('insert into bank_statement_lines (business_id, bank_account_id, date, amount, created_at, updated_at) values (2, $1, $2, 10.5, now(), now())', [bank, today()]); await s.owner.post('/admin/bank/rematch', { bank_account_id: bank }); await s.owner.post('/admin/backup/create')
    const read = async () => Object.fromEntries(await Promise.all(['paymob_refunds', 'paymob_settlement_items', 'paymob_settlements', 'journal_lines', 'orders', 'customer_invoices'].map(async (t) => [t, (await w.one(`select count(*) || ':' || md5(string_agg(x::text, '|' order by id)) v from ${t} x where ${t === 'journal_lines' ? 'account_id in (select id from accounts where business_id = 2)' : 'business_id = 2'}`)).v]))), had = await read()
    await w.turn(folder, { laravel }); s.owner = await w.as('admin_b'); await s.owner.post('/admin/backup/latest/restore', { confirm: '1' }); const seen = JSON.stringify((await s.owner.get('/admin/expenses')).json.props.flash); assert.match(seen, /تمت استعادة/, seen); assert.deepEqual(await read(), had)
    await w.turn(); s.owner = await w.as('admin_b'); const left = await offered(); assert.deepEqual(left.map((x) => [x.key, x.amount]), [[rb, -10.5]]); await s.pay([rb], 0, -10.5); assert.equal((await s.last()).status, 'posted'); assert.equal(await s.clearing(), '0.000'); await w.sound()
  })
  test('refunds that were recognised and decided: the older version works on them, and nothing is lost or written twice', async () => {
    await w.turn(null, { env: ENTRY }); s.owner = await w.as('admin_b'); await s.gateway(); await w.q('update businesses set order_notes_and_edits_enabled = true where id = 2'); const treat = async (r, body) => { await s.owner.post(`/admin/finance/paymob-refunds/${r.split(':')[1]}/treat`, { reason: 'اختبار', token: crypto.randomUUID(), returned_on: today(), ...body }); assert.deepEqual(await s.errors(), {}) }
    const [a, b, c, d, e] = [await s.bought(), await s.bought(), await s.bought(), await s.bought(), await s.bought()], l = await s.linked(), [ra, rb, , rd, re, rl] = [await refund(a, 5250), await refund(b, 5250), await refund(c), await refund(d, 5250), await refund(e, 5250), await refund(l, 5250)]
    await treat(ra, { kind: 'compensation', amount: 5.25 }); await treat(rb, { kind: 'reduction', amount: 5.25, tax: 0.25, basis: 'discount', confirmed: true }); await treat(rd, { kind: 'debt', amount: 5.25 }); await treat(rl, { kind: 'credit', amount: 5.25, tax: 0.25, basis: 'return', confirmed: true }); await s.pay([a, ra], 0, 5.25)
    // A piece came back by a credit note days later; its order is cancelled there, and the shelf takes it back once
    const g = await s.bought(), rg = await refund(g, 5250), shelf = async () => (await w.shelf(s.rose, [3]))[0]; await w.q("update orders set ordered_at = ordered_at - interval '2 days' where id = $1", [g.order_id]); const had = await shelf(); await treat(rg, { kind: 'reduction', amount: 5.25, basis: 'return', pieces: [{ id: await one('select id from order_items where order_id = $1', [g.order_id]), quantity: 1, sound: true }] }); assert.equal(await shelf(), had + 1)
    const stood = await ledger(), treated = await w.q('select * from paymob_refund_treatments order by id')
    await w.turn(folder, { laravel }); s.owner = await w.as('admin_b'); for (const p of ['/admin/finance/payment-links', '/admin/finance/journal', '/admin/finance/receivables', '/admin/finance/balance-sheet', '/admin/reports/vat', '/admin/reports/profit', '/admin/finance/chart', `/admin/orders/${a.number}`]) assert.equal((await s.owner.get(p)).status, 200, p)
    // There the order of a refund that waits is cancelled, and another gives a piece back: that version knows nothing of the entry
    await s.cancel(c); const there = await shelf(); await s.cancel(g); assert.equal(await shelf(), there + 2); assert.deepEqual((await ledger()).slice(0, stood.length), stood); assert.deepEqual(await w.q('select * from paymob_refund_treatments order by id'), treated); await w.sound()
    await w.turn(); s.owner = await w.as('admin_b'); const run = await w.command(`${today()} 10:00:00`, 'paymob:refunds-sync'); assert.equal(run.code, 0, run.out); assert.equal(await one("select sum(l.credit - l.debit)::numeric(12,3)::text from journal_lines l join journal_entries x on x.id = l.journal_entry_id join accounts k on k.id = l.account_id where k.system_key = 'paymob_refunds_pending' and x.source = 'عكس استرجاع Paymob' and x.sourceable_id = $1", [c.id]), '10.500', 'the entry of the cancelled one was not taken back'); assert.equal(await shelf(), there + 1, 'the piece that had come back was counted twice')
    await refund(g, 5250); await treat(re, { kind: 'compensation', amount: 5.25 }); const p = (await s.page()).position; assert.deepEqual([p.unexplained, p.undecided.count], [0, 0]); const rec = (await s.owner.get('/admin/finance/receivables')).json.props; assert.equal((rec.reconciliation ?? rec.reconcile).balanced, true, JSON.stringify(rec.reconciliation ?? rec.reconcile))
    const left = await offered(); await s.pay(left, 0, Math.round(left.reduce((t, y) => t + y.amount * 1000, 0)) / 1000); assert.equal((await s.last()).status, 'posted', JSON.stringify(await s.last())); assert.equal(await s.clearing(), '0.000'); assert.deepEqual((await ledger()).slice(0, stood.length), stood); await w.sound()
  })
})

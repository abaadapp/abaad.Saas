// The change of the database for the refunds of Paymob, on a shop that already works: nobody's figure moves.
// The world of the tests has the new shape; it is taken back first (which proves the way back too), and the shop lives a
// while on the shape of before, served by this very code with its switches off.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { today, world } from './kit.mjs'
import { DOOR, shop } from './paymob-shop.mjs'

const w = await world({ connections: 5 }), file = (n) => readFileSync(resolve(import.meta.dirname, '../deploy/paymob-refunds', n), 'utf8'), run = (n) => w.q(file(n)), s = await (async () => { await run('back3.sql'); await run('back2.sql'); await run('back.sql'); return shop(w, { round: true }) })()
const facts = async () => { const out = []; for (const q of file('facts.sql').split('\n').filter((l) => l.startsWith('select'))) out.push(Object.values((await w.q(q))[0])[0]); return out }
let columns
/** Every row of every table, in the columns that were there before */
const everything = async () => {
  columns ??= Map.groupBy(await w.q("select table_name t, column_name c from information_schema.columns join information_schema.tables using (table_schema, table_name) where table_schema = 'public' and table_type = 'BASE TABLE' and table_name not in ('sessions', 'cache', 'cache_locks') order by 1, ordinal_position"), (r) => r.t)
  const out = {}; for (const [t, cs] of columns) out[t] = (await w.q(`select count(*) || ':' || coalesce(md5(string_agg(r, '|' order by r)), '') h from (select concat_ws('~', ${cs.map((c) => `coalesce("${c.c}"::text, '∅')`).join(', ')}) r from "${t}") x`))[0].h
  return out
}
const seen = async () => { const p = await s.page(); return { clearing: p.clearing, settlements: p.settlements.map((x) => [x.id, x.gross, x.fee, x.net, x.status, x.items, x.hold_reason]), payouts: p.payouts.map((x) => [x.key, x.amount, x.booked, x.reason]) } }

test('a shop that works: before, after, and with the switches on', async () => {
  // Settled, held, cancelled, a draft, an old payout without names; refunds told by Paymob and handled or not; a line of the bank
  const [a, b, c, d, e] = [await s.bought(), await s.bought(), await s.bought(), await s.bought(), await s.bought()], l = await s.linked(), k = await s.linked(); await s.pay([a, b], 0.42, 20.58, { reference: 'M-1' }); await s.back(b); await s.cancel(b); await s.back(c, 5250); await s.oneBack(c); await s.pay([c], 0, 10.5); await s.back(k, 5250); await s.pay([l], 0.5, 10)
  await s.back(d); await s.pay([d], 0, 10.5); await s.owner.post(`${DOOR}/${(await s.last()).id}/cancel`); const draft = (await s.owner.post(DOOR + '/drafts', { fee: 0, net: 10.5, settled_on: today() })).json.id; await s.owner.post(`${DOOR}/${draft}/items`, { items: [e.key] })
  await w.q("insert into paymob_settlements (business_id, gross, fee, net, settled_on, status, created_at, updated_at) values (2, 7, 0.1, 6.9, '2026-01-05', 'legacy', '2026-01-05', now()), (1, 3, 0, 3, '2026-01-05', 'legacy', '2026-01-05', now())"); await w.q('insert into bank_statement_lines (business_id, date, amount, reference, created_at, updated_at) values (2, $1, 20.58, $2, now(), now()), (1, $1, 5, $2, now(), now())', [today(), 'M-1'])
  assert.deepEqual((await w.q('select status, count(*) n from paymob_settlements where business_id = 2 group by 1 order by 1')).map((r) => r.status), ['cancelled', 'draft', 'held', 'legacy', 'posted'])
  const had = await everything(), figures = await facts(), page = await seen()
  // Somebody is writing in the table at that moment: the change does not wait for him, it fails clean and is run again
  const { Client } = (await import('node:module')).createRequire(resolve(import.meta.dirname, '../server/package.json'))('pg'), db = (await w.one('select current_database() d')).d, other = new Client({ host: '127.0.0.1', port: Number(process.env.NT_PGPORT), user: 'abaad_test', password: 'x', database: db }); await other.connect()
  await run('up.sql'); await other.query('begin'); await other.query('update paymob_settlements set notes = notes'); await assert.rejects(run('up2.sql'), /lock timeout/); await w.q('rollback'); await other.query('rollback'); await other.end(); assert.equal((await w.one("select count(*) n from information_schema.columns where column_name in ('paymob_refund_id', 'fee_tax', 'paymob_settlement_id') and table_name in ('paymob_settlement_items', 'paymob_settlements', 'bank_statement_lines') and not (table_name = 'paymob_settlement_items' and column_name = 'paymob_settlement_id')")).n, 0)
  await run('up2.sql'); await run('up3.sql'); assert.deepEqual(await everything(), had, 'a row that was there reads differently'); assert.deepEqual(await facts(), figures); assert.deepEqual(await seen(), page, 'the screen says something else with the switches off')
  for (const n of ['up.sql', 'up2.sql', 'up3.sql']) { await assert.rejects(run(n), /already exists/); await w.q('rollback') } assert.deepEqual(await everything(), had)
  // The switches: the log is built from what was kept, and nothing else is written
  await w.turn(null, { env: { PAYMOB_REFUND_LOG: 'all', PAYMOB_REFUND_SETTLE: 'all', PAYMOB_REFUND_ENTRY: 'all' } }); s.owner = await w.as('admin_b'); assert.equal((await s.page()).position.behind, 4); const mine = await everything()
  const r = await w.command(`${today()} 10:00:00`, 'paymob:refunds-sync'); assert.equal(r.code, 0, r.out); const now = await everything(); assert.deepEqual(Object.keys(mine).filter((t) => mine[t] !== now[t]), []); assert.equal((await w.one('select count(*) n from paymob_refunds')).n, 4)
  const p = (await s.page()).position; assert.equal((p.waiting.amount + p.owed.amount + p.apart.amount + p.old_payouts + p.unexplained).toFixed(3), p.balance.toFixed(3)); assert.equal(p.unexplained, 0, 'the old payout has no entry, and explains itself'); assert.deepEqual((await seen()).settlements, page.settlements); assert.deepEqual(await facts(), figures); await w.sound()
  // And the way back, while nothing was settled with a refund
  await run('back3.sql'); await run('back2.sql'); await run('back.sql'); assert.deepEqual(await everything(), now); assert.deepEqual(await facts(), figures)
})

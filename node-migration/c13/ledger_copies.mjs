// C13 — the same call to every copy of Ledger::reverse and Ledger::post in the tree, and to Laravel. Prints a table: copy × case. Slot databases only (it leaves a few entries behind).
//   node --import "$PWD/server/node_modules/@poppinss/ts-exec/build/index.js" c13/ledger_copies.mjs
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), php = (a, input) => { const r = spawnSync('php', [`${POC}/c13/ledger_copies.php`, ...a], { input, encoding: 'utf8', maxBuffer: 1e9 }); if (r.status) throw new Error(r.stdout + r.stderr); return r.stdout.trim().split('\n').map((l) => JSON.parse(l)) }
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
/** invoices/ledger.ts takes `num` from kit.ts, which needs a booted Adonis app: the same file, with `num` from where kit re-exports it */
async function importI() { const f = `${POC}/server/app/invoices/_c13_ledger.ts`, s = readFileSync(`${POC}/server/app/invoices/ledger.ts`, 'utf8'); if (!s.includes("from './kit.js'")) throw new Error('invoices/ledger.ts no longer imports kit.js'); writeFileSync(f, s.replace(/import \{ num, Refused, type Books, type Row \} from '.\/kit.js'/, "import { num, type Row } from '../console/ctx.js'; type Books = any; class Refused extends Error {}")); try { return await import('../server/app/invoices/_c13_ledger.js') } finally { rmSync(f) } }
const { db } = await import('../server/app/t4/env.js'), { Ctx } = await import('../server/app/console/ctx.js')
const C = await import('../server/app/console/support/ledger.js'), F = await import('../server/app/finance/support/ledger.js'), I = await importI(), P = await import('../server/app/purchases/support/ledger.js'), T3 = await import('../server/app/t3/sale.js')
const [e] = php(['--fixtures'])
const cases = []
for (const [k, entry] of Object.entries(e)) for (const [r, reason] of [['null', null], ['text', 'سببُ العكس'], ['"0"', '0'], ['300 chars', 'س'.repeat(300)]]) cases.push({ name: `reverse ${k} · reason ${r}`, fn: 'reverse', entry, reason })
cases.push({ name: 'reverse, English', fn: 'reverse', entry: e.doc, reason: 'why', locale: 'en' })
const closed = "insert into settings (business_id, key, value, created_at, updated_at) values (1, 'books_closed_through', to_char(now() + interval '2 days', 'YYYY-MM-DD'), now(), now())", filed = closed.replace('books_closed_through', 'vat_filed_through')
cases.push({ name: 'reverse, books closed', fn: 'reverse', entry: e.doc, reason: 'x', before: [closed] }, { name: 'reverse, VAT filed', fn: 'reverse', entry: e.doc, reason: 'x', before: [filed] })
const post = (name, lines, o = {}) => cases.push({ name: 'post ' + name, fn: 'post', description: 'تجربة', source: 'مبيعات', date: '2026-12-10', lines, ...o })
const L = (a, d, c) => ({ account: a, ...(d === undefined ? {} : { debit: d }), ...(c === undefined ? {} : { credit: c }) })
post('two lines', [L('cash', 3.0005), L('sales', undefined, 3.0005)]); post('half baisa split', [L('cash', 1.0005), L('receivable', 2.0005), L('sales', undefined, 3.001)]); post('one line', [L('cash', 1)]); post('unbalanced by one baisa', [L('cash', 1.001), L('sales', undefined, 1)])
post('both sides on a line', [L('cash', 1, 1), L('sales', undefined, 1)]); post('zero line', [L('cash', 0), L('sales', undefined, 0)]); post('same account twice', [L('cash', 1), L('cash', undefined, 1)]); post('negative', [L('cash', -1), L('sales', undefined, -1)])
post('unknown account', [L('nope', 1), L('sales', undefined, 1)]); post('bank', [L('bank', 1), L('sales', undefined, 1)]); post('closed account', [L('cash', 1), L('sales', undefined, 1)], { before: ["update accounts set active = false where business_id = 1 and system_key = 'sales'"] })
post('books closed', [L('cash', 1), L('sales', undefined, 1)], { before: [closed.replace("to_char(now() + interval '2 days', 'YYYY-MM-DD')", "'2026-12-10'")] }); post('day after the closing', [L('cash', 1), L('sales', undefined, 1)], { before: [closed.replace("to_char(now() + interval '2 days', 'YYYY-MM-DD')", "'2026-12-09'")] }); post('English refusal', [L('cash', 1), L('cash', undefined, 1)], { locale: 'en' })
const want = php([], cases.map((c) => JSON.stringify(c)).join('\n') + '\n')
const reversers = { 'finance/support/ledger.ts': (x, c) => F.reverse(x, c.entry, null, 1, c.reason), 'invoices/ledger.ts': (x, c) => I.reverse(x, c.entry, { userId: 1, reason: c.reason }), 'purchases/support/ledger.ts': (x, c) => P.reverse(x, c.entry, null, 1, c.reason) }
const { parse } = await import('../server/app/console/clock.js')
const posters = { 'console/support/ledger.ts': (x, c) => C.post(x, { bid: 1, description: c.description, lines: c.lines, date: parse(c.date), source: c.source, branchId: 1, userId: 1 }),
  't3/sale.ts': async (x, c, client) => { await T3.post(client, 1, c.description, c.lines, c.date, c.source, 1, 1, null, null); return (await client.query('select max(id) id from journal_entries')).rows[0] } }
async function show(q, id, of) {
  if (!id) return null
  const r = (await q('select branch_id::int, entry_date::text, description, source, sourceable_type, sourceable_id::int, created_by::int, posted, reverses_id::int from journal_entries where id = $1', [id]))[0]
  r.lines = await q('select account_id::int, debit::text, credit::text, memo from journal_lines where journal_entry_id = $1 order by id', [id])
  if (of) r.original_reversed = (await q('select reversed_at is not null r from journal_entries where id = $1', [of]))[0].r
  return r
}
class Undo extends Error {}
let diffs = 0, n = 0
for (const [i, c] of cases.entries()) for (const [file, call] of Object.entries(c.fn === 'reverse' ? reversers : posters)) {
  const client = await db.connect(), x = new Ctx(client, c.locale ?? 'ar', () => {}); x.bid = 1; x.user = { id: 1 }; let got
  try { await x.tx(async () => { for (const s of c.before ?? []) await client.query(s)
    try { const made = await x.tx(() => call(x, c, client)); got = await show((t, v) => client.query(t, v).then((r) => r.rows), made?.id, c.fn === 'reverse' ? c.entry : null) } catch (err) { got = { refused: err.constructor.name, message: err.message } }
    throw new Undo() }) } catch (err) { if (!(err instanceof Undo)) got = { refused: 'connection', message: err.message } } finally { client.release() }
  n++; const a = want[i], keys = (o) => (o && !o.refused ? JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]])) : o === null ? 'null' : 'refused: ' + o.message)
  if (keys(a) === keys(got)) continue
  diffs++; const what = a && got && !a.refused && !got.refused ? Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(got[k])).map((k) => `${k}: Laravel ${JSON.stringify(a[k])?.slice(0, 90)} · copy ${JSON.stringify(got[k])?.slice(0, 90)}`).join(' | ') : `Laravel ${keys(a).slice(0, 170)} · copy ${keys(got).slice(0, 170)}`
  console.log(`DIFF  ${file}  ${c.name}\n        ${what}`)
}
console.log(`ledger copies: ${n} calls, ${diffs} differ from Laravel`); await db.end(); process.exit(diffs ? 1 : 0)

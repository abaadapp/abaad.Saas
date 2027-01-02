// ops/readonly-measure/sales-figures.sql is run by the owner on an isolated copy of the real books. It is a second writing of what the screens reckon,
// so it is held to them here: every day of an invented shop, in the file and on the dashboard. Tax is 5%.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world(), owner = await w.as('admin_a'), ok = { headers: { Accept: 'application/json' } }; await w.wholePlan()
const amount = (v) => Number(/-?[\d,]*\.\d+/.exec(String(v ?? '0.0').replace('−', '-'))[0].replace(/,/g, '')), plain = (s) => String(s ?? '').replace(/[\u2068\u2069]/g, '').replace(/\u00A0/g, ' ')
const day = (n) => new Date(Date.now() + 4 * 3600e3 - n * 86400e3).toISOString().slice(0, 10)
const sell = async (qty, uuid) => { const r = await owner.post('/pos/checkout', { items: [{ id: 1, name: 'x', qty }], payment_method: 'نقدي', client_uuid: uuid }, ok); assert.equal(r.status, 200, r.text); return w.one('select id, number from orders where business_id = 1 order by id desc limit 1') }
const correct = async (o, quantity) => { const { id } = await w.one('select id from order_items where order_id = $1', [o.id]), r = await owner.put(`/admin/orders/${o.number}/items/${id}`, { quantity, reason: 'تصحيح', settle: 'refunded', payment_method: 'نقدي' }); assert.ok(r.status < 400, r.text) }
const move = async (o, n) => { await w.q("update orders set ordered_at = ordered_at - $2 * interval '1 day', created_at = created_at - $2 * interval '1 day' where id = $1", [o.id, n]); await w.q("update journal_entries set entry_date = entry_date - $2::int where business_id = 1 and sourceable_id = $1 and sourceable_type like '%Order'", [o.id, n]) }
const cancel = async (o) => { await w.q("update orders set status = 'قيد التجهيز' where id = $1", [o.id]); await owner.post(`/admin/orders/${o.number}/status`, { status: 'ملغي' }); assert.equal((await w.one('select status from orders where id = $1', [o.id])).status, 'ملغي') }

// three days ago 4 sold, 2 days ago 3 sold, yesterday 2; today 1 made 3, 4 cut to 3, 2 sold and cancelled, the 4 of three days ago and the 2 of yesterday cancelled, an invoice and a note
const a = await sell(4, 'a'); await move(a, 3); const b = await sell(3, 'b'); await move(b, 2); const c = await sell(2, 'c'); await move(c, 1)
await correct(await sell(1, 'd'), 3); await correct(await sell(4, 'e'), 3); await cancel(await sell(2, 'f')); await cancel(a); await cancel(c)
const customer = (await w.one("insert into customers (business_id, name, phone, created_at, updated_at) values (1, 'زبون', '96890000001', now(), now()) returning id")).id
await owner.post('/admin/customer-invoices', { customer_id: customer, issued_at: today(), payment_method: 'آجل', issue: true, items: [{ product_id: 1, description: 'ورد', quantity: 1, unit_price: 8, tax_rate: 5 }] })
await owner.post(`/admin/customer-invoices/${(await w.one('select id from customer_invoices')).id}/credit-note`, { amount: '3.150', tax_amount: '0.150', basis: 'discount', reason: 'خصم لاحق', token: 'n1' }); assert.equal((await w.one('select count(*)::int n from customer_credit_notes')).n, 1)
// one sale that the books refuse, as their day is closed, and a return written by hand in the journal
await w.q("insert into settings (business_id, key, value, created_at, updated_at) values (1, 'books_closed_through', $1, now(), now())", [today()]); await sell(1, 'g'); await w.q("delete from settings where business_id = 1 and key = 'books_closed_through'")
assert.equal((await w.one("select count(*)::int n from orders o where not exists (select 1 from journal_entries e where e.sourceable_id = o.id and e.sourceable_type like '%Order')")).n, 1)
await owner.post('/pos/movements', { kind: 'expense', amount: '1.5', description: 'ماء', client_uuid: 'm1' }, ok)

const file = readFileSync(new URL('../../ops/readonly-measure/sales-figures.sql', import.meta.url), 'utf8'), name = (await w.one('select current_database() as n')).n
const psql = (text) => execFileSync('psql', ['-X', '-q', '-A', '-t', '-F', '|', '-v', 'ON_ERROR_STOP=1', '-h', '127.0.0.1', '-p', process.env.NT_PGPORT, '-U', 'abaad_test', '-d', name, '-f', '-'], { input: text, env: { ...process.env, PGPASSWORD: 'x' }, encoding: 'utf8' })

test('it refuses a database that is not an isolated copy', () => assert.equal(psql(file).trim(), 'REFUSED: this is not an isolated restore-test database'))
test('every check says OK, and each day is what the screen of that day says', async () => {
  const open = file.replace("'^abaad_restoretest_[0-9]{14}$'", "'.'"); assert.notEqual(open, file)
  const out = psql(open.replace('\\echo == END', `\\echo == DAYS\nselect day, before, gross, undone, net, profit_before, profit_after from compared where shop = 1 order by day;\n\\echo == END`))
  const part = (from, to) => out.slice(out.indexOf(from), out.indexOf(to)).split('\n').slice(1).filter(Boolean).map((l) => l.split('|'))
  const checks = part('== 1.', '== 2.'); assert.equal(checks.length, 6); assert.deepEqual(checks.filter((l) => l[2] !== 'OK'), [])
  const days = Object.fromEntries(part('== DAYS', '== END').map(([d, ...v]) => [d, v.map(Number)])); assert.equal(Object.keys(days).length, 4)
  for (const [d, [, gross, undone, net, , after]] of Object.entries(days)) {
    const stats = (await owner.get(`/admin/dashboard?period=custom&from=${d}&to=${d}`, { status: 200 })).json.props.stats, sales = stats.find((s) => s.key === 'sales'), said = (word) => { const l = plain(sales.hint).split('\n').find((x) => x.includes(word)); return l ? amount(l) : null }
    assert.deepEqual([gross, undone, net, after].map((v) => Math.round(v * 1000)), [amount(sales.value), said('مرتجعات وإلغاءات') ?? 0, said('صافي المبيعات') ?? amount(sales.value), amount(stats.find((s) => s.key === 'net_profit').value)].map((v) => Math.round(v * 1000)), d)
  }
  // the cost of a rose is 1.100: three days ago 4 sold, yesterday 2 — 4.400 and 2.200 leave the profit of those days and come back today
  const shift = (d) => Math.round((days[d][5] - days[d][4]) * 1000); assert.deepEqual([3, 2, 1, 0].map((n) => shift(day(n))), [-4400, 0, -2200, 6600])
})

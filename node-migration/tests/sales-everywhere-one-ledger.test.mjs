// The register of sales, the branches report, the weekly one, the seasons report and a season's own page read what is sold,
// what is undone and the net the way the dashboard does. Tax is off; the rose sells at 2.500. Numbers by hand:
// yesterday 4 roses (10.000) sold then cancelled today; today 2 roses (5.000) sold. Two days: sold 15.000, undone 10.000, net 5.000.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { today, world } from './kit.mjs'

const w = await world(), owner = await w.as('admin_a')
await w.wholePlan(); await w.vat(1, 0)
const back = (n) => new Date(Date.now() + 4 * 3600e3 - n * 86400e3).toISOString().slice(0, 10)
const yesterday = back(1), both = `period=custom&from=${yesterday}&to=${today()}`
const props = async (url, who = owner) => (await who.get(url, { status: 200 })).json.props
const season = (await w.one("insert into seasons (business_id, name, starts_at, ends_at, created_at, updated_at) values (1, 'موسم', $1, $2, now(), now()) returning id", [back(30), back(-30)])).id
const sell = async (qty, uuid) => {
  const r = await owner.post('/pos/checkout', { items: [{ id: 1, name: 'x', qty }], payment_method: 'نقدي', client_uuid: uuid }, { headers: { Accept: 'application/json' } }); assert.equal(r.status, 200)
  const o = await w.one('select id, number from orders where business_id = 1 order by id desc limit 1')
  await w.q('update order_items set season_id = $2 where order_id = $1', [o.id, season]); return o
}
const old = await sell(4, 'e1')
await w.q("update orders set ordered_at = ordered_at - interval '1 day', created_at = created_at - interval '1 day' where id = $1", [old.id])
await w.q("update journal_entries set entry_date = $2 where business_id = 1 and sourceable_id = $1 and sourceable_type like '%Order'", [old.id, yesterday])
await w.q("update orders set status = 'قيد التجهيز' where id = $1", [old.id])
assert.ok((await owner.post(`/admin/orders/${old.number}/status`, { status: 'ملغي' })).status < 400)
await sell(2, 'e2')

describe('one ledger behind every figure of sales', () => {
  test('the dashboard: sold 15.000, undone 10.000, net 5.000 over the two days', async () => {
    const c = (await props('/admin/dashboard?' + both)).stats.find((s) => s.key === 'sales')
    assert.match(String(c.value), /15\.000/); assert.match(String(c.hint), /10\.000/); assert.match(String(c.hint), /5\.000/)
  })
  test('the register of sales says the same, and its till card too; today alone is 5.000 sold and 10.000 undone', async () => {
    const t = (await props('/admin/customer-invoices/sales?' + both)).totals
    assert.deepEqual([t.sales, t.returns, t.net_sales, t.by_source.pos.sales, t.by_source.website.sales, t.by_source.invoice.sales], [15, 10, 5, 15, 0, 0])
    const d = (await props('/admin/customer-invoices/sales?range=today')).totals
    assert.deepEqual([d.sales, d.returns, d.net_sales], [5, 10, -5])
    const till = (await props('/admin/customer-invoices/pos-sales?' + both)).totals
    assert.deepEqual([till.sales, till.returns, till.net_sales], [15, 10, 5])
  })
  test('a register narrowed to some rows sums its rows and claims no ledger figure', async () => {
    const t = (await props('/admin/customer-invoices/sales?' + both + '&q=' + encodeURIComponent(old.number))).totals
    assert.equal(t.returns, null); assert.equal(t.net_sales, null)
  })
  // the CSV stays raw rows by the owner's decision; the Excel file carries the totals
  test('the Excel file of the register carries the three lines', async () => {
    const r = await fetch(`${w.base}/admin/customer-invoices/sales/export-xlsx?${both}&expected_business_id=1`, { redirect: 'manual', headers: { Cookie: owner.cookie() } }); assert.equal(r.status, 200)
    const dir = mkdtempSync(join(process.env.NT_TMP ?? tmpdir(), 'x-')), file = join(dir, 'f.xlsx'); writeFileSync(file, Buffer.from(await r.arrayBuffer()))
    const xml = execFileSync('unzip', ['-p', file], { maxBuffer: 64e6 }).toString('utf8'); rmSync(dir, { recursive: true })
    for (const name of ['إجمالي المبيعات', 'مرتجعات وإلغاءات', 'صافي المبيعات']) assert.ok(xml.includes(name), name)
  })
  test('the branches report and the weekly one', async () => {
    const b = (await props('/admin/reports/branches?' + both)).summary
    assert.deepEqual([b.gross_sales, b.returns, b.sales], [15, 10, 5])
    const k = (await props('/admin/reports/branches-weekly?' + both)).summary
    assert.equal(r3(k.gross_sales - k.returns), k.sales)
  })
  test('the seasons report and the season’s own page: sold 15.000, undone 10.000, net 5.000', async () => {
    const s = (await props('/admin/reports/seasons')).summary
    assert.deepEqual([s.gross_sales, s.returns, s.sales], [15, 10, 5])
    const one = (await props(`/admin/products/seasons/${season}`))
    const sum = (one.performance ?? one.report ?? one).summary
    assert.deepEqual([sum.gross_sales, sum.returns, sum.sales], [15, 10, 5])
  })
  // the Excel file of the seasons report: the same three lines with the same three numbers; its CSV stays raw rows
  test('the Excel file of the seasons report carries sold 15.000, undone 10.000 and net 5.000', async () => {
    const r = await fetch(`${w.base}/admin/reports/seasons/export/xlsx?expected_business_id=1`, { redirect: 'manual', headers: { Cookie: owner.cookie() } }); assert.equal(r.status, 200)
    const dir = mkdtempSync(join(process.env.NT_TMP ?? tmpdir(), 'x-')), file = join(dir, 'f.xlsx'); writeFileSync(file, Buffer.from(await r.arrayBuffer()))
    const xml = execFileSync('unzip', ['-p', file], { maxBuffer: 64e6 }).toString('utf8'); rmSync(dir, { recursive: true })
    const cells = [...xml.matchAll(/<c [^>]*>(?:<is>)?<[tv][^>]*>([^<]*)<\/[tv]>/g)].map((m) => m[1])
    const beside = (name) => { const i = cells.findIndex((c) => c.includes(name)); assert.ok(i >= 0, name + ' is not in the file'); return parseFloat(cells[i + 1]) }
    assert.deepEqual([beside('إجمالي المبيعات'), beside('مرتجعات وإلغاءات'), beside('صافي المبيعات')], [15, 10, 5])
  })
  // a payroll run books 46.000 of deductions as other income: it is profit, not a sale — no card of sales moves
  test('other income is not a sale: the cards of sales stay, the profit takes it and says so', async () => {
    const profit = async () => (await props('/admin/reports/profit?' + both)).summary, before = await profit()
    const acc = async (key) => (await w.one('select id from accounts where business_id = 1 and system_key = $1', [key])).id
    const e = (await w.one("insert into journal_entries (business_id, number, entry_date, description, source, posted, created_at, updated_at) values (1, 'T-OTHER', $1, 'خصومات المسيرة', 'رواتب', true, now(), now()) returning id", [today()])).id
    await w.q('insert into journal_lines (journal_entry_id, account_id, debit, credit) values ($1, $2, 46, 0), ($1, $3, 0, 46)', [e, await acc('cash'), await acc('other_income')])
    const after = await profit()
    assert.deepEqual([after.gross_sales, after.returns, after.sales], [15, 10, 5])
    assert.equal(after.other_income, 46); assert.equal(Math.round((after.net_profit - before.net_profit) * 1000), 46000)
    const t = (await props('/admin/customer-invoices/sales?' + both)).totals; assert.deepEqual([t.sales, t.returns, t.net_sales], [15, 10, 5])
    const board = (await props('/admin/dashboard?' + both)).stats
    assert.match(String(board.find((x) => x.key === 'sales').value), /15\.000/)
    assert.match(String(board.find((x) => x.key === 'net_profit').hint), /46\.000/)
    const r = (await props('/admin/reports/sales?' + both)).summary; assert.deepEqual([r.gross_sales, r.returns, r.sales], [15, 10, 5])
  })
  test('another shop sees none of it', async () => {
    const other = await w.as('admin_b'), t = (await props('/admin/customer-invoices/sales?' + both, other)).totals
    assert.deepEqual([t.sales, t.returns, t.net_sales], [0, 0, 0])
  })
})
const r3 = (v) => Math.round(v * 1000) / 1000

// One number, four places: what the screen of a report says is read out of its PDF as it is drawn, its Excel file and its CSV, under the same name.
// The PDF is opened and its text is read (pdftotext); an answer that is not a paper fails, whatever its reason. Tax is off; the rose sells at 2.500
// and costs 1.100. The day: 4 roses cut to 3, one rose made 3, 2 sold and cancelled, an invoice of 8.000 with a note of 3.000. Numbers by hand:
// sold 10 + 7.5 + 5 + 8 = 30.500; undone 2.5 + 5 + 3 = 10.500; net 20.000.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world(), owner = await w.as('admin_a'), ok = { headers: { Accept: 'application/json' } }
await w.wholePlan(); await w.vat(1, 0)
const sell = async (qty, uuid) => { const r = await owner.post('/pos/checkout', { items: [{ id: 1, name: 'x', qty }], payment_method: 'نقدي', client_uuid: uuid }, ok); assert.equal(r.status, 200, r.text); return w.one('select id, number from orders where business_id = 1 order by id desc limit 1') }
const correct = async (o, quantity) => { const { id } = await w.one('select id from order_items where order_id = $1', [o.id]), r = await owner.put(`/admin/orders/${o.number}/items/${id}`, { quantity, reason: 'تصحيح', settle: 'refunded', payment_method: 'نقدي' }); assert.ok(r.status < 400, r.text) }
await correct(await sell(4, 'a'), 3); await correct(await sell(1, 'b'), 3)
{ const o = await sell(2, 'c'); await w.q("update orders set status = 'قيد التجهيز' where id = $1", [o.id]); await owner.post(`/admin/orders/${o.number}/status`, { status: 'ملغي' }); assert.equal((await w.one('select status from orders where id = $1', [o.id])).status, 'ملغي') }
const customer = (await w.one("insert into customers (business_id, name, phone, created_at, updated_at) values (1, 'زبون', '96890000001', now(), now()) returning id")).id
await owner.post('/admin/customer-invoices', { customer_id: customer, issued_at: today(), payment_method: 'آجل', issue: true, items: [{ product_id: 1, description: 'ورد', quantity: 1, unit_price: 8, tax_rate: 0 }] })
await owner.post(`/admin/customer-invoices/${(await w.one('select id from customer_invoices')).id}/credit-note`, { amount: '3.000', tax_amount: '0', basis: 'discount', reason: 'خصم لاحق', token: 'n1' }); assert.equal((await w.one('select count(*)::int n from customer_credit_notes')).n, 1)

const dir = mkdtempSync(join(process.env.NT_TMP ?? tmpdir(), 'papers-')); process.on('exit', () => rmSync(dir, { recursive: true, force: true }))
const fetched = async (path, type) => { const r = await fetch(`${w.base}${path}${path.includes('?') ? '&' : '?'}expected_business_id=1`, { redirect: 'manual', headers: { Cookie: owner.cookie() } }), body = Buffer.from(await r.arrayBuffer()); assert.equal(r.status, 200, `${path}: ${r.status} ${w.log().slice(-400)}`); assert.match(String(r.headers.get('content-type')), type, path); return body }
const kept = (name, body) => { const f = join(dir, name); writeFileSync(f, body); return f }
const numeric = (s) => { const m = /-?[\d,]+(?:\.\d+)?/.exec(String(s ?? '').replace('−', '-')); return m ? Number(m[0].replace(/,/g, '')) : null }
/** [what the paper prints beside each name], in the order of the page */
const pdf = async (path) => {
  const body = await fetched(path, /application\/pdf/); assert.equal(body.subarray(0, 5).toString(), '%PDF-'); assert.ok(body.subarray(-1024).includes('%%EOF'), 'cut short')
  return execFileSync('pdftotext', ['-raw', '-enc', 'UTF-8', kept('p.pdf', body), '-']).toString('utf8').split('\n').map((l) => l.trim()).filter(Boolean)
}
// a name may be broken over two lines: it is followed by its number, and by nothing else between them
const under = (lines, name) => { const text = lines.join(' ').replace(/\s+/g, ' '), at = text.search(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' -?[\\d,]+\\.\\d{3}')); assert.ok(at >= 0, `"${name}" has no number on the paper: ${text.slice(0, 900)}`); return numeric(text.slice(at + name.length)) }
const xlsx = async (path) => {
  const xml = execFileSync('unzip', ['-p', kept('x.xlsx', await fetched(path, /spreadsheetml/))], { maxBuffer: 64e6 }).toString('utf8'), shared = [...xml.matchAll(/<si>([^]*?)<\/si>/g)].map((m) => [...m[1].matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((x) => x[1]).join(''))
  return [...xml.matchAll(/<c ([^>]*?)(?:\/>|>([^]*?)<\/c>)/g)].map(([, at, inner = '']) => { const v = /<v>([^<]*)<\/v>/.exec(inner)?.[1]; return /t="s"/.test(at) ? shared[Number(v)] : (/<t[^>]*>([^<]*)<\/t>/.exec(inner)?.[1] ?? v ?? '') })
}
const csv = async (path) => (await fetched(path, /csv/)).toString('utf8').replace(/^\uFEFF/, '').split(/\r?\n/).map((l) => [...l.matchAll(/"((?:[^"]|"")*)"|([^,]+)|(?<=,)(?=,|$)/g)].map((m) => m[1] ?? m[2] ?? ''))
const beside = (cells, name) => { const i = cells.findIndex((c) => String(c).startsWith(name)); assert.ok(i >= 0, `"${name}" is not in the file: ${cells.slice(0, 40).join(' | ')}`); return numeric(cells[i + 1]) }
const row = (lines, name) => { const l = lines.find((x) => String(x[0]).startsWith(name)); assert.ok(l, `"${name}" is not in the CSV: ${lines.slice(0, 20).map((x) => x.join(',')).join('\n')}`); return numeric(l[1]) }
const props = async (path) => (await owner.get(path, { status: 200 })).json.props, WORDS = JSON.parse((await import('node:fs')).readFileSync(new URL('../../lang/en.json', import.meta.url), 'utf8'))
const speak = async (locale) => { const r = await owner.post('/language', { locale }); assert.ok(r.status < 400, r.text) }
const NAMES = ['إجمالي المبيعات', 'مرتجعات وإلغاءات', 'صافي المبيعات'], HAND = [30.5, 10.5, 20]

// pdftotext gives Arabic letters in the order they are drawn, so names are read on the English paper; the Arabic one must then carry the same numbers in the same order
describe('the screen, the paper, Excel and CSV', () => {
  const reports = {
    'the sales report': { screen: async () => { const s = (await props('/admin/reports/sales?range=today')).summary; return [s.gross_sales, s.returns, s.sales] }, pdf: '/admin/reports/pdf?range=today', xlsx: '/admin/reports/xlsx?range=today', csv: '/admin/export/reports?range=today' },
    'the profit report': { screen: async () => { const s = (await props('/admin/reports/profit?range=today')).summary; return [s.gross_sales, s.returns, s.sales] }, pdf: '/admin/reports/profit/export/pdf?range=today', xlsx: '/admin/reports/profit/export/xlsx?range=today', csv: '/admin/reports/profit/export/csv?range=today' },
    'the register of sales': { screen: async () => { const t = (await props('/admin/customer-invoices/sales?range=today')).totals; return [t.sales, t.returns, t.net_sales] }, pdf: '/admin/customer-invoices/sales/export-pdf?range=today', xlsx: '/admin/customer-invoices/sales/export-xlsx?range=today', csv: null },
  }
  for (const [name, r] of Object.entries(reports)) test(`${name}: sold 30.500, undone 10.500, net 20.000 in every one of them`, async () => {
    await speak('ar'); assert.deepEqual(await r.screen(), HAND, 'the screen')
    const sheet = await xlsx(r.xlsx); assert.deepEqual(NAMES.map((n) => beside(sheet, n)), HAND, 'Excel')
    if (r.csv) { const lines = await csv(r.csv); assert.deepEqual(NAMES.map((n) => row(lines, n)), HAND, 'CSV') }
    const arabic = await pdf(r.pdf); await speak('en')
    const paper = await pdf(r.pdf); assert.deepEqual(NAMES.map((n) => under(paper, WORDS[n])), HAND, 'the paper')
    const money = (lines) => lines.join(' ').match(/-?[\d,]+\.\d{3}/g).filter((v) => v !== '0.000').sort(); assert.deepEqual(money(arabic), money(paper), 'the Arabic paper'); await speak('ar')
  })
  test('the profit of the day, its cost and its margin are one number on the screen and on the paper', async () => {
    const s = (await props('/admin/reports/profit?range=today')).summary; await speak('en'); const paper = await pdf('/admin/reports/profit/export/pdf?range=today'); await speak('ar')
    // 6 roses stand: 6.600 of cost; the 2 cancelled gave theirs back. 20 − 6.6 = 13.4
    assert.deepEqual([s.cogs, s.net_profit], [6.6, 13.4]); assert.deepEqual(['تكلفة البضاعة المباعة', 'صافي الربح'].map((n) => under(paper, WORDS[n])), [6.6, 13.4])
  })
  test('the payments on the paper of the sales report are those of the screen and sum to what was sold', async () => {
    const p = (await props('/admin/reports/sales?range=today')).paymentDistribution.series; assert.equal(Math.round(p.reduce((a, b) => a + b, 0) * 1000), 30500)
    const text = (await pdf('/admin/reports/pdf?range=today')).join(' '); for (const v of p) assert.ok(text.includes(v.toFixed(3)), `${v.toFixed(3)} is not on the paper`)
  })
  test('the register narrowed to a door or a word says on paper what it says on the screen', async () => {
    for (const q of ['source=pos', 'source=invoice', 'state=live']) {
      const t = (await props('/admin/customer-invoices/sales?range=today&' + q)).totals; await speak('en'); const paper = await pdf('/admin/customer-invoices/sales/export-pdf?range=today&' + q); await speak('ar')
      assert.equal(under(paper, WORDS[t.returns === null ? 'قيمة العمليات السارية المعروضة' : NAMES[0]]), t.sales, q); if (Math.abs(t.returns ?? 0) > 0.0005) assert.deepEqual([under(paper, WORDS[NAMES[1]]), under(paper, WORDS[NAMES[2]])], [t.returns, t.net_sales], q); else assert.ok(!paper.join(' ').includes(WORDS[NAMES[1]]), q)
    }
  })
})

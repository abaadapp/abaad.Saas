// C13 — المطابقةُ على حجمٍ يفوق الإنتاج: بذورُ الأقسام تُنسخ أضعافًا بروابطها وقيودها، ثمّ كلُّ مسارات القراءة في النظامين لمتاجرَ ثلاثة.
//   bash c8/db.sh seed && node c13/scale.mjs --times 12 [--routes نمط] [--only-crawl]      يغيّر قاعدةَ الفتحة: تُعاد بعده (bash c8/db.sh restore)
// ما تكشفه ولا تكشفه البذورُ الصغيرة: مكدسٌ يطفح، وقائمةٌ تتجاوز حدًّا، واستعلامٌ يبطؤ، وترتيبٌ عند التساوي
import { compareResponses, fetchPage, gaps, jarOf, L, N, q, db } from '../auto/lib.mjs'
import { variants } from '../auto/params.mjs'
import { loadRoutes } from '../manifest/lib.mjs'
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1] }, TIMES = Number(arg('times', 12)), SHOPS = [1, 5, 7], OFF = 1e6
const TABLES = 'customers customer_addresses suppliers products product_variants branch_stocks orders order_items order_item_addons customer_invoices customer_invoice_items customer_invoice_orders customer_payments customer_payment_allocations customer_credit_notes customer_credit_note_items customer_debit_notes transactions journal_entries journal_lines inventory_movements expenses activity_logs supplier_invoices supplier_invoice_items purchase_orders purchase_order_items goods_receipt_notes goods_receipt_note_items point_transactions stock_adjustments reviews boutique_component_dues'.split(' ')
async function clone() {
  const cols = await q("select table_name t, column_name c, data_type d, character_maximum_length n, is_generated g from information_schema.columns where table_schema = 'public' order by ordinal_position"), has = new Set(cols.map((x) => x.t)), T = TABLES.filter((t) => has.has(t))
  const fks = await q("select conrelid::regclass::text t, a.attname c, confrelid::regclass::text r from pg_constraint k join pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1] where contype = 'f' and array_length(conkey, 1) = 1")
  // وما لا مفتاحَ أجنبيًّا له يُعرف باسمه: product_id ← products
  for (const x of cols) if (/_id$/.test(x.c) && T.includes(x.t) && !fks.some((k) => k.t === x.t && k.c === x.c)) { const r = x.c.replace(/_id$/, '') + 's'; if (T.includes(r)) fks.push({ t: x.t, c: x.c, r }) }
  const uniq = await q("select i.indrelid::regclass::text t, a.attname c from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey) where i.indisunique")
  const MODEL = { Order: 'orders', CustomerInvoice: 'customer_invoices', CustomerPayment: 'customer_payments', Expense: 'expenses', SupplierInvoice: 'supplier_invoices', PurchaseOrder: 'purchase_orders', GoodsReceiptNote: 'goods_receipt_notes', CustomerCreditNote: 'customer_credit_notes', CustomerDebitNote: 'customer_debit_notes', StockAdjustment: 'stock_adjustments', Transaction: 'transactions', Customer: 'customers', Product: 'products' }
  const c = await db.connect()
  try {
    await c.query('begin'); await c.query("set local session_replication_role = 'replica'")
    // ما يتبع المتاجرَ الثلاثة: بعمود متجره، أو بأبيه المنسوخ
    const where = (t, a, d = 0) => { if (cols.some((x) => x.t === t && x.c === 'business_id')) return `${a}.business_id in (${SHOPS})`; const f = d < 4 && fks.find((k) => k.t === t && T.includes(k.r) && k.r !== t && where(k.r, 'z', d + 1)); return f ? `exists (select 1 from ${f.r} ${a}${d} where ${a}${d}.id = ${a}.${f.c} and ${where(f.r, a + d, d + 1)})` : null }
    const mine = Object.fromEntries(T.map((t) => [t, where(t, 'x')]))
    for (const t of T) {
      if (!mine[t]) { console.log('لم يُنسخ', t); continue }
      const list = cols.filter((x) => x.t === t && x.g !== 'ALWAYS'), u = new Set(uniq.filter((x) => x.t === t).map((x) => x.c))
      const val = ({ c: n, d, n: max }) => {
        const col = `x."${n}"`, fk = fks.find((k) => k.t === t && k.c === n)
        if (n === 'id') return `${col} + ${OFF} * k`
        if (fk && T.includes(fk.r) && mine[fk.r]) return `${col} + ${OFF} * k`
        if (/_id$/.test(n) && cols.some((x) => x.t === t && x.c === n.replace(/_id$/, '_type'))) return `case ${Object.entries(MODEL).filter(([, m]) => T.includes(m) && mine[m]).map(([k, m]) => `when x."${n.replace(/_id$/, '_type')}" in ('App\\Models\\${k}', '${m}') then ${col} + ${OFF} * k`).join(' ')} else ${col} end`
        if (u.has(n) && /char|text/.test(d)) return max ? `left(${col}, ${Math.max(1, max - 5)}) || '~' || k` : `${col} || '~' || k`
        if (u.has(n) && d === 'uuid') return 'gen_random_uuid()'
        if (/^(ordered_at|created_at|updated_at|date|issued_at|issue_date|entry_date|occurred_at)$/.test(n) && /date|timestamp/.test(d)) return `(${col} - k * interval '3 days')::${d}`
        return col
      }
      const sqlText = `insert into ${t} (${list.map((x) => `"${x.c}"`)}) select ${list.map(val)} from ${t} x cross join generate_series(1, ${TIMES}) k where x.id < ${OFF} and ${mine[t]}`
      const r = await c.query(sqlText).catch((e) => { throw new Error(`${t}: ${e.message} ${e.detail ?? ''}`) }); if (r.rowCount > 3000) console.log(t, r.rowCount)
      await c.query(`select setval(pg_get_serial_sequence('${t}', 'id'), (select max(id) from ${t}))`)
    }
    const [{ n }] = (await c.query('select count(*) n from (select journal_entry_id from journal_lines group by 1 having abs(sum(debit - credit)) > 0.0005) z')).rows; if (Number(n)) console.log('قيودٌ غير متوازنة في البذور:', n)
    await c.query('commit')
  } finally { c.release() }
  await q('analyze')
}
if (!process.argv.includes('--only-crawl')) await clone()
const re = new RegExp(arg('routes', '.')), gp = gaps(), skip = new Set(gp.skip_routes.map((s) => s.uri)), routes = loadRoutes().routes.filter((r) => r.method === 'GET' && !r.ref_patch && !r.domain && !skip.has(r.uri) && re.test(r.uri))
let n = 0, bad = 0; const slow = [], codes = {}
for (const [who, bid] of [['admin_a', 1], ['admin_e', 5], ['c2-big', 7]]) {
  const jar = await jarOf(who)
  const one = async (route) => { for (const v of (await variants(route, { name: who, key: who, business_id: bid, role: 'admin' })).list.filter((x) => /static|own/.test(x.label))) {
    const uri = v.uri + (/export|xlsx|csv|pdf/.test(v.uri) ? `${v.uri.includes('?') ? '&' : '?'}expected_business_id=${bid}&range=all` : '')
    const ask = async (b) => { const t = performance.now(); const r = await fetchPage(b, jar, uri, {}); return { r, ms: performance.now() - t } }
    const l = await ask(L), x = await ask(N); n++; codes[x.r.status] = (codes[x.r.status] ?? 0) + 1; slow.push([x.ms, l.ms, uri, who])
    const pdf = /pdf|sheet/.test(l.r.ctype ?? ''), d = pdf ? (l.r.status === x.r.status ? [] : [{ path: 'status', laravel: l.r.status, node: x.r.status }]) : compareResponses(l.r, x.r, gp).diffs.filter((z) => !/\.(ago|now|fetchedAt)$/.test(z.path))
    if (d.length || x.r.status >= 500) { const again = d.length && !pdf ? compareResponses(l.r, (await ask(L)).r, gp).diffs : []; if (!again.length || x.r.status >= 500) { bad++; console.log(`✗ ${who} ${uri} L ${l.r.status} N ${x.r.status} ${JSON.stringify(d.slice(0, 2)).slice(0, 330)}`) } }
  } }
  for (let i = 0; i < routes.length; i += 4) await Promise.all(routes.slice(i, i + 4).map((r) => one(r).catch((e) => { bad++; console.log(`✗ ${who} ${r.uri}: ${String(e.message ?? e).slice(0, 160)}`) })))
}
slow.sort((a, b) => b[0] - a[0]); console.log('أبطأُ ما في Node (م.ث Node / Laravel):\n' + slow.slice(0, 14).map(([a, b, u, w]) => `   ${a.toFixed(0)} / ${b.toFixed(0)}  ${w} ${u}`).join('\n'))
const sum = (i) => slow.reduce((s, x) => s + x[i], 0) / 1000; console.log(`${bad ? 'FAIL' : 'PASS'}  [c13] الحجم ×${TIMES + 1} — ${routes.length} مسارَ قراءة، ${n} مقارنة، ${bad} مختلفة · ${JSON.stringify(codes)} · المجموع Node ${sum(0).toFixed(0)}ث وLaravel ${sum(1).toFixed(0)}ث`); await db.end(); process.exit(bad ? 1 : 0)

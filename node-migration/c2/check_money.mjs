// C2 — حسابٌ ثالث لا يستعمل شيفرةَ Laravel ولا Node: يُعاد من الصفوف نفسِها بالبيسات الصحيحة (BigInt)، ثمّ يُقابَل بالنظامين وبالدفتر.
// المتجر 5 (سعود): سنداتُ الموردين في «المصروفات الشهريّة»، وعمولةُ البوتيك بالسياسة المتاحة (تقريبُ كلّ بند)، والفاتورةُ التي غطّتها النقاط. ويشترط أن تكشف البياناتُ الخطأ.
//   node c2/check_money.mjs     يحتاج بذور C2؛ يخرج 1 عند أيّ فرق
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { call, db } from './lib.mjs'
const BID = 5, who = { bid: BID, email: 'admin_e@poc.test', locale: 'ar', branch: null }, q = async (s, p = [BID]) => (await db.query(s, p)).rows
const b = (s) => { const [, sign, a, f = ''] = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(s)); return BigInt(sign + a + f.padEnd(3, '0').slice(0, 3)) }, of = (x) => BigInt(Math.round(x * 1000)), sum = (r, f) => r.reduce((n, x) => n + f(x), 0n)
const half = (gross, rate) => (gross * b(rate) / 10n + 5000n) / 10000n // النسبةُ بمئات النسبة: 33.33 ← 3333
let pass = 0; const bad = []; const eq = (what, mine, ...theirs) => theirs.forEach((t, i) => (mine === t ? pass++ : bad.push(`${what}: الحسابُ المستقلّ ${mine} ≠ ${['Laravel', 'Node'][i]} ${t}`)))
const must = (what, ok) => (ok ? pass++ : bad.push('البياناتُ لا تكشف الخطأ: ' + what))
/** السؤالُ نفسُه للنظامين */
const D = resolve(import.meta.dirname, '../results/c2')
async function both(vs) { writeFileSync(`${D}/money.in.jsonl`, vs.map((v) => JSON.stringify(v)).join('\n') + '\n'); execFileSync('php', [resolve(import.meta.dirname, 'oracle.php'), '--in', `${D}/money.in.jsonl`, '--out', `${D}/money.out.jsonl`]); const l = readFileSync(`${D}/money.out.jsonl`, 'utf8').trim().split('\n').map((x) => JSON.parse(x)), out = []; for (const [i, v] of vs.entries()) out.push([l[i].out, (await call(v)).out]); return out }

// ١) المشتريات: كلُّ الفترة وكلُّ شهرٍ فيه سند
const bills = await q("select issued_at::date::text as day, approval_status s, total::text, paid::text from supplier_invoices where business_id = $1"), live = bills.filter((x) => x.s === 'معتمد')
const spent = await q("select spent_at::date::text as day, amount::text, status from expenses where business_id = $1 and deleted_at is null and payroll_key is null"), isPaid = (e) => e.status === null || e.status === 'مدفوع'
const spans = [[{ range: 'all' }, () => true], ...[...new Set(bills.map((x) => x.day.slice(0, 7)))].map((m) => [{ period: 'month', month: m }, (d) => d.startsWith(m)])]
for (const [i, pair] of (await both(spans.map(([query]) => ({ op: 'list', name: 'expenses', ...who, query })))).entries()) {
  const inside = spans[i][1], [B, E] = [live.filter((x) => inside(x.day)), spent.filter((x) => inside(x.day))], tag = JSON.stringify(spans[i][0])
  const paid = sum(B, (x) => b(x.paid)), due = sum(B, (x) => (b(x.total) > b(x.paid) ? b(x.total) - b(x.paid) : 0n)), ePaid = sum(E.filter(isPaid), (x) => b(x.amount)), eDue = sum(E.filter((e) => !isPaid(e)), (x) => b(x.amount))
  const read = (o, label) => { const t = o.totals.find(([k]) => k.startsWith(label)); return t ? of(t[1]) : null }
  for (const [label, mine] of [['مشتريات الموردين: المدفوع', paid], ['مشتريات الموردين: المتبقي', due], ['المصروفات المسجلة: المدفوع', ePaid], ['المصروفات المسجلة: المستحق', eDue], ['إجمالي المدفوع في الفترة', paid + ePaid], ['إجمالي المستحق في الفترة', due + eDue]]) eq(`${label} ${tag}`, mine, ...pair.map((o) => read(o, label)))
}
const ledger = async (key) => b((await q(`select coalesce(sum(l.credit) - sum(l.debit), 0)::text v from journal_lines l join accounts a on a.id = l.account_id join journal_entries e on e.id = l.journal_entry_id where e.business_id = $1 and e.posted and a.system_key = '${key}'`))[0].v)
{ const mine = sum(live, (x) => b(x.total) - b(x.paid)), book = await ledger('payable'); mine === book ? pass++ : bad.push(`ذممُ الموردين: السندات ${mine} ≠ الدفتر ${book}`) }
must('معلَّقٌ أو مرفوضٌ أو ملغى لا يُحسب', bills.length - live.length >= 3); must('سندٌ جزئيُّ السداد', live.some((x) => b(x.paid) > 0n && b(x.paid) < b(x.total)))

// ٢) البوتيك: السياسةُ مشغَّلة ← كلُّ بندٍ إلى أقرب بيسة ثمّ الجمع؛ والورقةُ الأقدم بقاعدتها (مجموعُ الصنف)
const lines = await q("select i.boutique_id q, i.product_id p, i.total::text, i.boutique_rate::text rate, i.boutique_settlement_id s from order_items i join orders o on o.id = i.order_id where o.business_id = $1 and o.status <> 'ملغي' and not o.is_held and i.boutique_id is not null")
const ids = [...new Set(lines.map((x) => x.q))].sort((x, y) => x - y)
for (const [i, pair] of (await both(ids.map((id) => ({ op: 'sales', ...who, query: { range: 'all', boutique: String(id) } })))).entries()) {
  const mine = lines.filter((x) => x.q === ids[i]), gross = sum(mine, (x) => b(x.total)), comm = sum(mine, (x) => half(b(x.total), x.rate)), t = pair.map((o) => o.report.boutiqueTotals)
  eq(`بوتيك ${ids[i]} البيع`, gross, ...t.map((x) => of(x.gross))); eq(`بوتيك ${ids[i]} العمولة`, comm, ...t.map((x) => of(x.commission))); eq(`بوتيك ${ids[i]} الحصّة`, gross - comm, ...t.map((x) => of(x.net)))
}
must('تقريبُ البند يخالف تقريبَ المجموع', ids.some((id) => { const m = lines.filter((x) => x.q === id); return sum(m, (x) => half(b(x.total), x.rate)) !== half(sum(m, (x) => b(x.total)), m[0].rate) }))
const sheets = await q("select id, period, gross::text, commission::text, net::text, rounding, expense_id from boutique_settlements where business_id = $1 order by id")
for (const s of sheets) {
  const mine = lines.filter((x) => x.s === s.id), gross = sum(mine, (x) => b(x.total)), groups = s.rounding === 'line' ? mine.map((x) => [x]) : Object.values(Object.groupBy(mine, (x) => x.p)), comm = sum(groups, (g) => half(sum(g, (x) => b(x.total)), g[0].rate))
  eq(`ورقة ${s.period} البيع`, gross, b(s.gross)); eq(`ورقة ${s.period} العمولة (${s.rounding ?? 'قبل السياسة'})`, comm, b(s.commission)); eq(`ورقة ${s.period} الصافي`, gross - comm, b(s.net))
  eq(`ورقة ${s.period} ومصروفُها`, gross - comm, b((await q('select amount::text v from expenses where id = $1', [s.expense_id]))[0].v))
}
must('ورقةٌ قبل السياسة وأخرى بعدها', sheets.some((s) => s.rounding === null) && sheets.some((s) => s.rounding === 'line'))

// ٣) فاتورةُ النقاط: إجماليُّها صفرٌ بلا قيد، وتُعدّ شراءً للعميل في تقرير العملاء
const inv = await q("select customer_id c, customer_name n, total::text, loyalty_points::int pts, status, exists (select 1 from journal_entries e where e.sourceable_type = 'App\\Models\\CustomerInvoice' and e.sourceable_id = v.id) posted from customer_invoices v where business_id = $1")
const sales = await q("select customer_id c, total::text from orders where business_id = $1 and status <> 'ملغي' and not is_held and customer_id is not null"), zeros = inv.filter((x) => x.pts > 0 && b(x.total) === 0n && x.status === 'صادرة')
const [rep] = await both([{ op: 'report', key: 'customers', ...who, query: { range: 'all' } }])
for (const c of [...new Set(inv.map((x) => x.c))]) {
  const V = inv.filter((x) => x.c === c && x.status === 'صادرة'), O = sales.filter((x) => x.c === c), rows = rep.map((o) => o.rows.find((r) => r.name === V[0].n))
  eq(`${V[0].n}: عددُ مشترياته`, BigInt(V.length + O.length), ...rows.map((r) => BigInt(r?.orders ?? -1))); eq(`${V[0].n}: مجموعُها`, sum([...V, ...O], (x) => b(x.total)), ...rows.map((r) => of(r?.total ?? -1)))
}
must('فاتورةٌ صفريّةٌ بلا قيد', zeros.length >= 4 && zeros.every((x) => !x.posted)); must('عميلٌ لا شراءَ له سواها', zeros.some((z) => inv.filter((x) => x.c === z.c).length === 1 && !sales.some((s) => s.c === z.c))); must('ملغاةٌ لا تُعدّ', inv.some((x) => x.pts > 0 && x.status !== 'صادرة'))
await db.end(); for (const x of bad) console.log('✗', x)
console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c2-money] ${pass} مقابلةً صحيحة، ${bad.length} فروق`); process.exit(bad.length ? 1 : 0)

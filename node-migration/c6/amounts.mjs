// C6 — صحّةُ المبالغ بحكمٍ مستقلّ لا بمقارنة النظامين: كلُّ ما كتبته السيناريوهاتُ يُعاد حسابُه هنا بالبيسة (أعدادٌ صحيحة) من القواعد، ويُسأل عنه الدفتر. خطأٌ يقع فيه النظامان معًا يظهر هنا.
//   node c6/amounts.mjs [بادئات] [--quiet] [--self]        --self: يُفسد الصفوفَ عمدًا ويتأكّد أنّ المدقّقَ يراها   --vectors: نواتجُ PHP في c6/results ‏(بعد c6/vectors.mjs)
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { OUT } from './lib.mjs'
import { q } from './world.mjs'
const M = (c) => `round(${c} * 1000)::bigint::text as ${c.split('.').at(-1)}`, B = (v) => BigInt(v ?? 0)
/** القسمةُ إلى أقرب بيسة، والنصفُ إلى أعلى */
const half = (n, d) => (n < 0n ? -((-n * 2n + d) / (2n * d)) : (n * 2n + d) / (2n * d)), sum = (xs) => xs.reduce((a, b) => a + b, 0n)
const inList = (ids) => (ids.length ? ids.join(',') : '-1')

/** يحاكم ما أُدرج أو تبدّل في `rows` ‏(فرقُ السيناريو). يعيد المخالفات نصًّا */
export async function audit(rows) {
  const bad = [], ids = (t) => [...new Set([...(rows[t]?.inserted ?? []), ...(rows[t]?.updated ?? []).map((u) => u.after)].map((r) => Number(r.id)))], born = (t) => (rows[t]?.inserted ?? []).map((r) => Number(r.id))
  const no = (ok, text) => { if (!ok) bad.push(text) }
  // ── الدفتر: كلُّ قيدٍ متوازن، وكلُّ سطرٍ طرفٌ واحدٌ موجب ──
  for (const e of await q(`select e.id, e.source, e.business_id, sum(round(l.debit*1000))::bigint::text d, sum(round(l.credit*1000))::bigint::text c, bool_or(l.debit < 0 or l.credit < 0 or (l.debit > 0 and l.credit > 0) or (l.debit = 0 and l.credit = 0)) odd, bool_or(a.business_id <> e.business_id) stray from journal_entries e join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id where e.id in (${inList(born('journal_entries'))}) group by e.id`))
    no(e.d === e.c && B(e.d) > 0n && !e.odd && !e.stray, `قيد ${e.id} (${e.source}): مدين ${e.d} دائن ${e.c}${e.odd ? ' وسطرٌ معيب' : ''}${e.stray ? ' وحسابُ متجرٍ آخر' : ''}`)
  const empty = await q(`select id from journal_entries e where id in (${inList(born('journal_entries'))}) and not exists (select 1 from journal_lines l where l.journal_entry_id = e.id)`)
  no(!empty.length, `قيدٌ بلا أسطر: ${empty.map((e) => e.id)}`)
  /** أسطرُ قيود مستندٍ بحساباتها: {receivable: مدين - دائن, …}؛ والعكسُ معها أو دونها */
  const book = async (type, id, { live = false } = {}) => Object.fromEntries((await q(`select coalesce(a.system_key, p.system_key, 'code:' || a.code) k, sum(round((l.debit - l.credit) * 1000))::bigint::text v from journal_entries e join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id left join accounts p on p.id = a.parent_id where e.sourceable_type = $1 and e.sourceable_id = $2 ${live ? 'and e.reverses_id is null and e.reversed_at is null' : ''} group by 1 having sum(l.debit - l.credit) <> 0`, ['App\\Models\\' + type, id])).map((r) => [r.k, B(r.v)]))
  const same = (got, want) => { const w = Object.fromEntries(Object.entries(want).filter(([, v]) => v !== 0n)); return Object.keys({ ...got, ...w }).every((k) => (got[k] ?? 0n) === (w[k] ?? 0n)) }, show = (o) => Object.entries(o).map(([k, v]) => `${k}=${v}`).join(' ')

  // ── الفواتير ──
  const touched = new Set([...ids('customer_invoices'), ...(rows.customer_payment_allocations?.inserted ?? []).map((a) => Number(a.customer_invoice_id)), ...['customer_credit_notes', 'customer_debit_notes'].flatMap((t) => (rows[t]?.inserted ?? []).map((n) => Number(n.customer_invoice_id)))])
  for (const i of await q(`select id, business_id, number, status, ${['subtotal', 'discount_total', 'tax_total', 'total', 'loyalty_discount'].map(M)}, exists(select 1 from customer_invoice_orders o where o.customer_invoice_id = i.id) as ordered from customer_invoices i where id in (${inList([...touched])}) order by id`)) {
    const at = `فاتورة ${i.number ?? i.id}`, total = B(i.total), tax = B(i.tax_total), net = B(i.subtotal) - B(i.discount_total)
    // ما أفسده البذرُ عمدًا قبل السيناريو (ورقةٌ لا تطابق بنودَها) لا يُحاسَب عليه الفعل: يُعاد حسابُ ما كُتب أو تبدّلت أرقامُه
    const changed = (rows.customer_invoices?.updated ?? []).find((u) => Number(u.after.id) === Number(i.id)), figures = born('customer_invoices').includes(Number(i.id)) || (changed && ['subtotal', 'discount_total', 'tax_total', 'total'].some((k) => String(changed.before[k]) !== String(changed.after[k])))
    if (figures) no(net + tax === total, `${at}: ${i.subtotal} - ${i.discount_total} + ${i.tax_total} ≠ ${i.total}`)
    const lines = !figures ? [] : await q(`select ${['quantity', 'unit_price', 'discount', 'tax_rate', 'tax_amount', 'line_total', 'loyalty_discount'].map(M)} from customer_invoice_items where customer_invoice_id = $1`, [i.id])
    if (figures) no(sum(lines.map((l) => B(l.line_total))) === total, `${at}: مجموعُ البنود ${sum(lines.map((l) => B(l.line_total)))} ≠ ${i.total}`)
    if (figures) no(sum(lines.map((l) => B(l.tax_amount))) === tax, `${at}: ضريبةُ البنود ${sum(lines.map((l) => B(l.tax_amount)))} ≠ ${i.tax_total}`)
    if (!i.ordered && ids('customer_invoices').includes(Number(i.id)) && lines.length) {
      const by = (inclusive) => lines.every((l) => { const gross = half(B(l.quantity) * B(l.unit_price), 1000n), left = gross - B(l.discount), rate = B(l.tax_rate), t = inclusive ? half(left * rate, 100000n + rate) : half(left * rate, 100000n); return B(l.discount) <= gross && B(l.tax_amount) === t && B(l.line_total) === (inclusive ? left : left + t) })
      no(by(false) || by(true), `${at}: بندٌ لا يطابق كمّيّتَه × سعرَه − خصمَه وضريبتَه (لا مضافةً ولا شاملة)`)
      no(sum(lines.map((l) => B(l.loyalty_discount))) === B(i.loyalty_discount), `${at}: خصمُ النقاط على البنود ≠ ${i.loyalty_discount}`)
    }
    const [m] = await q(`select (select coalesce(sum(round(a.amount*1000)),0)::bigint::text from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id where a.customer_invoice_id = $1 and p.cancelled_at is null and coalesce(p.cheque_status,'') <> 'مرتجع') paid, (select coalesce(sum(round(amount*1000)),0)::bigint::text from customer_credit_notes where customer_invoice_id = $1) credit, (select coalesce(sum(round(amount*1000)),0)::bigint::text from customer_debit_notes where customer_invoice_id = $1) debit, (select coalesce(sum(round(tax_amount*1000)),0)::bigint::text from customer_credit_notes where customer_invoice_id = $1) credit_tax, (select coalesce(sum(round(tax_amount*1000)),0)::bigint::text from customer_debit_notes where customer_invoice_id = $1) debit_tax`, [i.id])
    if (i.status === 'صادرة') {
      no(B(m.credit) <= total + B(m.debit), `${at}: الإشعاراتُ الدائنة ${m.credit} تجاوزت ${i.total} + ${m.debit}`)
      no(B(m.credit_tax) <= tax + B(m.debit_tax), `${at}: ضريبةُ الإشعارات ${m.credit_tax} تجاوزت ضريبتَها ${i.tax_total} + ${m.debit_tax}`)
      // إشعارٌ بعد السداد يترك للعميل رصيدًا؛ أمّا تحصيلٌ جديدٌ فلا يتجاوز الباقي
      if ((rows.customer_payment_allocations?.inserted ?? []).some((a) => Number(a.customer_invoice_id) === Number(i.id)) && !(rows.customer_credit_notes?.inserted ?? []).some((n) => Number(n.customer_invoice_id) === Number(i.id))) no(B(m.paid) <= total + B(m.debit) - B(m.credit), `${at}: خُصّص لها ${m.paid} وباقيها ${total + B(m.debit) - B(m.credit)}`)
    }
    if (ids('customer_invoices').includes(Number(i.id)) && !i.ordered) {
      const got = await book('CustomerInvoice', i.id), want = i.status === 'صادرة' ? { receivable: total, sales: -net, tax_payable: -tax } : {}
      no(same(got, want), `${at} (${i.status}): قيودُها ${show(got) || 'لا شيء'} والمتوقَّع ${show(want) || 'صفر'}`)
    }
  }
  // ── الإشعارات ──
  for (const [t, type, sign] of [['customer_credit_notes', 'CustomerCreditNote', 1n], ['customer_debit_notes', 'CustomerDebitNote', -1n]]) for (const n of await q(`select n.id, n.number, n.source_, n.ordered, ${M('n.amount')}, ${M('n.tax_amount')} from (select n.*, ${t === 'customer_credit_notes' ? 'source' : "'يدوي'"} source_, exists(select 1 from customer_invoice_orders o where o.customer_invoice_id = n.customer_invoice_id) ordered from ${t} n where id in (${inList(born(t))})) n`)) {
    const got = await book(type, n.id), a = B(n.amount), tax = B(n.tax_amount), want = { receivable: -sign * a, [sign > 0n ? 'sales_returns' : 'sales']: sign * (a - tax), tax_payable: sign * tax }
    no(a > 0n && tax >= 0n && tax < a, `${n.number}: مبلغ ${a} ضريبة ${tax}`)
    if (n.source_ === 'يدوي') no(same(got, want), `${n.number}: قيدُه ${show(got)} والمتوقَّع ${show(want)}`)
  }
  // ── التحصيل: قيدٌ واحدٌ بمبلغه، ومخصَّصُه لا يتجاوزه، ودخلٌ واحد، والملغى يعود صفرًا ──
  const DR = { 'نقدي': 'cash', 'شيك': 'cheques_receivable', Paymob: 'paymob_clearing' }
  for (const p of await q(`select p.id, p.number, p.method, p.cancelled_at, p.cheque_status, ${M('p.amount')}, (select coalesce(sum(round(a.amount*1000)),0)::bigint::text from customer_payment_allocations a where a.customer_payment_id = p.id) given, (select coalesce(sum(round(a.amount*1000)),0)::bigint::text from customer_payment_allocations a where a.customer_payment_id = p.id and not exists (select 1 from customer_invoice_orders o where o.customer_invoice_id = a.customer_invoice_id)) own, (select count(*)::int from journal_entries e where e.sourceable_type = 'App\\Models\\CustomerPayment' and e.sourceable_id = p.id and e.reverses_id is null) entries, (select coalesce(sum(round(x.amount*1000)),0)::bigint::text || '/' || count(*) from transactions x where x.customer_payment_id = p.id and x.deleted_at is null and x.type = 'دخل') income from customer_payments p where p.id in (${inList(ids('customer_payments'))})`)) {
    const a = B(p.amount), got = await book('CustomerPayment', p.id)
    no(a > 0n && B(p.given) <= a, `تحصيل ${p.number}: مبلغُه ${a} والمخصَّص ${p.given}`)
    no(p.entries === 1, `تحصيل ${p.number}: ${p.entries} قيدًا`)
    if (p.cancelled_at) no(same(got, {}), `تحصيل ${p.number} الملغى: بقي في الدفتر ${show(got)}`)
    else if (p.cheque_status === null || p.cheque_status === 'تحت التحصيل') { const want = { receivable: -a, [DR[p.method] ?? 'bank']: a }; no(same(got, want), `تحصيل ${p.number} (${p.method}): ${show(got)} والمتوقَّع ${show(want)}`); no(p.income === (p.cheque_status || p.own === '0' ? '0/0' : `${p.own}/1`), `تحصيل ${p.number} (${p.method}): الدخلُ ${p.income} والمتوقَّع ما خُصّص لفواتيرَ بلا طلب ${p.own}`) }
  }
  // ── Paymob: عمليّةٌ واحدةٌ تحصيلٌ واحد ──
  for (const l of await q(`select l.id, l.status, l.is_live, l.provider_transaction_id t, l.customer_payment_id p, ${M('l.amount')}, (select count(*)::int from customer_payments c where c.external_reference = left(l.provider_transaction_id, 80) and c.method = 'Paymob' and c.business_id = l.business_id) n, (select round(c.amount*1000)::bigint::text from customer_payments c where c.id = l.customer_payment_id) paid from customer_payment_links l where l.id in (${inList(ids('customer_payment_links'))}) and l.provider_transaction_id is not null`))
    if (l.is_live) no(l.status === 'paid' && l.n === 1 && l.p !== null && l.paid === l.amount, `رابط ${l.id}: ${l.status}، ${l.n} تحصيلًا للعمليّة، مبلغُه ${l.amount} والمسجَّل ${l.paid}`)
    else no(l.n === 0 && l.p === null, `رابطُ تجربةٍ ${l.id} سُجّل له تحصيل`)
  const twice = await q(`select external_reference r, count(*) n from customer_payments where method = 'Paymob' and id in (${inList(born('customer_payments'))}) group by 1, business_id having count(*) > 1`)
  no(!twice.length, `عمليّةُ Paymob سُجّلت أكثرَ من مرّة: ${twice.map((x) => x.r)}`)
  // ── حصصُ البوتيك ──
  for (const l of await q(`select id, name, voided_at, ${['base', 'rate', 'commission', 'net', 'gross', 'quantity', 'returned_quantity', 'returned_net', 'returned_commission', 'returned_gross'].map(M)} from boutique_invoice_lines where id in (${inList(ids('boutique_invoice_lines'))})`)) {
    no(B(l.commission) === half(B(l.base) * B(l.rate), 100000n), `حصّة ${l.id}: العمولةُ ${l.commission} ≠ ${l.base} × ${l.rate}`)
    no(B(l.commission) + B(l.net) === B(l.gross), `حصّة ${l.id}: ${l.commission} + ${l.net} ≠ ${l.gross}`)
    no(B(l.returned_quantity) <= B(l.quantity) && B(l.returned_net) <= B(l.net) && B(l.returned_commission) <= B(l.commission) && B(l.returned_commission) + B(l.returned_net) === B(l.returned_gross), `حصّة ${l.id}: المرتجع ${l.returned_quantity}/${l.quantity}، ${l.returned_commission} + ${l.returned_net} ≠ ${l.returned_gross}`)
  }
  return bad
}
/** نواتجُ ‎CustomerInvoices::compute‎ من PHP ‏(c6/vectors.mjs: ‏12,000 فاتورةٍ عشوائيّة) بالحكم نفسِه */
export function vectors(inputs, outputs) {
  const b = (v) => BigInt(Math.round(Number(v) * 1000)), out = { invoices: 0, lines: 0, bad: [] }
  inputs.forEach((text, k) => {
    const { fn, args: [, , inclusive] } = JSON.parse(text)
    if (fn !== 'compute') return
    const o = JSON.parse(outputs[k]), t = { gross: 0n, discount: 0n, tax: 0n, total: 0n }, faults = []
    out.invoices++
    for (const i of o.items) {
      out.lines++
      const gross = half(b(i.quantity) * b(i.unit_price), 1000n), net = gross - b(i.discount), rate = BigInt(Math.round(i.tax_rate * 1000)), tax = rate < 0n ? b(i.tax_amount) : inclusive ? half(net * rate, 100000n + rate) : half(net * rate, 100000n)
      if (b(i.discount) > gross || tax !== b(i.tax_amount) || b(i.line_total) !== (inclusive ? net : net + b(i.tax_amount))) faults.push(i.description)
      t.gross += gross; t.discount += b(i.discount); t.tax += b(i.tax_amount); t.total += b(i.line_total)
    }
    if (b(o.subtotal) !== (inclusive ? t.gross - t.tax : t.gross) || b(o.discount) !== t.discount || b(o.tax) !== t.tax || b(o.total) !== t.total || b(o.subtotal) - b(o.discount) + b(o.tax) !== b(o.total)) faults.push('المجاميع')
    if (faults.length) out.bad.push(`${k}: ${faults}`)
  })
  return out
}
if (process.argv.includes('--vectors')) {
  const read = (f) => readFileSync(resolve(OUT, f), 'utf8').trim().split('\n'), r = vectors(read('vectors.in.jsonl'), read('vectors.out.jsonl'))
  console.log(`${r.bad.length ? 'FAIL' : 'PASS'}  [c6] حسابُ الفاتورة بالأعداد الصحيحة — ${r.invoices} فاتورة، ${r.lines} بندًا، ${r.bad.length} مخالف ${r.bad.slice(0, 5)}`)
  process.exit(r.bad.length ? 1 : 0)
}
if (process.argv[1]?.endsWith('amounts.mjs')) {
  const [{ run }, { default: scenarios, actorsOf }, { id, world }] = await Promise.all([import('./runner.mjs'), import('./scenarios.mjs'), import('./world.mjs')])
  const want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', chosen = (d) => want.split(',').some((w) => d.name.startsWith(w)), self = process.argv.includes('--self')
  let n = 0, wrong = 0, wrote = 0
  // يُفسَد صفٌّ واحدٌ بعد السيناريو فيجب أن يُرى
  const HARM = [['customer_invoices', 'update customer_invoices set total = total + 0.001 where id = $1'], ['customer_invoice_items', 'update customer_invoice_items set tax_amount = tax_amount + 0.001 where id = $1'], ['customer_payments', 'update customer_payments set amount = amount + 0.001 where id = $1'], ['customer_credit_notes', 'update customer_credit_notes set tax_amount = tax_amount + 0.001 where id = $1'], ['journal_lines', 'update journal_lines set debit = debit + 0.001 where id = $1 and debit > 0'], ['boutique_invoice_lines', 'update boutique_invoice_lines set net = net + 0.001 where id = $1'], ['customer_payment_allocations', 'update customer_payment_allocations set amount = amount + 9999 where id = $1']], seen = {}
  await world(actorsOf(chosen), async () => {
    for (const def of scenarios(id).filter(chosen)) {
      const found = {}
      await run(def, { audit: async (who, rows) => {
        if (Object.keys(rows).length) wrote++
        found[who] = await audit(rows)
        if (self && who === 'Node' && !found[who].length) for (const [t, sql] of HARM) { const r = rows[t]?.inserted?.[0]; if (!r || (seen[t] ?? 0) >= 3) continue; const [{ count }] = [await q(`with x as (${sql} returning 1) select count(*)::int as count from x`, [r.id])].flat(); if (count) { seen[t] = (seen[t] ?? 0) + 1; if (!(await audit(rows)).length) { console.log(`FAIL  المدقّقُ لا يرى إفسادَ ${t} (${def.name})`); wrong++ } await q(sql.replace('+ 0.001', '- 0.001').replace('+ 9999', '- 9999'), [r.id]) } }
      } })
      n++
      const all = [...new Set(Object.values(found).flat())]
      if (all.length) { wrong++; console.log(`FAIL  ${def.name}`); for (const t of all.slice(0, 6)) console.log(`   ✗ ${Object.entries(found).filter(([, f]) => f.includes(t)).map(([w]) => w).join(' و')}: ${t}`) } else if (!process.argv.includes('--quiet')) console.log(`PASS  ${def.name}`)
    }
  })
  console.log(`${wrong ? 'FAIL' : 'PASS'}  [c6] صحّةُ المبالغ — ${n} سيناريو على النظامين، ${wrote} تشغيلًا كتب، ${wrong} مخالف${self ? `؛ وإفسادٌ مُختبَر: ${JSON.stringify(seen)}` : ''}`)
  process.exit(wrong ? 1 : 0)
}

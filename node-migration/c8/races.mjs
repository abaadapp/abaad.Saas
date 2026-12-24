// C8 — التزامنُ على المال: كلُّ زوجٍ يُرسل معًا مرّاتٍ، ونتيجتُه (كلُّ جدولٍ وحالاتُ الردود) يجب أن تساوي نتيجةَ أحد الترتيبين المتتابعين على النظام نفسِه؛
// ومعها ما لا يُكسر أبدًا: لا قبضَ فوق الفاتورة، ولا قيدان لمصدرٍ حيّ، ولا دخلَ ثانٍ، والدفترُ متوازن.   node c8/races.mjs [بادئة] [--rounds=6] [--shard=1/3]
import { loose, side } from './runner.mjs'
import { collectOf, UNBILLED } from './scenarios_money.mjs'
import { id, L, N, q, world } from './world.mjs'
const flag = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', rounds = Number(flag('rounds', 6)), [part, parts] = flag('shard', '1/1').split('/').map(Number)
const LAWS = {
  'قبضٌ فوق الفاتورة': "select i.id from customer_invoices i join customer_payment_allocations a on a.customer_invoice_id = i.id join customer_payments p on p.id = a.customer_payment_id and p.cancelled_at is null where i.id > 0 group by i.id, i.total having sum(a.amount) > i.total + 0.0005",
  'مفتاحٌ بتحصيلين': 'select request_key from customer_payments where request_key is not null group by business_id, request_key having count(*) > 1',
  'قيدان حيّان لتحصيل': "select sourceable_id from journal_entries where sourceable_type = 'App\\Models\\CustomerPayment' and reversed_at is null and reverses_id is null group by sourceable_id, source having count(*) > 1",
  'دخلان لطلب': "select order_id from transactions where order_id is not null and type = 'دخل' and kind is null and deleted_at is null group by order_id having count(*) > 1",
  'فاتورتان حيّتان لطلب': "select l.order_id from customer_invoice_orders l join customer_invoices i on i.id = l.customer_invoice_id where i.status <> 'ملغاة' group by l.order_id having count(*) > 1",
  'قيدٌ غيرُ متوازن': 'select journal_entry_id from journal_lines group by 1 having abs(sum(debit) - sum(credit)) > 0.0005',
  'رقمان لتحصيل': 'select number from customer_payments group by business_id, number having count(*) > 1',
}
const pairs = () => {
  const C = collectOf(id), n = (k) => id[`n_p-${k}`] ?? id[`n_${k}`], k2 = { request_key: 'key-2' }, cancel = (k) => ({ path: `/admin/orders/${n(k)}`, method: 'DELETE', from: '/admin/orders' }), to = (k, status) => ({ path: `/admin/orders/${n(k)}/status`, method: 'POST', body: { status }, from: '/admin/orders' }), board = (k, status) => ({ path: `/admin/preparation/${n(k)}/move`, method: 'POST', body: { status }, from: '/admin/preparation' })
  return [
    ['الضغطةُ نفسُها', [C('credit'), C('credit')]], ['قابضان بمفتاحين', [C('credit'), C('credit', k2)]], ['قابضان لجزأين مطابقين', [C('credit', { amount: 1 }), C('credit', { amount: 1, ...k2 })]], ['قابضان لجزأين مختلفين', [C('credit', { amount: 2 }), C('credit', { amount: 1.5, ...k2 })]],
    ['الضغطةُ نفسُها بلا فاتورة', [C('credit'), C('credit')], UNBILLED], ['قابضان بلا فاتورة', [C('credit'), C('credit', k2)], UNBILLED],
    ['قبضٌ وحذف', [C('credit'), cancel('credit')]], ['قبضٌ وإلغاء', [C('credit', { amount: 1 }), to('credit', 'ملغي')]], ['قبضٌ وإلغاءٌ من اللوحة', [C('credit'), board('credit', 'ملغي')]], ['قبضٌ وحذفٌ بلا فاتورة', [C('credit'), cancel('credit')], UNBILLED],
    ['قبضٌ وتسليم', [C('credit'), to('credit', 'تم التسليم')]], ['قبضُ طلبين لعميلٍ واحد', [C('credit'), C('creditwalk', k2)]], ['إلغاءان من بابين', [to('credit', 'ملغي'), cancel('credit')]], ['قبضٌ وتحصيلُ فاتورته', [C('credit'), { path: '/admin/customer-payments', method: 'POST', body: { request_key: 'key-9', customer_id: id.credit_customer, customer_invoice_id: id.credit_invoice, amount: 3.15, method: 'نقدي' }, from: '/admin/orders' }]],
  ].filter(([name], i) => name.startsWith(want) && i % parts === part - 1)
}
let failed = 0, seen = 0
await world(['admin_a'], async () => {
  const [cover] = await q("select l.customer_invoice_id as invoice, o.customer_id as customer from customer_invoice_orders l join orders o on o.id = l.order_id where o.client_uuid = 'c8-p-credit'"); id.credit_invoice = Number(cover.invoice); id.credit_customer = Number(cover.customer)
  const lawful = async () => { const bad = []; for (const [name, sql] of Object.entries(LAWS)) { const rows = await q(sql); if (rows.length > (known[name] ?? 0)) bad.push(`${name}: ${JSON.stringify(rows.slice(-2))}`) } return bad }
  const known = {}; for (const [name, sql] of Object.entries(LAWS)) known[name] = (await q(sql)).length
  for (const [name, [a, b], before] of pairs()) {
    for (const [system, url] of [['Laravel', L], ['Node', N]]) {
      const shape = (r) => JSON.stringify([r.replies.flat().map((x) => x.status).sort(), loose(r.rows)]), def = (steps) => ({ name, as: 'admin_a', steps, before }), bad = []
      const orders = [shape(await side(url, def([a, b]))), shape(await side(url, def([b, a])))], got = [0, 0]
      for (let i = 0; i < (system === 'Node' ? rounds : 2); i++) {
        const out = shape(await side(url, def([{ parallel: i % 2 ? [b, a] : [a, b] }]))), at = orders.indexOf(out); seen++
        if (at < 0) bad.push(`نتيجةٌ ليست أيًّا من الترتيبين: ${out.slice(0, 700)}`); else got[at]++
        bad.push(...(await lawful()))
      }
      if (bad.length) failed++
      console.log(`${bad.length ? 'FAIL' : 'PASS'}  race/${name} — ${system}: ${got[0]} بالأوّل، ${got[1]} بالثاني`); for (const x of [...new Set(bad)].slice(0, 3)) console.log(`   ✗ ${x}`)
    }
  }
})
console.log(`${failed ? 'FAIL' : 'PASS'}  [c8] التزامن — ${seen} جولةً متزامنة، ${failed} مختلف`); process.exit(failed ? 1 : 0)

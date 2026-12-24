// C6 — عملياتُ الفاتورة وسياسةُ `boutique_line_rounding` **مشغّلة** (وهي وحدها المتاحةُ لمتجرٍ اليوم): إصدارٌ وإشعارٌ جزئيٌّ وتحصيلٌ وإلغاؤه ثمّ ورقةُ البوتيك، في متجرٍ عاديّ وفي المتجر 5.
// المبالغُ حيث يفترق تقريبُ البند عن تقريب المجموع: ‏12.35٪ من 1.115 ومن 3.345. لا مختبرَ هنا: السياسةُ تُشغَّل بصفّها كما في الإنتاج
export default function rounding(add, { post, get }) {
  const I = '/admin/customer-invoices', B = '/admin/products/boutiques', last = (s) => ({ ...s, last: true }), newId = async (q) => Number((await q('select max(id) as id from customer_invoices'))[0].id)
  const SHOPS = [['متجرٌ عاديّ', 1, 'admin_a', 9500], ['المتجر 5', 5, 'admin_e', 9600]]
  let key = 0
  for (const [name, bid, as, n] of SHOPS) for (const on of [true, false]) {
    const say = (k, v) => [`delete from settings where business_id = ${bid} and key = '${k}'`, `insert into settings (business_id, key, value) values (${bid}, '${k}', '${v}')`], stamp = "'2026-12-01 09:00:00'"
    const before = [
      `update businesses set boutiques_enabled = true where id = ${bid}`, ...say('vat_enabled', '0'), ...say('pay_credit', '1'), ...(on ? say('accounting_policy.boutique_line_rounding', '2026-01-01T00:00:00+04:00') : []),
      `insert into customers (id, business_id, name, phone, allow_credit_sales, created_at, updated_at) values (${n}, ${bid}, 'شركة الورد', '92${n}11', true, ${stamp}, ${stamp})`,
      `insert into boutiques (id, business_id, name, commission_rate, active, created_at, updated_at) values (${n}, ${bid}, 'بوتيك لمى', 12.35, true, ${stamp}, ${stamp}), (${n + 1}, ${bid}, 'بوتيك ريم', 17.45, true, ${stamp}, ${stamp})`,
      `insert into products (id, business_id, name, price, cost, quantity, alert_qty, active, boutique_id, created_at, updated_at) values (${n}, ${bid}, 'قطعة أ', 1.115, 0, 90, 0, true, ${n}, ${stamp}, ${stamp}), (${n + 1}, ${bid}, 'قطعة ب', 3.345, 0, 90, 0, true, ${n}, ${stamp}, ${stamp}), (${n + 2}, ${bid}, 'قطعة ج', 3.345, 0, 90, 0, true, ${n + 1}, ${stamp}, ${stamp}), (${n + 3}, ${bid}, 'ورد المتجر', 2.505, 1, 90, 0, true, null, ${stamp}, ${stamp})`,
    ]
    const line = (p, price, quantity) => ({ product_id: n + p, description: `بند ${p}`, quantity, unit_price: price })
    const save = post(I, { customer_id: n, issued_at: '2026-12-24', payment_method: 'آجل', issue: true, items: [line(0, 1.115, 1), line(0, 1.115, 1), line(1, 3.345, 1), line(2, 3.345, 3), line(3, 2.505, 2)] })
    const newest = last(get(`${I}/{invoice}`)), cancelPay = last(post('/admin/customer-payments/{payment}/cancel', { reason: 'سُجّل خطأً' }))
    const pay = (amount) => ({ method: 'POST', path: '/admin/customer-payments', make: ((k) => async (_, q) => ({ body: { customer_id: n, customer_invoice_id: await newId(q), amount: amount ?? Number((await q('select total - coalesce((select sum(a.amount) from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id where a.customer_invoice_id = i.id and p.cancelled_at is null), 0) - coalesce((select sum(amount) from customer_credit_notes c where c.customer_invoice_id = i.id), 0) as x from customer_invoices i order by id desc limit 1'))[0].x), method: 'نقدي', occurred_at: '2026-12-24', request_key: k } }))(`00000000-0000-4000-8000-0000000${n}${key++ % 10}`) })
    const note = (body) => ({ method: 'POST', path: '', make: ((token) => async (_, q) => { const at = await newId(q); return { path: `${I}/${at}/credit-note`, body: { reason: 'عاد بعضُها', token, ...(typeof body === 'function' ? await body(q, at) : body) } } })(`c6-round-${key++}`) })
    const sheets = [get(`${B}/${n}?period=2026-12`), get(`${B}/sales?period=2026-12`), post(`${B}/${n}/settle`, { period: '2026-12' }), post(`${B}/${n + 1}/settle`, { period: '2026-12' }), get(`${B}/${n}?period=2026-12`)]
    // ما بقي على فاتورةٍ من أيّامِ سياسةٍ أُطفئت: لقطةُ حصصها، بندًا بندًا
    const traces = [{ sql: `insert into boutique_invoice_lines (business_id, boutique_id, boutique_name, customer_invoice_id, customer_invoice_item_id, product_id, name, quantity, unit_price, gross, rule, base, rate, commission, net, issued_at, created_at, updated_at) select ${bid}, b.id, b.name, i.customer_invoice_id, i.id, i.product_id, i.description, i.quantity, i.unit_price, i.line_total, 'piece', i.line_total, b.commission_rate, round(i.line_total * b.commission_rate / 100, 3), i.line_total - round(i.line_total * b.commission_rate / 100, 3), ${stamp}, ${stamp}, ${stamp} from customer_invoice_items i join products p on p.id = i.product_id join boutiques b on b.id = p.boutique_id where i.customer_invoice_id = (select max(id) from customer_invoices) order by i.id` }]
    const pieces = async (q, at) => ({ basis: 'return', amount: 4.46, tax_amount: 0, pieces: Object.fromEntries((await q(`select id, product_id from customer_invoice_items where customer_invoice_id = ${at} and product_id < ${n + 3} order by id`)).map((r, i) => [r.id, i === 0 || Number(r.product_id) === n + 2 ? { quantity: 1, sellable: 1 } : { quantity: 0 }])) })
    const title = `round/${name} والسياسةُ ${on ? 'مشغّلة' : 'مطفأة'}`, must = 'customer_invoices customer_credit_notes customer_payments journal_entries'
    add(`${title}: إصدارٌ وإشعارٌ جزئيّ وتحصيلٌ وورقة`, as, [save, newest, note({ basis: 'discount', amount: 1.115, tax_amount: 0 }), pay(5.005), pay(null), newest, ...sheets], { before, must })
    add(`${title}: وعليها لقطةُ حصصٍ سابقة`, as, [save, ...traces, newest, note(pieces), pay(5.005), pay(null), cancelPay, pay(null), newest, ...sheets], { before, must: must + ' boutique_invoice_lines boutique_settlements' })
    if (on) add(`${title}: وموظّفُ الصندوق المختارُ حُذف`, as, [save, ...traces, note(pieces), pay(null)], { before, session: { pos_cashier_id: 999999 }, must: 'customer_credit_notes customer_payments' })
    add(`${title}: يُلغى تحصيلُها فيعود المستحقُّ بانتظاره`, as, [save, ...traces, pay(null), cancelPay, newest], { before, must: 'customer_payments boutique_invoice_lines' })
    add(`${title}: تُلغى`, as, [save, ...traces, last(post(`${I}/{invoice}/cancel`, { reason: 'خطأ' })), newest, sheets[0]], { before, must: 'customer_invoices journal_entries' })
  }
}

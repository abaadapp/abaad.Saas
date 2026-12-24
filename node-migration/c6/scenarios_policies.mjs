// C6 — ما خلف السياسات غير المتاحة: تعديلُ الفاتورة واستبدالُها ومستنداتُها الضريبيّة، والإرجاعُ بالبنود والولاء، والبوتيك. تُشغَّل في مختبر السياسات وحده (c6/policies_lab.py)
//   node c6/policies.mjs [بادئات]
export default function policies(id, add, { post, put, get }) {
  const I = '/admin/customer-invoices', { invoice, customer, product } = id, since = '2026-01-01T00:00:00+04:00'
  const set = (key, value, bid = 1) => [`delete from settings where business_id = ${bid} and key = '${key}'`, `insert into settings (business_id, key, value) values (${bid}, '${key}', '${value}')`]
  const on = (...keys) => keys.map((k) => `insert into settings (business_id, key, value) select b, 'accounting_policy.${k}', '${since}' from unnest(array[1, 2]) b`)
  // روابطُ البذر تحجز المبلغ («على الفاتورة رابطُ دفع»)، فتُطوى حيث ليست المسؤولَ عنها
  const free = "update customer_payment_links set status = 'cancelled', meta = '{}'"
  const CORRECT = [...on('invoice_corrections'), free]
  let token = 0
  /** النموذجُ كما تعرضه شاشةُ التعديل، بعد `change(items, form)`؛ يعيد {method, path, make} */
  const form = (k, change = (x) => x, more = {}, { path = '', method = 'PUT', at = invoice[k] ?? k, step = {} } = {}) => {
    const edit_token = 'c6-edit-' + ++token
    return {
      method, path: `${I}/${at}${path}`, ...step,
      make: async (read) => {
        const page = (await read(`${I}/${at}/edit`)).page
        if (!page?.props?.invoice) throw new Error(`لا شاشةَ تعديلٍ للفاتورة ${at}`)
        const { invoice: v, lines } = page.props, items = (lines ?? v.lines ?? v.items).map(({ key, item_id, product_id, addon_id, description, quantity, unit_price, discount, tax_rate }) => ({ key, item_id, product_id, addon_id, description, quantity, unit_price, discount, tax_rate }))
        const f = { expected_revision: v.revision, edit_token, customer_id: v.customer_id, issued_at: v.issued_at, due_at: v.due_at, payment_terms_days: v.payment_terms_days, branch_id: v.branch_id, po_number: v.po_number, contract_number: v.contract_number, external_reference: v.external_reference, department: v.department, cost_center: v.cost_center, attention_to: v.attention_to, notes: v.notes, internal_notes: v.internal_notes, reason: 'تصحيح الكمية حسب أمر الشراء', basis: 'error' }
        return { body: { ...f, items: change(items, f) ?? items, ...more } }
      },
    }
  }
  const line = (more, n = 0) => (items) => items.map((l, i) => (i === n ? { ...l, ...more } : l))
  const sees = (k) => get(`${I}/${invoice[k]}`), edits = (k) => get(`${I}/${invoice[k]}/edit`)
  const A = (name, steps, more = {}) => add('edit/' + name, more.as ?? 'admin_a', steps, { ...more, before: [...CORRECT, ...[more.before ?? []].flat()] })
  const preview = (k, change, more) => ({ ...form(k, change, more, { path: '/edit/preview', method: 'POST' }), headers: { Accept: 'application/json' } })

  // ── الشاشةُ والمعاينة ──
  A('الشاشاتُ مفتوحة', ['draft', 'today', 'part', 'paid', 'late', 'fresh', 'dead', 'other'].map(edits))
  A('الشاشاتُ بالإنجليزيّة', ['draft', 'today', 'late'].map(edits), { before: "update users set locale = 'en'" })
  A('معاينةُ زيادةٍ ونقصٍ وبلا تغيير', [preview('today', line({ quantity: 3 })), preview('today', line({ unit_price: 1 })), preview('today'), preview('late', line({ quantity: 1 })), preview('draft', line({ quantity: 9 }))])
  // ── المسودّة ──
  A('مسودّةٌ تُكتب من جديد', [form('draft', (items) => [...items, { description: 'توصيل', quantity: 1, unit_price: 5.125 }], { notes: 'جديدة' }), sees('draft'), edits('draft')])
  A('مسودّةٌ يتبدّل عميلُها وتاريخُها وفرعُها', [form('draft', undefined, { customer_id: customer.plain, issued_at: '2026-12-01', due_at: '2026-12-31', branch_id: id.b2 }), sees('draft')])
  A('مسودّةٌ يُحذف بندُها وتُصدر', [form('draft', (items) => items.slice(0, 1)), post(`${I}/${invoice.draft}/issue`, {}), sees('draft')])
  A('مسودّةٌ بلا تغيير', [form('draft'), form('draft', undefined, { reason: null, basis: null })])
  // ── الصادرة: ما نقص إشعارٌ دائن وما زاد مدين ──
  for (const [k, what] of [['today', 'غير مدفوعة'], ['part', 'مدفوعٌ بعضُها'], ['paid', 'مدفوعةٌ كلُّها'], ['late', 'متأخّرةٌ وسُلّمت'], ['fresh', 'لعميلٍ آخر']]) {
    A(`${what}: زيادةٌ إشعارُ مدين`, [form(k, (items) => items.map((l, i) => (i ? l : { ...l, unit_price: l.unit_price + 10.125 }))), sees(k)])
    A(`${what}: نقصٌ إشعارُ دائن`, [form(k, (items) => items.map((l, i) => (i ? l : { ...l, unit_price: Math.max(0.5, l.unit_price - 1.005) }))), sees(k)])
  }
  A('بندٌ ينقص وبندٌ يُضاف: المستندان معًا', [form('late', (items) => [...items.map((l, i) => (i ? l : { ...l, quantity: Math.max(1, l.quantity - 2) })), { description: 'تغليف', quantity: 2, unit_price: 3.335, tax_rate: 5 }]), sees('late')])
  A('يُحذف بندٌ من صادرة', [form('fresh', (items) => items.slice(1)), sees('fresh')])
  A('سلسلةُ تصحيحات', [form('today', line({ quantity: 2 })), form('today', line({ quantity: 1, unit_price: 50 })), form('today', line({ unit_price: 200 })), edits('today'), sees('today')])
  A('ملاحظاتٌ وحدها بلا مستند', [form('today', undefined, { notes: 'ملاحظة', internal_notes: 'داخليّة' }), sees('today')])
  A('ما طُبع لا يتبدّل', [form('today', line({ description: 'وصفٌ آخر' })), form('today', line({ tax_rate: 0 })), form('today', undefined, { issued_at: '2026-12-01' }), form('today', undefined, { customer_id: customer.plain }), form('today', undefined, { po_number: 'PO-9' })])
  A('بلا سببٍ أو أساس', [form('today', line({ quantity: 2 }), { reason: null }), form('today', line({ quantity: 2 }), { basis: null }), form('today', line({ quantity: 2 }), { basis: 'return' }), form('today', line({ quantity: 2 }), { basis: 'x' })])
  A('النموذجُ نفسُه مرّتين', (() => { const f = form('today', line({ quantity: 2 })); return [f, f, sees('today')] })())
  A('نسخةٌ قديمة', [form('today', line({ quantity: 2 })), form('today', line({ quantity: 3 }), { expected_revision: 0 })])
  A('فوق المدفوع والباقي', [form('paid', (items) => items.map((l) => ({ ...l, unit_price: 0.5 }))), post('/admin/customer-payments', { customer_id: customer.hotel, customer_invoice_id: invoice.paid, amount: 5, method: 'نقدي', occurred_at: id.today, request_key: '00000000-0000-4000-8000-0000000000e1' }), sees('paid')])
  A('زيادةٌ ثمّ يُحصَّل الباقي مرّة', [form('paid', line({ quantity: 2 })), post('/admin/customer-payments', { customer_id: customer.hotel, customer_invoice_id: invoice.paid, amount: 99999, method: 'نقدي', occurred_at: id.today, request_key: '00000000-0000-4000-8000-0000000000e2' }), post('/admin/customer-payments', { customer_id: customer.hotel, customer_invoice_id: invoice.paid, amount: 100, method: 'نقدي', occurred_at: id.today, request_key: '00000000-0000-4000-8000-0000000000e3' })])
  // ── الضريبة ──
  A('أسعارٌ شاملة', [form('today', line({ quantity: 2 })), form('today', line({ unit_price: 33.335 })), sees('today')], { before: set('tax_mode', 'inclusive') })
  A('متجرٌ بلا ضريبة', [{ ...form('other', line({ quantity: 1 })), as: 'admin_b' }, { ...get(`${I}/${invoice.other}`), as: 'admin_b' }], { as: 'admin_b' })
  A('الضريبةُ أُطفئت بعد الإصدار', [form('today', line({ quantity: 2 })), form('today', line({ quantity: 1 })), sees('today')], { before: set('vat_enabled', '0') })
  A('نسبةٌ تبدّلت بعد الإصدار', [form('today', line({ quantity: 2 })), sees('today')], { before: set('vat_rate', '10') })
  A('قُدّم إقرارُ فترتها', [edits('late'), form('late', line({ quantity: 1 })), form('late', (items) => items.map((l, i) => (i ? l : { ...l, quantity: l.quantity + 5 })))], { before: set('vat_filed_through', '2026-12-20') })
  A('الدفاترُ مقفلةٌ حتى اليوم', [edits('today'), form('today', line({ quantity: 2 }))], { before: set('books_closed_through', '2099-01-31') })
  A('شهرُها مقفل', [edits('late'), form('late', line({ quantity: 1 })), sees('late')], { before: set('books_closed_through', '2026-11-30') })
  A('رابطُ دفعٍ مفتوح', [edits('today'), form('today', line({ quantity: 2 }))], { before: `update customer_payment_links set status = 'pending', expires_at = '2099-01-01' where id = ${id.link.part.id}` })
  A('إشعارٌ دائنٌ يدويٌّ من قبل', [form('part', (items) => items.map((l) => ({ ...l, unit_price: 1 }))), form('part', (items) => items.map((l) => ({ ...l, unit_price: l.unit_price - 20 }))), sees('part')])
  // ── من يفعل ──
  for (const who of ['c6_view', 'c6_issue', 'c6_asks', 'accountant_a', 'admin_b']) add(`edit/صلاحيّة ${who}`, who, [edits('draft'), edits('today'), put(`${I}/${invoice.draft}`, {}), post(`${I}/${invoice.today}/replace`, { customer_id: customer.plain, reason: 'س' })], { before: CORRECT })
  // ── الاستبدال ──
  const replace = (k, more = {}, step) => post(`${I}/${invoice[k]}/replace`, { customer_id: customer.plain, reason: 'أُصدرت لعميلٍ آخر', ...more }, step)
  A('استبدالٌ يلغي ويكتب بديلةً مسودّة', [replace('today'), sees('today'), get(`${I}/{invoice}`), post(`${I}/{invoice}/issue`, {})].map((s) => (s.path.includes('{invoice}') ? { ...s, last: true } : s)))
  A('استبدالٌ مرّتين', [replace('today'), replace('today')])
  A('ما لا يُستبدل', [replace('paid'), replace('part'), replace('draft'), replace('dead'), replace('late'), replace('other'), replace('today', { customer_id: customer.hotel }), replace('today', { customer_id: customer.other }), replace('today', { reason: '' })])
  A('استبدالٌ والدفاترُ مقفلةٌ أو قُدّم الإقرار', [replace('today'), { sql: "delete from settings where key = 'books_closed_through'" }, ...[{ sql: "insert into settings (business_id, key, value) values (1, 'vat_filed_through', '2026-12-23')" }], replace('fresh')], { before: set('books_closed_through', '2099-01-31') })
  // ── الاعتمادُ الثنائيّ ──
  const dual = set('dual_approval_corrections', '1'), decide = (what, body, who) => ({ ...post(`${I}/corrections/${id.nextFix}/${what}`, body), as: who })
  A('تعديلٌ ينتظر ثمّ يُعتمد مرّة', [form('today', line({ quantity: 2 })), sees('today'), decide('approve', { note: 'نعم' }, 'c6_approves'), decide('approve', {}, 'c6_approves'), sees('today')], { as: 'c6_asks', before: dual })
  A('تعديلٌ ينتظر ثمّ يُرفض', [form('today', line({ quantity: 2 })), decide('reject', { reason: 'لا' }, 'c6_approves')], { as: 'c6_asks', before: dual })
  A('استبدالٌ ينتظر ثمّ يُعتمد', [replace('today'), decide('approve', {}, 'c6_approves'), sees('today')], { as: 'c6_asks', before: dual })
  A('حُصّل وهو ينتظر', [form('today', line({ quantity: 2 })), { ...post('/admin/customer-payments', { customer_id: customer.hotel, customer_invoice_id: invoice.today, amount: 10, method: 'نقدي', occurred_at: id.today, request_key: '00000000-0000-4000-8000-0000000000e4' }), as: 'admin_a' }, decide('approve', {}, 'c6_approves')], { as: 'c6_asks', before: dual })
  // ── متزامنة ──
  const race = (k) => `select (select count(*)::int from customer_credit_notes where customer_invoice_id = ${invoice[k]}) as credits, (select count(*)::int from customer_debit_notes where customer_invoice_id = ${invoice[k]}) as debits, (select count(*)::int from customer_invoice_revisions where customer_invoice_id = ${invoice[k]}) as revisions, (select revision from customer_invoices where id = ${invoice[k]}) as rev, (select coalesce(sum(debit - credit), 0)::numeric(14,3)::text from journal_lines) as balance`
  A('تصحيحان معًا يصدر أحدُهما', { parallel: [form('today', line({ quantity: 2 })), { ...form('today', line({ quantity: 3 })), as: 'accountant_a' }] }, { race: true, probe: race('today') })
  A('النموذجُ نفسُه معًا', (() => { const f = form('today', line({ quantity: 2 })); return { parallel: [f, f] } })(), { race: true, probe: race('today') })
  A('استبدالان معًا', { parallel: [replace('today'), replace('today', {}, { as: 'accountant_a' })] }, { race: true, probe: `select (select count(*)::int from customer_invoices where replaces_invoice_id = ${invoice.today}) as drafts, (select count(*)::int from journal_entries where reverses_id is not null) as reversals, (select status from customer_invoices where id = ${invoice.today}) as status` })
  // ── التجهيزُ والسياسةُ موقوفة ──
  A('أوقفتها المنصّة', [edits('today'), form('today', line({ quantity: 2 })), replace('today')], { before: "insert into settings (business_id, key, value) values (null, 'customer_invoice_corrections', '0')" })
}

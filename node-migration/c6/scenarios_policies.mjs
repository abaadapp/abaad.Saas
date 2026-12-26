// C6 — ما خلف السياسات غير المتاحة: تعديلُ الفاتورة واستبدالُها ومستنداتُها الضريبيّة، والإرجاعُ بالبنود والولاء، والبوتيك. تُشغَّل في مختبر السياسات وحده (c6/policies_lab.py)
//   node c6/policies.mjs [بادئات]
export default function policies(id, add, { post, put, get, notice }) {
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
      make: async (read, q) => {
        if (k === 'new') at = Number((await q('select max(id) as id from customer_invoices'))[0].id)
        const page = (await read(`${I}/${at}/edit`)).page
        if (!page?.props?.invoice) throw new Error(`لا شاشةَ تعديلٍ للفاتورة ${at}`)
        const { invoice: v, lines } = page.props, items = (lines ?? v.lines ?? v.items).map(({ key, item_id, product_id, addon_id, description, quantity, unit_price, discount, tax_rate }) => ({ key, item_id, product_id, addon_id, description, quantity, unit_price, discount, tax_rate }))
        const f = { expected_revision: v.revision, edit_token, customer_id: v.customer_id, issued_at: v.issued_at, due_at: v.due_at, payment_terms_days: v.payment_terms_days, branch_id: v.branch_id, po_number: v.po_number, contract_number: v.contract_number, external_reference: v.external_reference, department: v.department, cost_center: v.cost_center, attention_to: v.attention_to, notes: v.notes, internal_notes: v.internal_notes, reason: 'تصحيح الكمية حسب أمر الشراء', basis: 'error' }
        return { path: `${I}/${at}${path}`, body: { ...f, items: change(items, f) ?? items, ...more } }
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
  const plus = (...more) => (items) => [...items, ...more]
  A('مسودّةٌ: ضريبةُ البند تُكتب أو تُترك', [form('draft', line({ tax_rate: 0 })), form('draft', line({ tax_rate: '' })), form('draft', plus({ description: 'معفى', quantity: 1, unit_price: 10, tax_rate: 0 }, { description: 'بضريبة المتجر', quantity: 1, unit_price: 10, tax_rate: '' }, { description: 'عطر', quantity: 1, unit_price: 45.75, product_id: product.TEN })), sees('draft')], { must: 'customer_invoices customer_invoice_items customer_invoice_revisions' })
  A('مسودّةٌ ببنودٍ لا تصحّ', [form('draft', plus({ description: '', quantity: 1, unit_price: 1 })), form('draft', plus({ item_id: 999999, description: 'س', quantity: 1, unit_price: 1 })), form('draft', (items) => [items[0], items[0]]), form('draft', plus({ product_id: product.OTHER, description: 'صنف الجار', quantity: 1, unit_price: 1 })), form('draft', () => [])])
  A('صادرةٌ: بندٌ جديدٌ بنسبتها، ولا نسبةَ غيرَها', [form('today', plus({ description: 'معفى', quantity: 1, unit_price: 10, tax_rate: 0 })), form('today', plus({ description: 'عطر', quantity: 1, unit_price: 45.75, product_id: product.TEN, tax_rate: 10 })), form('today', plus({ description: '', quantity: 1, unit_price: 1 })), form('today', plus({ description: 'بضريبة المتجر', quantity: 1, unit_price: 10, tax_rate: '' }, { description: 'وصنفٌ', quantity: 2, unit_price: 12.5, product_id: product.ROSE })), sees('today')], { must: 'customer_debit_notes' })
  A('مسودّةٌ بلا تغيير', [form('draft'), form('draft', undefined, { reason: null, basis: null })])
  // ── الصادرة: ما نقص إشعارٌ دائن وما زاد مدين ──
  for (const [k, what] of [['today', 'غير مدفوعة'], ['part', 'مدفوعٌ بعضُها'], ['paid', 'مدفوعةٌ كلُّها'], ['late', 'متأخّرةٌ وسُلّمت'], ['fresh', 'لعميلٍ آخر']]) {
    A(`${what}: زيادةٌ إشعارُ مدين`, [form(k, (items) => items.map((l, i) => (i ? l : { ...l, unit_price: l.unit_price + 10.125 }))), sees(k)], { must: 'customer_debit_notes journal_entries' })
    A(`${what}: نقصٌ إشعارُ دائن`, [form(k, (items) => items.map((l, i) => (i ? l : { ...l, unit_price: Math.max(0.5, l.unit_price - 1.005) }))), sees(k)], { must: 'customer_credit_notes journal_entries' })
  }
  A('بندٌ ينقص وبندٌ يُضاف: المستندان معًا', [form('late', (items) => [...items.map((l, i) => (i ? l : { ...l, quantity: Math.max(1, l.quantity - 2) })), { description: 'تغليف', quantity: 2, unit_price: 3.335, tax_rate: 5 }]), sees('late')])
  A('يُحذف بندٌ من صادرة', [form('fresh', (items) => items.slice(1)), sees('fresh')])
  A('سلسلةُ تصحيحات', [form('today', line({ quantity: 2 })), form('today', line({ quantity: 1, unit_price: 50 })), form('today', line({ unit_price: 200 })), edits('today'), sees('today')])
  A('ملاحظاتٌ وحدها بلا مستند', [form('today', undefined, { notes: 'ملاحظة' }), form('today', undefined, { internal_notes: 'داخليّة' }), sees('today')], { must: 'customer_invoices customer_invoice_revisions' })
  A('ما طُبع لا يتبدّل', [form('today', line({ description: 'وصفٌ آخر' })), form('today', line({ tax_rate: 0 })), form('today', undefined, { issued_at: '2026-12-01' }), form('today', undefined, { customer_id: customer.plain }), form('today', undefined, { po_number: 'PO-9' })])
  A('بلا سببٍ أو أساس', [form('today', line({ quantity: 2 }), { reason: null }), form('today', line({ quantity: 2 }), { basis: null }), form('today', line({ quantity: 2 }), { basis: 'return' }), form('today', line({ quantity: 2 }), { basis: 'x' })])
  A('النموذجُ نفسُه مرّتين', (() => { const f = form('today', line({ quantity: 2 })); return [f, f, sees('today')] })())
  A('نسخةٌ قديمة', [form('today', line({ quantity: 2 })), form('today', line({ quantity: 3 }), { expected_revision: 0 })])
  A('فوق المدفوع والباقي', [form('paid', (items) => items.map((l) => ({ ...l, unit_price: 0.5 }))), post('/admin/customer-payments', { customer_id: customer.hotel, customer_invoice_id: invoice.paid, amount: 5, method: 'نقدي', occurred_at: id.today, request_key: '00000000-0000-4000-8000-0000000000e1' }), sees('paid')])
  A('زيادةٌ ثمّ يُحصَّل الباقي مرّة', [form('paid', line({ quantity: 3 })), post('/admin/customer-payments', { customer_id: customer.hotel, customer_invoice_id: invoice.paid, amount: 99999, method: 'نقدي', occurred_at: id.today, request_key: '00000000-0000-4000-8000-0000000000e2' }), post('/admin/customer-payments', { customer_id: customer.hotel, customer_invoice_id: invoice.paid, amount: 100, method: 'نقدي', occurred_at: id.today, request_key: '00000000-0000-4000-8000-0000000000e3' })])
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
  // ── الاستبدال ── (`fresh` لعميل «plain»، صادرةٌ أمس بلا قبضٍ ولا إشعار)
  const replace = (k, more = {}, step) => post(`${I}/${invoice[k]}/replace`, { customer_id: k === 'fresh' ? customer.hotel : customer.plain, reason: 'أُصدرت لعميلٍ آخر', ...more }, step), last = (s) => ({ ...s, last: true })
  A('استبدالٌ يلغي ويكتب بديلةً تُصدر', [replace('fresh'), sees('fresh'), last(get(`${I}/{invoice}`)), last(get(`${I}/{invoice}/edit`)), last(post(`${I}/{invoice}/issue`, {})), last(get(`${I}/{invoice}`))], { must: 'customer_invoices customer_invoice_items journal_entries' })
  A('استبدالٌ مرّتين', [replace('fresh'), replace('fresh')], { must: 'customer_invoices' })
  A('ما لا يُستبدل', ['paid', 'part', 'draft', 'dead', 'late', 'other', 'today', 'asked', 'noted'].map((k) => replace(k)).concat(replace('fresh', { customer_id: customer.plain }), replace('fresh', { customer_id: customer.other }), replace('fresh', { reason: '' }), replace('fresh', { customer_id: 999999 }), replace('fresh', { reason: 'س'.repeat(256) })))
  A('استبدالٌ وعليها رابطٌ أو نقاط', [{ sql: `insert into point_transactions (business_id, customer_id, customer_invoice_id, type, points, balance_after, created_at) values (1, ${customer.plain}, ${invoice.fresh}, 'earn', 5, 5, '2026-12-02 10:00:00')` }, replace('fresh')])
  A('استبدالٌ لعميلٍ موقوف', replace('fresh'), { before: `update customers set alert_type = 'block', alert_reason = 'متأخّر' where id = ${customer.hotel}` })
  A('استبدالٌ والدفاترُ مقفلة ثمّ قُدّم الإقرار', [replace('fresh'), { sql: "delete from settings where key = 'books_closed_through'" }, { sql: "insert into settings (business_id, key, value) values (1, 'vat_filed_through', '2026-12-23')" }, replace('fresh')], { before: set('books_closed_through', '2099-01-31') })
  // ── الاعتمادُ الثنائيّ ──
  const dual = set('dual_approval_corrections', '1'), decide = (what, body, who, n = 0) => ({ ...post(`${I}/corrections/${id.nextFix + n}/${what}`, body), as: who })
  const D = (name, steps, more = {}) => A(name, steps, { as: 'c6_fixes', before: [...dual, ...(more.sql ?? [])], must: 'financial_corrections', ...more })
  const cash = (k, amount, key) => ({ ...post('/admin/customer-payments', { customer_id: k === 'fresh' ? customer.plain : customer.hotel, customer_invoice_id: invoice[k], amount, method: 'نقدي', occurred_at: id.today, request_key: '00000000-0000-4000-8000-0000000000' + key }), as: 'admin_a' })
  D('تعديلٌ ينتظر ثمّ يُعتمد مرّة', [form('fresh', line({ quantity: 12 })), sees('fresh'), edits('fresh'), get(`${I}/corrections`), decide('approve', { note: 'نعم' }, 'c6_approves'), decide('approve', {}, 'c6_approves'), sees('fresh'), { ...get(`${I}/corrections`), as: 'c6_approves' }], { must: 'financial_corrections customer_debit_notes customer_invoice_revisions journal_entries' })
  D('نقصٌ ينتظر ثمّ يُعتمد', [form('part', line({ unit_price: 200 })), decide('approve', {}, 'c6_approves'), sees('part')], { must: 'financial_corrections customer_credit_notes journal_entries' })
  D('ينتظر فلا يُطلب ثانيةً ولا يعتمده صاحبُه', [form('fresh', line({ quantity: 12 })), form('fresh', line({ quantity: 13 })), replace('fresh'), decide('approve', {}, 'c6_fixes')])
  D('تعديلٌ ينتظر ثمّ يُرفض ويُطلب من جديد', [form('fresh', line({ quantity: 2 })), decide('reject', { reason: '' }, 'c6_approves'), decide('reject', { reason: 'لا' }, 'c6_approves'), form('fresh', line({ quantity: 3 }))])
  D('تعديلٌ ينتظر ثمّ يسحبه صاحبُه', [form('fresh', line({ quantity: 2 })), decide('withdraw', {}, 'admin_a'), decide('withdraw', {}, 'c6_fixes'), decide('approve', {}, 'c6_approves')])
  D('استبدالٌ ينتظر ثمّ يُعتمد', [replace('fresh'), sees('fresh'), decide('approve', {}, 'c6_approves'), sees('fresh'), last(get(`${I}/{invoice}`))], { must: 'financial_corrections customer_invoices journal_entries' })
  D('استبدالٌ ينتظر ثمّ يُرفض', [replace('fresh'), decide('reject', { reason: 'لا' }, 'c6_approves')])
  D('حُصّل وهو ينتظر فلا يُنفَّذ', [form('fresh', line({ quantity: 2 })), cash('fresh', 10, 'e4'), decide('approve', {}, 'c6_approves')])
  D('ذهبت صلاحيّةُ مقدّمه قبل الاعتماد', [form('fresh', line({ quantity: 2 })), { sql: `update users set permissions = '["orders"]' where id = ${id.user?.c6_fixes}` }, decide('approve', {}, 'c6_approves')])
  D('أُطفئت السياسةُ وهو ينتظر', [form('fresh', line({ quantity: 2 })), { sql: "delete from settings where key = 'accounting_policy.invoice_corrections'" }, decide('approve', {}, 'c6_approves'), decide('reject', { reason: 'أُطفئت' }, 'c6_approves')])
  D('أُغلقت الدفاترُ وهو ينتظر', [form('fresh', line({ quantity: 2 })), { sql: "insert into settings (business_id, key, value) values (1, 'books_closed_through', '2099-01-31')" }, decide('approve', {}, 'c6_approves')])
  // ── متزامنة ──
  const race = (k) => `select (select count(*)::int from customer_credit_notes where customer_invoice_id = ${invoice[k]}) as credits, (select count(*)::int from customer_debit_notes where customer_invoice_id = ${invoice[k]}) as debits, (select count(*)::int from customer_invoice_revisions where customer_invoice_id = ${invoice[k]}) as revisions, (select revision from customer_invoices where id = ${invoice[k]}) as rev, (select coalesce(sum(debit - credit), 0)::numeric(14,3)::text from journal_lines) as balance`
  A('تصحيحان معًا يصدر أحدُهما', { parallel: [form('fresh', line({ quantity: 12 })), form('fresh', line({ quantity: 13 }), {}, { step: { as: 'c6_fixes' } })] }, { race: true, probe: race('fresh'), sure: [{ credits: 0, debits: 1, revisions: 1, rev: 1, balance: '0.000' }] })
  A('النموذجُ نفسُه معًا', (() => { const f = form('fresh', line({ quantity: 12 })); return { parallel: [f, f] } })(), { race: true, probe: race('fresh'), sure: [{ credits: 0, debits: 1, revisions: 1, rev: 1, balance: '0.000' }] })
  A('تصحيحٌ وتحصيلٌ معًا', { parallel: [form('fresh', line({ quantity: 12 })), cash('fresh', 10, 'e5')] }, { race: true, probe: race('fresh') })
  A('استبدالان معًا', { parallel: [replace('fresh'), replace('fresh', {}, { as: 'c6_fixes' })] }, { race: true, probe: `select (select count(*)::int from customer_invoices where replaces_invoice_id = ${invoice.fresh}) as drafts, (select count(*)::int from journal_entries where reverses_id is not null and sourceable_id = ${invoice.fresh} and sourceable_type like '%CustomerInvoice') as reversals, (select status from customer_invoices where id = ${invoice.fresh}) as status` })
  A('معتمِدان معًا', [{ ...form('fresh', line({ quantity: 12 })), as: 'c6_fixes' }, { parallel: [decide('approve', {}, 'c6_approves'), decide('approve', {}, 'admin_a')] }], { before: dual, race: true, probe: race('fresh'), sure: [{ credits: 0, debits: 1, revisions: 1, rev: 1, balance: '0.000' }] })
  // ── التجهيزُ والسياسةُ موقوفة ──
  A('أوقفتها المنصّة', [edits('today'), form('today', line({ quantity: 2 })), replace('today')], { before: "insert into settings (business_id, key, value) values (null, 'customer_invoice_corrections', '0')" })

  // ═══ الولاء: الإرجاعُ بالبنود (`loyalty_return_rules`) ═══
  const item = (description, quantity, unit_price, more = {}) => ({ description, quantity, unit_price, ...more })
  const GOODS = [item('باقة ورد', 4, 12.5, { product_id: product.ROSE }), item('عطر عود', 2, 45.75, { product_id: product.TEN }), item('خدمة تنسيق', 1.5, 7.335, { discount: 1.005 })]
  const save = (more = {}, step) => post(I, { customer_id: customer.hotel, issued_at: id.today, payment_method: 'آجل', issue: true, items: GOODS, ...more }, step)
  const newest = last(get(`${I}/{invoice}`)), newId = async (q) => Number((await q('select max(id) as id from customer_invoices'))[0].id)
  const paying = (amount, key, more = {}) => ({ method: 'POST', path: '/admin/customer-payments', make: async (_, q) => ({ body: { customer_id: customer.hotel, customer_invoice_id: await newId(q), amount: amount ?? Number((await q('select total - coalesce((select sum(a.amount) from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id where a.customer_invoice_id = i.id and p.cancelled_at is null), 0) as x from customer_invoices i order by id desc limit 1'))[0].x), method: 'نقدي', occurred_at: id.today, request_key: '00000000-0000-4000-8000-0000000000' + key, ...more } }) })
  const unpaying = { ...post('/admin/customer-payments/{payment}/cancel', { reason: 'سُجّل خطأً' }), last: true }
  /** إشعارُ إرجاعٍ يسمّي بنودًا كما تعرضها صفحةُ الفاتورة: `pick(بنودها)` ← [{key, quantity}]؛ و`k` فاتورةُ بذرٍ أو أحدثُ فاتورة */
  let nth = 0
  const back = (pick, more = {}, k = null, step = {}) => {
    const token = 'c6-back-' + ++nth
    return { method: 'POST', path: '', ...step, make: async (read, q) => {
      const at = k ? invoice[k] : await newId(q), props = (await read(`${I}/${at}`)).page.props, given = props.invoice.return_lines ?? props.return_lines ?? []
      return { path: `${I}/${at}/credit-note`, body: { basis: 'return', reason: 'عادت البضاعة', token, lines: pick(given), ...more } }
    } }
  }
  const some = (...qs) => (ls) => ls.map((l, i) => ({ key: l.key, quantity: qs[i] ?? 0 })), all = (ls) => ls.map((l) => ({ key: l.key, quantity: l.left }))
  const note = (amount, tax, more = {}) => ({ method: 'POST', path: '', make: ((token) => async (_, q) => ({ path: `${I}/${await newId(q)}/credit-note`, body: { amount, tax_amount: tax, reason: 'خصم', basis: 'discount', token, ...more } }))('c6-note-' + ++nth) })
  const cancelling = last(post(`${I}/{invoice}/cancel`, { reason: 'خطأ' }))
  const LOYAL = [...on('loyalty_return_rules'), free, ...set('loyalty_enabled', '1'), `update plans set capabilities = '["loyalty","boutiques"]'`, `insert into point_transactions (business_id, customer_id, type, points, balance_after, created_at, updated_at) values (1, ${customer.hotel}, 'adjust', 5000, 5000, '2026-12-01 10:00:00', '2026-12-01 10:00:00')`, `update customers set points = 5000 where id = ${customer.hotel}`]
  const Y = (name, steps, more = {}) => add('loyalty/' + name, more.as ?? 'admin_a', steps, { ...more, before: [...LOYAL, ...[more.before ?? []].flat()] })
  const redeemed = save({ redeem_points: 300 }), NOTE = 'customer_credit_notes point_transactions journal_entries'
  Y('إرجاعٌ جزئيّ ثمّ الباقي ثمّ ما ليس فيها', [redeemed, newest, back(some(1)), newest, back(some(1, 1, 0.5)), back(all), newest, back(some(1))], { must: NOTE })
  Y('إرجاعٌ كامل دفعةً', [redeemed, back(all), newest], { must: NOTE })
  Y('فوق المتاح وبندٌ مجهول وصفر', [redeemed, back(some(5)), back(() => [{ key: 'لا شيء', quantity: 1 }]), back(some(0, 0, 0)), back(some(1), { basis: 'discount' }), back(some(1), { amount: 5 })])
  Y('إرجاعٌ بمبلغٍ لا يسمّي بنودَه', [redeemed, note(10, 0.476, { basis: 'return' }), note(10, 0.476), note(10, 0.476, { basis: 'error' }), newest])
  Y('مدفوعةٌ ثمّ أُرجع بعضُها', [redeemed, paying(50, 'f1'), back(some(2, 1)), newest], { must: NOTE })
  Y('أُلغيت بعد الصرف', [redeemed, cancelling, newest], { must: 'point_transactions' })
  Y('أُلغيت بعد إرجاع بعضها', [redeemed, back(some(1)), cancelling, newest], { must: NOTE })
  Y('والنموذجُ نفسُه مرّتين', (() => { const b = back(some(1)); return [redeemed, b, b, newest] })(), { must: NOTE })
  Y('والقاعدةُ مطفأة', [redeemed, back(() => [{ key: 'x', quantity: 1 }]), note(10, 0.476, { basis: 'return' }), newest], { before: "delete from settings where key = 'accounting_policy.loyalty_return_rules'" })
  Y('نقاطٌ كُسبت برابط ثمّ أُرجع بعضُها', [back(some(0.5), {}, 'part'), sees('part'), back(all, {}, 'part'), back(some(0.25), {}, 'part')], { before: [`insert into point_transactions (business_id, customer_id, customer_invoice_id, customer_payment_id, type, points, balance_after, source_key, created_at) values (1, ${customer.hotel}, ${invoice.part}, ${id.payment?.part}, 'earn', 500, 5500, 'link:${id.link?.part?.id}', '2026-12-02 10:00:00')`, `update customers set points = 5500 where id = ${customer.hotel}`] })
  Y('تُدفع برابط Paymob فتكسب ثمّ تُرجع', [notice(id.link?.late ?? {}), { sql: "update cache set expiration = 0 where key like '%paymob%'" }, back(some(1), {}, 'today'), sees('today')], { before: ["update customer_payment_links set status = 'pending', expires_at = '2027-06-01 10:00:00' where reference = 'pay-c6-late'"] })
  Y('بأسعارٍ شاملة', [redeemed, back(some(1, 1)), back(some(1)), back(some(0, 0, 1)), newest], { before: set('tax_mode', 'inclusive') })
  Y('ينتظر الاعتمادَ ثمّ يُعتمد', [redeemed, { ...back(some(1)), as: 'c6_fixes' }, decide('approve', {}, 'c6_approves'), newest], { before: dual, must: 'financial_corrections ' + NOTE })
  Y('مسودّةٌ بنقاطٍ تُعدَّل', [save({ redeem_points: 300, issue: false }), form('new', line({ quantity: 6 })), newest, last(post(`${I}/{invoice}/issue`, {})), newest], { before: on('invoice_corrections') })
  Y('صادرةٌ بنقاطٍ تُصحَّح زيادةً ونقصًا', [redeemed, form('new', line({ quantity: 6 })), newest, form('new', line({ quantity: 3 })), newest], { before: on('invoice_corrections') })
  Y('إرجاعان معًا لا يتجاوزان البند', [redeemed, { parallel: [back(some(3)), back(some(3), {}, null, { as: 'accountant_a' })] }], { race: true, probe: "select count(*)::int as notes, (select points from customers where id = " + customer.hotel + ") as points, (select coalesce(sum(debit - credit), 0)::numeric(14,3)::text from journal_lines) as balance from customer_credit_notes where source = 'يدوي' and business_id = 1 and request_key like 'c6-back%'" })

  // نقاطٌ كسبها طلبٌ عند بيعه ثمّ فُوتر: يعكسها إشعارُ الإرجاع بحصّته، وما لا يكفيه الرصيدُ عجزٌ يُكتب
  const sold = (points, left) => [`insert into orders (business_id, branch_id, customer_id, number, total, tax, subtotal, status, points_earned, ordered_at) values (1, ${id.b1}, ${customer.hotel}, 'C6-P', 150, 7.143, 150, 'مكتمل', ${points}, '2026-12-01 10:00:00')`, `insert into customer_invoice_orders (customer_invoice_id, order_id) select ${invoice.today}, max(id) from orders`, `update customers set points = ${left} where id = ${customer.hotel}`]
  const gives = (amount, tax, token) => post(`${I}/${invoice.today}/credit-note`, { amount, tax_amount: tax, reason: 'عادت', basis: 'return', token, order_id: id.nextOrder })
  Y('كسبها الطلبُ ثمّ أُرجع بعضُه مرّتين', [gives(42, 2, 'c6-sold-1'), gives(42, 2, 'c6-sold-1'), gives(21, 1, 'c6-sold-2'), sees('today')], { before: sold(120, 5000), must: 'customer_credit_notes point_transactions customers' })
  Y('كسبها الطلبُ وأنفقها العميل', [gives(63, 3, 'c6-sold-3'), sees('today')], { before: sold(120, 7), must: 'customer_credit_notes point_transactions customers' })
  Y('كسبها الطلبُ ولا رصيدَ له', [gives(63, 3, 'c6-sold-4'), gives(0.021, 0.001, 'c6-sold-5')], { before: sold(120, 0), must: 'customer_credit_notes' })
  Y('كُسبت برابط ثمّ نقصت الفاتورةُ ثمّ زادت', [form('part', line({ unit_price: 60 })), sees('part'), form('part', line({ unit_price: 85 })), form('part', line({ unit_price: 400 })), sees('part')], { before: [...on('invoice_corrections'), `insert into point_transactions (business_id, customer_id, customer_invoice_id, customer_payment_id, type, points, balance_after, source_key, created_at) values (1, ${customer.hotel}, ${invoice.part}, ${id.payment?.part}, 'earn', 500, 5500, 'link:${id.link?.part?.id}', '2026-12-02 10:00:00')`, `update customers set points = 5500 where id = ${customer.hotel}`], must: 'customer_credit_notes customer_debit_notes point_transactions' })

  // ═══ البوتيك: قطعٌ لغير المتجر على فاتورة عميل ═══
  const B = 901, SHOP = [free, 'update businesses set boutiques_enabled = true, boutique_components_enabled = true where id = 1', `insert into boutiques (id, business_id, name, commission_rate, active, created_at, updated_at) values (${B}, 1, 'بوتيك لمى', 20, true, now(), now()), (${B + 1}, 1, 'بوتيك ريم', 12.5, true, now(), now())`, `update products set boutique_id = ${B} where id = ${product.ROSE}`, `update products set boutique_id = ${B + 1} where id = ${product.TEN}`]
  const Q = (name, steps, more = {}) => add('boutique/' + name, more.as ?? 'admin_a', steps, { ...more, before: [...on('boutique_invoice_dues', ...(more.also ?? [])), ...SHOP, ...[more.before ?? []].flat()] })
  const DUES = 'boutique_invoice_lines'
  /** قطعُ البوتيك المرتجعة بمفتاح بندها: `pick([معرّفات بنود البوتيك])` ← {id: {quantity, sellable}} */
  const pieces = (amount, tax, pick, more = {}) => ({ method: 'POST', path: '', make: ((token) => async (_, q) => { const at = await newId(q), ids = (await q(`select id from customer_invoice_items where customer_invoice_id = ${at} and product_id in (${product.ROSE}, ${product.TEN}) order by id`)).map((r) => r.id); return { path: `${I}/${at}/credit-note`, body: { amount, tax_amount: tax, reason: 'عادت قطع', basis: 'return', token, pieces: pick(ids), ...more } } })('c6-piece-' + ++nth) })
  const two = (a, b) => ([x, y]) => ({ [x]: { quantity: a, sellable: a }, [y]: { quantity: b, sellable: b } })
  Q('تُصدر فتُلتقط حصصُها، ثمّ تُحصَّل على دفعتين فتستحقّ', [save(), newest, paying(50, 'b1'), newest, paying(null, 'b2'), newest], { must: DUES })
  Q('مسودّةٌ تُصدر', [save({ issue: false }), last(post(`${I}/{invoice}/issue`, {})), newest], { must: DUES })
  Q('تُحصَّل ثمّ يُلغى تحصيلُها', [save({ payment_method: 'نقدي' }), newest, unpaying, newest], { must: DUES })
  Q('تُلغى بلا تحصيل', [save(), cancelling, newest], { must: DUES })
  // حملتها ورقةُ البوتيك: لا تُلغى ولا تُردّ
  const sheet = [`insert into boutique_settlements (business_id, boutique_id, number, period, gross, commission, net, issued_at, created_at, updated_at) values (1, ${B}, 'BS-1', '2026-12', 50, 10, 40, '2026-12-20 10:00:00', '2026-12-20 10:00:00', '2026-12-20 10:00:00')`, `update boutique_invoice_lines set boutique_settlement_id = (select max(id) from boutique_settlements), settled_quantity = quantity, settled_gross = gross, settled_commission = commission, settled_net = net where boutique_id = ${B}`].map((sql) => ({ sql }))
  Q('حملتها ورقةُ البوتيك', [save({ payment_method: 'نقدي' }), ...sheet, pieces(13.125, 0.625, two(1, 0)), pieces(48.038, 2.288, two(0, 1)), unpaying, cancelling, newest], { must: DUES })
  Q('خصمٌ على البنود', [save({ items: GOODS.map((g) => ({ ...g, discount: 2.125 })) }), paying(null, 'b3'), newest], { must: DUES })
  Q('ترجع قطعةٌ سليمة', [save(), pieces(13.125, 0.625, two(1, 0)), newest, pieces(48.038, 2.288, two(0, 1)), newest], { must: DUES + ' customer_credit_notes boutique_invoice_returns' })
  Q('ترجع بعد التحصيل', [save({ payment_method: 'نقدي' }), pieces(13.125, 0.625, two(1, 0)), newest], { must: DUES + ' customer_credit_notes' })
  Q('ترجع تالفة', [save(), pieces(13.125, 0.625, ([x, y]) => ({ [x]: { quantity: 1, sellable: 0, damaged: 1 }, [y]: { quantity: 0 } })), newest], { must: DUES })
  Q('إرجاعٌ لا يسمّي القطع أو يزيد عليها', [save(), note(10, 0.476, { basis: 'return' }), pieces(13.125, 0.625, ([x]) => ({ [x]: { quantity: 1 } })), pieces(13.125, 0.625, two(9, 0)), pieces(500, 0, two(1, 0)), pieces(5, 0, ([x]) => ({ [x + 999]: { quantity: 1 } }))])
  Q('خصمٌ وتصحيحٌ بمبلغ', [save(), note(5, 0.238), note(3, 0.143, { basis: 'error' }), note(150, 7), newest])
  Q('ينتظر إشعارُها الاعتماد', [save(), { ...pieces(13.125, 0.625, two(1, 0)), as: 'c6_fixes' }, decide('approve', {}, 'c6_approves'), newest], { before: dual, must: 'financial_corrections customer_credit_notes' })
  Q('ينتظر إلغاؤها الاعتماد', [save(), { ...cancelling, as: 'c6_fixes' }, decide('approve', {}, 'c6_approves'), newest], { before: dual, must: 'financial_corrections' })
  Q('أُطفئت السياسةُ وبقي أثرُها', [save(), { sql: "delete from settings where key like 'accounting_policy.%'" }, paying(null, 'b4'), unpaying, pieces(13.125, 0.625, two(1, 0)), cancelling, newest], { must: DUES })
  Q('والسياسةُ مطفأة لا يُلتقط شيء', [save(), paying(50, 'b5'), newest, cancelling], { before: "delete from settings where key like 'accounting_policy.%'" })
  Q('تعديلُ فاتورةٍ فيها قطعُ بوتيك', [save(), form('new', line({ quantity: 6 })), form('new', line({ quantity: 2 })), form('new', line({ unit_price: 9 }, 2)), newest], { also: ['invoice_corrections'] })
  Q('استبدالُ فاتورةٍ فيها قطعُ بوتيك', [save(), last(post(`${I}/{invoice}/replace`, { customer_id: customer.plain, reason: 'لعميلٍ آخر' })), newest, last(post(`${I}/{invoice}/issue`, {})), newest], { also: ['invoice_corrections'], must: DUES })
  // سعرٌ متّفقٌ عليه
  const agreed = [`insert into boutique_price_agreements (business_id, boutique_id, product_id, price, starts_on, reference, created_at, updated_at) values (1, ${B}, ${product.ROSE}, 9.5, '2026-01-01', 'اتفاق 1', now(), now())`]
  Q('السعرُ المتّفق عليه وانتظارُ التحصيل', [save(), newest, paying(null, 'b6'), newest, unpaying], { also: ['boutique_agreed_price'], before: agreed, must: DUES })
  // قطعٌ داخل باقة
  const bundle = [...set('vat_enabled', '0'), `update products set boutique_id = null where id = ${product.TEN}`, `insert into recipe_items (business_id, product_id, component_product_id, quantity, wastage_percent, created_at, updated_at) values (1, ${product.TEN}, ${product.ROSE}, 2, 0, now(), now())`]
  const waits = (path, pick) => ({ method: 'POST', path: '', make: async (_, q) => { const at = await newId(q), rows = await q(`select id, quantity from boutique_invoice_lines where customer_invoice_id = ${at} and kind = 'piece' order by id`); return { path: `${I}/${at}/boutique-pieces`, body: { reason: 'سُئل الرفّ', pieces: Object.fromEntries(rows.map((r) => [r.id, pick(r)])) } } } })
  /** باقةٌ عادت، وما قيل عن القطعة داخلها (`p` ورقمُ سطرها) */
  const inside = (amount, said) => ({ method: 'POST', path: '', make: ((token) => async (read, q) => { const a = await pieces(amount, 0, two(0, 1)).make(read, q), [row] = await q(`select max(id) as id from boutique_invoice_lines where kind = 'piece'`); return { path: a.path, body: { ...a.body, token, pieces: { ...a.body.pieces, ['p' + row.id]: said } } } })('c6-inside-' + ++nth) })
  Q('قطعٌ داخل باقة تُلتقط وتُحصَّل', [save({ issue: false }), newest, last(post(`${I}/{invoice}/issue`, {})), newest, paying(null, 'b7'), newest], { also: ['boutique_invoice_pieces'], before: bundle, must: DUES })
  Q('معاينةُ باقةٍ فيها قطعة', [post(`${I}/preview`, { customer_id: customer.hotel, issued_at: id.today, items: GOODS }, { headers: { Accept: 'application/json' } }), save({ items: [{ ...GOODS[1], unit_price: 1 }] })], { also: ['boutique_invoice_pieces'], before: bundle })
  // إضافةٌ تحمل قطعةَ بوتيك تتبع باقتها بمجموعتها
  const addon = [...bundle, `update addons set inventory_product_id = ${product.ROSE}, inventory_quantity = 1 where id = ${id.addon}`], dressed = [{ ...GOODS[1], addons: [{ addon_id: id.addon }] }, { ...GOODS[2] }]
  Q('معاينةُ باقةٍ بإضافةٍ فيها قطعة ثمّ حفظُها', [post(`${I}/preview`, { customer_id: customer.hotel, issued_at: id.today, items: dressed }, { headers: { Accept: 'application/json' } }), post(`${I}/preview`, { customer_id: customer.hotel, issued_at: id.today, items: [{ ...dressed[0], unit_price: 25 }] }, { headers: { Accept: 'application/json' } }), save({ items: dressed }), newest], { also: ['boutique_invoice_pieces'], before: addon, must: DUES })
  Q('باقةٌ أُرجعت ثمّ سُئل عن قطعها', [save(), inside(45.75, { quantity: 3, sellable: 1, damaged: 1 }), inside(1, { quantity: 9 }), waits('', () => ({ returned: 1, lost: 0 })), newest, waits('', () => ({ returned: 0, lost: 1 })), cancelling, waits('', () => ({ returned: 99, lost: 0 })), newest], { also: ['boutique_invoice_pieces'], before: bundle, must: 'boutique_invoice_lines boutique_invoice_returns' })
  Q('قطعُ الباقة لمن لا يملكها أو مطفأة', [{ ...waits('', () => ({ returned: 1 })), as: 'c6_fixes' }, waits('', () => ({ returned: 1 })), { sql: "delete from settings where key = 'accounting_policy.boutique_invoice_pieces'" }, waits('', () => ({ returned: 1 }))], { also: ['boutique_invoice_pieces'], before: bundle })
  // إرجاعُ قطع الطلب المفوتر بالبنود
  const withPieces = (back1, more = {}) => ({ ...back((ls) => ls.map((l) => ({ key: l.key, quantity: l.refused ? 0 : back1, pieces: (l.pieces ?? []).map((p) => ({ due: p.due, back: back1 * p.per_unit, damaged: 0, lost: 0 })) }))), ...more })
  /** بنودٌ تسمّي بنودَها وقطعٌ تسمّي قطعَها في إشعارٍ واحد */
  const both = (pick, named) => ({ method: 'POST', path: '', make: ((token) => async (read, q) => { const at = await newId(q), v = (await read(`${I}/${at}`)).page.props, a = await pieces(null, null, named).make(read, q); return { path: a.path, body: { basis: 'return', reason: 'عاد بعضُها', token, lines: pick(v.invoice.return_lines ?? []).filter((l) => l.quantity), pieces: a.body.pieces } } })('c6-both-' + ++nth) })
  const ordered = [`insert into orders (business_id, branch_id, customer_id, number, total, tax, subtotal, status, ordered_at) values (1, ${id.b1}, ${customer.hotel}, 'C6-B', 52.5, 2.5, 50, 'مكتمل', now())`,
    `insert into order_items (order_id, product_id, name, quantity, price, total, boutique_id, boutique_name, boutique_rate, boutique_policy) select max(id), ${product.ROSE}, 'باقة ورد', 4, 12.5, 50, ${B}, 'بوتيك لمى', 20, 'collected' from orders`]
  Q('إرجاعٌ بالبنود وقواعدُ النقاط معها', [save({ redeem_points: 100 }), newest, withPieces(1), pieces(null, null, two(1, 0), { amount: undefined, tax_amount: undefined }), both(some(0, 0, 0.5), two(1, 0)), newest], { also: ['loyalty_return_rules', 'boutique_partial_returns'], before: LOYAL.slice(3) })
  Q('فاتورةُ طلبٍ فيه قطعةُ بوتيك', [sees('today'), post(`${I}/${invoice.today}/credit-note`, { amount: 2, tax_amount: 0.095, reason: 'خصم', basis: 'discount', token: 'c6-ord-1', order_id: id.nextOrder }), post(`${I}/${invoice.today}/credit-note`, { amount: 10, tax_amount: 0.476, reason: 'إرجاع', basis: 'return', token: 'c6-ord-2', order_id: id.nextOrder }), cash('today', 100, 'b8'), unpaying, sees('today')], { also: ['loyalty_return_rules', 'boutique_partial_returns', 'boutique_return_netting', 'boutique_order_scoped_notes'], before: [...ordered, `insert into customer_invoice_orders (customer_invoice_id, order_id) select ${invoice.today}, max(id) from orders`] })
  Q('وإشعارٌ يسمّي طلبَه والسياسةُ مطفأة', [post(`${I}/${invoice.today}/credit-note`, { amount: 10, tax_amount: 0.476, reason: 'خصم', basis: 'discount', token: 'c6-ord-3', order_id: id.nextOrder }), post(`${I}/${invoice.today}/credit-note`, { amount: 10, tax_amount: 0.476, reason: 'إرجاع', basis: 'return', token: 'c6-ord-4', order_id: id.nextOrder })], { before: [...ordered, `insert into customer_invoice_orders (customer_invoice_id, order_id) select ${invoice.today}, max(id) from orders`] })
  Q('إشعارُ Paymob على فاتورةٍ فيها قطعُ بوتيك', [notice(id.link?.late ?? {}), sees('today')], { before: ["update customer_payment_links set status = 'pending', expires_at = '2027-06-01 10:00:00' where reference = 'pay-c6-late'", `insert into boutique_invoice_lines (business_id, customer_invoice_id, customer_invoice_item_id, boutique_id, boutique_name, name, rule, rate, quantity, unit_price, gross, base, commission, net, issued_at, created_at, updated_at) select 1, i.customer_invoice_id, i.id, ${B}, 'بوتيك لمى', 'باقة', 'gross', 20, 1, 50, 50, 50, 10, 40, '2026-12-01 10:00:00', '2026-12-01 10:00:00', '2026-12-01 10:00:00' from customer_invoice_items i where i.customer_invoice_id = ${invoice.today} limit 1`] })
  Q('تحصيلان معًا', [save(), { parallel: [paying(100, 'c1'), { ...paying(100, 'c2'), as: 'accountant_a' }] }], { race: true, probe: 'select (select count(*)::int from boutique_invoice_lines where collected_at is not null) as due, (select coalesce(sum(debit - credit), 0)::numeric(14,3)::text from journal_lines) as balance' })
  // Laravel نفسُه يسقط بـ500 (‎array_keys(null)‎: التحقّقُ يُسقط القطعةَ الفارغة) — ج٦-١١
  Q('قطعةٌ سُمّيت بلا حال', [save(), waits('', () => ({}))], { also: ['boutique_invoice_pieces'], before: bundle, statusOnly: true })
}

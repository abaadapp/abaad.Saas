// C14 — البوتيكات: تعريفُها وتعديلُها وحذفُها وسببُ منعه من كلّ جدول، وإسنادُ الأصناف، وما خلف سياسةٍ لم تُعتمد (404)
const at = "'2026-03-04 05:06:07'"
/** ما للبوتيك من مالٍ وسجلّ: سطرٌ واحد في كلّ جدولٍ يمنع الحذف — [الاسم، الجُمل] */
export const history = (id) => {
  const order = `insert into orders (id, business_id, number, status, payment_status, is_held, total, subtotal, ordered_at) values (7701, 1, 'C14-B1', 'مكتمل', 'مدفوع', false, 10, 10, ${at})`
  const item = (more = '') => `insert into order_items (id, order_id, product_id, name, price, quantity, total, boutique_id, boutique_rate${more && ', ' + more.split('=')[0]}) values (7711, 7701, ${id.piece}, 'قطعة', 10, 1, 10, ${id.bq2}, 20${more && ', ' + more.split('=')[1]})`
  const sheet = `insert into boutique_settlements (id, business_id, boutique_id, number, period, gross, commission, net) values (7721, 1, ${id.bq2}, 'BS-1', '2026-03', 10, 2, 8)`
  const customer = `insert into customers (id, business_id, name) values (7731, 1, 'شركة')`
  const invoice = `insert into customer_invoices (id, business_id, customer_id, status, total, subtotal, issued_at) values (7741, 1, 7731, 'صادرة', 10, 10, '2026-03-04')`
  const invoiceItem = `insert into customer_invoice_items (id, customer_invoice_id, description, quantity, unit_price) values (7751, 7741, 'x', 2, 5)`
  const line = (more = {}) => { const o = { voided_at: at, ...more }; return `insert into boutique_invoice_lines (id, business_id, boutique_id, boutique_name, customer_invoice_id, customer_invoice_item_id, name, quantity, unit_price, gross, rule, base, rate, commission, net, issued_at${Object.keys(o).map((k) => ', ' + k).join('')}) values (7761, 1, ${id.bq2}, 'ب', 7741, 7751, 'x', 2, 5, 10, 'rate', 10, 20, 2, 8, ${at}${Object.values(o).map((v) => ', ' + v).join('')})` }
  const inv = [customer, invoice, invoiceItem]
  const back = `insert into boutique_returns (id, business_id, boutique_id, boutique_settlement_id, order_id, source, name, rate, unit_price, quantity, gross, amount, returned_at, condition, condition_at, status) values (7771, 1, ${id.bq2}, 7721, 7701, 'edit', 'x', 20, 10, 1, 10, 8, ${at}, 'saleable', ${at}, 'open')`
  const due = `insert into boutique_component_dues (id, business_id, order_id, boutique_id, source, product_id, product_name, unit_price, unit_quantity, quantity, amount, occurred_at) values (7781, 1, 7701, ${id.bq2}, 'recipe', ${id.piece}, 'x', 1, 1, 1, 1, ${at})`
  const agreement = `insert into boutique_price_agreements (id, business_id, boutique_id, product_id, price, starts_on, reference) values (7791, 1, ${id.bq2}, ${id.piece2}, 1, '2026-01-01', 'ع')`
  return {
    order, item, sheet, inv, line,
    rows: [
      ['بندُ بيع', [order, item()]],
      ['بندُ طلبٍ معلَّق', [order.replace(', false, 10', ', true, 10'), item()]],
      ['بندٌ حملته ورقة', [order, sheet, item('boutique_settlement_id=7721')]],
      ['بندُ طلبٍ ملغى', [order.replace("'مكتمل'", "'ملغي'"), item()]],
      ['ورقةُ تسوية', [sheet]],
      ['مستحقُّ قطعة', [order, due]],
      ['مقاصّة', [sheet, order, due, `insert into boutique_credit_offsets (business_id, boutique_id, credit_id, boutique_settlement_id, amount) values (1, ${id.bq2}, 7781, 7721, 1)`]],
      ['مرتجع واستلامُه', [order, sheet, back, `insert into boutique_return_recoveries (business_id, boutique_id, boutique_return_id, kind, amount) values (1, ${id.bq2}, 7771, 'cash', 1)`]],
      ['خصمٌ قبل الورقة', [order, item(), ...inv, `insert into customer_credit_notes (id, business_id, customer_invoice_id, number, amount, issued_at) values (7801, 1, 7741, 'CN-1', 1, '2026-03-05')`, `insert into boutique_return_nettings (business_id, boutique_id, order_id, order_item_id, customer_credit_note_id, quantity, gross, name, rate, unit_price, condition, status) values (1, ${id.bq2}, 7701, 7711, 7801, 1, 1, 'x', 20, 1, 'saleable', 'open')`]],
      ['قطعةٌ أُلغي طلبها', [order, `insert into boutique_piece_checks (business_id, boutique_id, order_id, name, quantity, condition, condition_at) values (1, ${id.bq2}, 7701, 'x', 1, 'unknown', ${at})`]],
      ['بندُ فاتورةٍ ملغى ومرتجعُه', [...inv, line(), `insert into boutique_invoice_returns (business_id, boutique_invoice_line_id, quantity, gross, commission, net) values (1, 7761, 1, 5, 1, 4)`]],
      ['مبلغٌ معلَّق', [sheet, `insert into boutique_sheet_holds (business_id, boutique_id, boutique_settlement_id, amount, why, opened_at) values (1, ${id.bq2}, 7721, 1, 'x', ${at})`]],
      ['سدادُ ورقة', [sheet, `insert into expenses (id, business_id, type, amount) values (7811, 1, 'x', 1)`, `insert into boutique_sheet_payments (business_id, boutique_settlement_id, expense_id, amount) values (1, 7721, 7811, 1)`]],
      ['سعرٌ متّفقٌ عليه وإنهاؤه', [agreement, `insert into boutique_price_agreement_endings (business_id, boutique_id, boutique_price_agreement_id, effective_on, reference) values (1, ${id.bq2}, 7791, '2026-05-01', 'ع')`]],
      ['أثرُ تصحيح', [order, `insert into order_edits (business_id, order_id, subject, order_total_before, order_total_after, reason, boutique_id) values (1, 7701, 'x', 1, 1, 'x', ${id.bq2})`]],
    ],
  }
}
export default function ({ id, add, post, put, del, P, en, json, get }) {
  const B = `${P}/boutiques`, on = ['update businesses set boutiques_enabled = true where id = 1'], none = ['delete from order_items where boutique_id is not null', 'update products set boutique_id = null', 'delete from boutiques where business_id = 1', 'update businesses set boutiques_enabled = false']
  const grant = (key, list) => `update users set permissions = '${JSON.stringify(list)}' where email = '${key}@poc.test'`
  const H = history(id), free = [...on, `update products set boutique_id = null where boutique_id = ${id.bq2}`]
  add('boutique/فترةٌ مصفوفة', 'admin_a', get(`${B}?period[]=1`), { before: on, statusOnly: true })
  // ── المبيعات ──
  const S = `${B}/sales`, day = (n) => `'2026-03-${String(n).padStart(2, '0')} 10:0${n % 10}:30'`
  const order = (n, status, pay, more = {}) => { const o = { channel: "'pos'", ...more }; return `insert into orders (id, business_id, number, status, payment_status, is_held, total, subtotal, ordered_at${Object.keys(o).map((k) => ', ' + k).join('')}) values (${n}, 1, 'S-${n}', '${status}', '${pay}', false, 10, 10, ${day(n % 30 || 1)}${Object.values(o).map((v) => ', ' + v).join('')})` }
  const sold = (n, o, price, qty, more = {}) => { const m = { boutique_id: id.bq1, boutique_name: "'بوتيك أ'", boutique_rate: '12.50', ...more }; return `insert into order_items (id, order_id, product_id, name, price, quantity, total, ${Object.keys(m).join(', ')}) values (${n}, ${o}, ${id.piece}, 'قطعة ${n}', ${price}, ${qty}, ${price} * ${qty}, ${Object.values(m).join(', ')})` }
  const piece = (n, o, kind, source, amount, more = {}) => { const m = { order_item_id: 'null', boutique_settlement_id: 'null', kept_state: 'null', ...more }; return `insert into boutique_component_dues (id, business_id, order_id, boutique_id, boutique_name, source, product_id, product_name, unit_price, unit_quantity, quantity, amount, occurred_at, period_at, kind, ${Object.keys(m).join(', ')}) values (${n}, 1, ${o}, ${id.bq1}, 'بوتيك أ', '${source}', ${id.piece}, 'زهرة', 3, 1, ${amount} / 3, ${amount}, ${day(3)}, ${day(3)}, '${kind}', ${Object.values(m).join(', ')})` }
  const sheet = (n, extra = {}) => { const m = { expense_id: 'null', components_paid_at: 'null', components_due: 0, ...extra }; return `insert into boutique_settlements (id, business_id, boutique_id, number, period, gross, commission, net, ${Object.keys(m).join(', ')}) values (${n}, 1, ${id.bq1}, 'BQ-${n}', '2026-03', 10, 2, 8, ${Object.values(m).join(', ')})` }
  const many = [...on,
    ...['مدفوع', 'غير مدفوع'].map((s, i) => `insert into expenses (id, business_id, type, amount, status) values (${7811 + i}, 1, 'x', 1, '${s}')`),
    sheet(7721, { expense_id: 7811 }), sheet(7722, { expense_id: 7812, components_due: 6 }), sheet(7723, { components_paid_at: day(9), components_due: 6 }),
    order(7201, 'مكتمل', 'مدفوع'), order(7202, 'ملغي', 'مدفوع'), order(7203, 'مكتمل', 'غير مدفوع', { channel: "'website'" }), order(7204, 'جديد', 'مدفوع', { channel: 'null' }), order(7205, 'مكتمل', 'جزئي', { balance_due: 2 }), order(7206, 'معلّق', 'مدفوع').replace(', false, 10', ', true, 10'),
    sold(7301, 7201, 10.005, 3), sold(7302, 7201, 4, 2, { boutique_settlement_id: 7721 }), sold(7303, 7201, 4, 2, { boutique_settlement_id: 7722, variant_name: "'كبير'" }), sold(7304, 7202, 5, 1), sold(7305, 7202, 5, 1, { boutique_settlement_id: 7721 }),
    sold(7306, 7203, 7, 1, { boutique_policy: "'collected'" }), sold(7307, 7204, 7.777, 1, { boutique_policy: "'collected'", boutique_vat_rate: 5, boutique_agreed_price: '6.500', boutique_id: id.bq2, boutique_name: "'بوتيك ب'" }), sold(7308, 7205, 7, 1, { boutique_policy: "'collected'", boutique_rate: 'null' }), sold(7309, 7206, 9, 1),
    sold(7310, 7204, 20, 2, { boutique_id: 'null', boutique_name: 'null', boutique_rate: 'null', variant_name: "'م'" }),
    ...Array.from({ length: 27 }, (_, i) => sold(7320 + i, 7201, 1 + i / 7, 1)),
    piece(7401, 7204, 'due', 'recipe', 6, { order_item_id: 7310 }), piece(7402, 7204, 'reversal', 'recipe', -3, { order_item_id: 7310, kept_state: "'review'" }), piece(7403, 7201, 'due', 'addon', 9, { boutique_settlement_id: 7722 }), piece(7404, 7201, 'credit', 'addon', -3), piece(7405, 7203, 'due', 'addon', 3, { boutique_settlement_id: 7723 }),
    `insert into order_edits (business_id, order_id, subject, order_total_before, order_total_after, reason, kind, qty_before, qty_after) values (1, 7204, 'x', 2, 1, 'x', 'بند', 2, 1), (1, 7201, 'x', 2, 1, 'x', 'بند', 1, 2)`,
    ...H.inv, H.line({ voided_at: 'null' }), ...[['collected_at', day(8)], ['voided_at', day(8)], ['returned_quantity', 2], ['returned_quantity', 1]].map(([k, v], i) => H.line({ voided_at: 'null', [k]: v, piece_key: `'k${i}'`, kind: i % 2 ? "'piece'" : "'line'", source: i % 2 ? (i > 2 ? "'recipe'" : "'addon'") : 'null', ...(k === 'returned_quantity' ? { returned_gross: 5 * v, returned_commission: v, returned_net: 4 * v } : {}) }).replace('(7761', `(${7762 + i}`)),
    `insert into customer_credit_notes (id, business_id, customer_invoice_id, number, amount, issued_at) values (7801, 1, 7741, 'CN-1', 1, '2026-03-05')`,
    `insert into boutique_return_nettings (business_id, boutique_id, order_id, order_item_id, customer_credit_note_id, quantity, gross, name, rate, unit_price, condition, status) values (1, ${id.bq1}, 7201, 7301, 7801, 1, 10.005, 'x', 12.5, 10.005, 'saleable', 'netting'), (1, ${id.bq1}, 7201, 7302, 7801, 1, 4, 'x', 12.5, 4, 'saleable', 'kept')`,
  ]
  const ask = (...list) => list.map((x) => get(`${S}?period=2026-03${x}`, undefined, json))
  add('boutique/مبيعاتُه', 'admin_a', [get(S, undefined, json), ...ask('', '&page=2', '&page=3', '&page=0', `&boutique=${id.bq1}`, `&boutique=${id.bq2}`, '&boutique=999999', '&boutique=x')], { before: many })
  add('boutique/مبيعاتُه بالنوع والحال', 'p_boutique', ask(...['standalone', 'invoice', 'bundle', 'addon', 'x'].map((t) => `&type=${t}`), ...['awaiting', 'pending', 'issued', 'paid', 'x'].map((t) => `&settle=${t}`), ...['active', 'partial', 'cancelled', 'returned'].map((t) => `&state=${t}`), '&q=S-7204', '&q=%25زهرة%25', '&q=7302&type=standalone', '&q=x&state=active&settle=awaiting', '&q=_'), { before: [...many, en] })
  add('boutique/مبيعاتُه بلا قراءة المال', 'p_boutique', ask(''), { before: [...many, grant('p_boutique', ['products', 'boutique.view'])] })
  add('boutique/مبيعاتُه بلا صلاحيّة', 'p_noadjust', ask(''), { before: many })
  add('boutique/مبيعاتُ متجرٍ آخر', 'admin_b', ask('', `&boutique=${id.bq1}`), { before: [...many, 'update businesses set boutiques_enabled = true'] })
  // ── الإنشاء ──
  add('boutique/إضافة', 'admin_a', post(B, { name: 'بوتيك جديد', commission_rate: '17.5' }), { before: on })
  add('boutique/إضافة بكلّ حقولها', 'p_boutique', post(B, { name: ' بوتيك كامل ', name_en: 'Full', phone: '90000000', contact_person: 'س', commission_rate: 12.345, active: '0', notes: 'ملاحظة', returns_terms: 'boutique', returns_terms_ref: 'بند ٤', contract_ref: 'ع-١', accrual_q1: 'yes', sold_in_name: 'boutique', tax_registration_no: 'OM1', classification_reason: 'س' }), { before: on })
  add('boutique/إضافة بشرطٍ صحيح', 'admin_a', post(B, { name: 'بوتيك شرط', commission_rate: 0, returns_terms: 'shop', returns_terms_ref: 'بند ٤', active: true }), { before: on })
  add('boutique/إضافة بلا اسم', 'admin_a', post(B, {}, json), { before: on })
  add('boutique/كلّ خطأ', 'admin_a', post(B, { name: 'بوتيك أ', name_en: 5, phone: 'x'.repeat(300), commission_rate: 101, returns_terms: 'x', notes: ['a'], active: 'ربّما', accrual_q1: 'x' }, json), { before: [...on, en] })
  add('boutique/إضافة بلا صلاحيّة الإدارة', 'p_noadjust', post(B, { name: 'x', commission_rate: 1 }, json), { before: on })
  add('boutique/إضافة بلا صلاحيّة الشروط', 'p_boutique', post(B, { name: 'x', commission_rate: 1 }, json), { before: [...on, grant('p_boutique', ['products', 'boutique.view', 'boutique.manage'])] })
  add('boutique/إضافة في متجرٍ لا بوتيكات فيه', 'admin_a', post(B, { name: 'x', commission_rate: 1 }, json), { before: none })
  // ── التعديل ──
  const edit = { name: 'بوتيك أ', name_en: 'Boutique A', commission_rate: '12.50', active: true }
  add('boutique/تعديل بلا تغيير', 'admin_a', put(`${B}/${id.bq1}`, edit), { before: on })
  add('boutique/تعديل', 'admin_a', put(`${B}/${id.bq1}`, { ...edit, name: 'اسم جديد', commission_rate: 15, notes: 'م', phone: '91111111' }), { before: on })
  add('boutique/أرشفةٌ ثمّ تفعيل', 'admin_a', [put(`${B}/${id.bq1}`, { ...edit, active: false }), put(`${B}/${id.bq1}`, edit)], { before: on })
  add('boutique/شرطُ المرتجع يُسجَّل', 'admin_a', [put(`${B}/${id.bq1}`, { ...edit, returns_terms: 'boutique', returns_terms_ref: 'بند ٤' }), put(`${B}/${id.bq1}`, { ...edit, returns_terms: 'shop', returns_terms_ref: '0' }), put(`${B}/${id.bq1}`, { ...edit, returns_terms: null, returns_terms_ref: null })], { before: on })
  add('boutique/تعديلٌ يُغفل الحالة', 'admin_a', put(`${B}/${id.bqoff}`, { name: 'بوتيك موقوف', commission_rate: 5 }), { before: on })
  const manager = [...on, grant('p_boutique', ['products', 'boutique.view', 'boutique.manage']), `update boutiques set notes = 'سرّ', returns_terms = 'shop', returns_terms_ref = 'بند' where id = ${id.bq1}`]
  add('boutique/تعديلٌ بلا الشروط', 'p_boutique', put(`${B}/${id.bq1}`, { name: 'اسم المدير', notes: 'يُهمَل', contact_person: 'ص' }), { before: manager })
  add('boutique/الشروطُ كما هي مقبولة', 'p_boutique', put(`${B}/${id.bq1}`, { name: 'اسم المدير', commission_rate: '12.5', returns_terms: 'shop', returns_terms_ref: ' بند ' }), { before: manager })
  add('boutique/نسبةٌ أخرى بلا الشروط', 'p_boutique', put(`${B}/${id.bq1}`, { name: 'اسم', commission_rate: '13' }, json), { before: manager })
  add('boutique/شرطٌ آخر بلا الشروط', 'p_boutique', put(`${B}/${id.bq1}`, { name: 'اسم', returns_terms: 'boutique' }, json), { before: manager })
  add('boutique/مرجعٌ آخر بلا الشروط', 'p_boutique', put(`${B}/${id.bq1}`, { name: 'اسم', returns_terms_ref: 'غيره' }, json), { before: [...manager, en] })
  add('boutique/ملاحظاتٌ بقراءة المال', 'p_boutique', put(`${B}/${id.bq1}`, { name: 'اسم', notes: 'تُحفظ' }), { before: [...manager, grant('p_boutique', ['products', 'boutique.view', 'boutique.manage', 'boutique.dues'])] })
  add('boutique/تصنيفٌ ناقص يُعاد حسابُه', 'admin_a', put(`${B}/${id.bq1}`, edit), { before: [...on, `update boutiques set accrual_class = 'agent' where id = ${id.bq1}`] })
  add('boutique/تصنيفٌ ناقص وله سجلّ', 'admin_a', put(`${B}/${id.bq1}`, edit), { before: [...on, `update boutiques set accrual_class = 'agent' where id = ${id.bq1}`, `insert into boutique_classifications (business_id, boutique_id, accrual_class, effective_from) values (1, ${id.bq1}, 'agent', '2026-01-01')`] })
  const answers = (n) => `update boutiques set contract_ref = 'ع', accrual_q1 = 'yes', accrual_q2 = 'yes', accrual_q3 = 'yes', accrual_q4 = '${n}', accrual_q5 = '${n}', accrual_q6 = 'yes', accrual_signoff_ref = 'م' where id = ${id.bq1}`
  add('boutique/تصنيفُ وكيل', 'admin_a', put(`${B}/${id.bq1}`, edit), { before: [...on, answers('yes')] })
  add('boutique/تصنيفُ أصيل', 'admin_a', put(`${B}/${id.bq1}`, edit), { before: [...on, answers('no')] })
  add('boutique/تصنيفُ أصيلٍ بلا اعتماد', 'admin_a', put(`${B}/${id.bq1}`, edit), { before: [...on, answers('no'), `update boutiques set accrual_signoff_ref = ' ' where id = ${id.bq1}`] })
  add('boutique/تعديل بلا صلاحيّة', 'p_noadjust', put(`${B}/${id.bq1}`, edit, json), { before: on })
  add('boutique/تعديل بوتيك الجار', 'admin_b', put(`${B}/${id.bq1}`, edit, json), { before: 'update businesses set boutiques_enabled = true' })
  add('boutique/تعديلان متزامنان', 'admin_a', { parallel: [put(`${B}/${id.bq1}`, { ...edit, active: false }), put(`${B}/${id.bq1}`, { ...edit, active: false })] }, { before: on, statusOnly: true })
  // ── الحذف ──
  add('boutique/حذفُ ما لا سجلَّ له', 'admin_a', del(`${B}/${id.bqoff}`), { before: on })
  add('boutique/حذفٌ وله أصناف', 'admin_a', del(`${B}/${id.bq1}`), { before: on })
  add('boutique/حذفٌ وله أصناف بالإنجليزيّة', 'admin_a', del(`${B}/${id.bq1}`, undefined, json), { before: [...on, en] })
  for (const [name, rows] of H.rows) add(`boutique/حذفٌ يمنعه ${name}`, 'admin_a', del(`${B}/${id.bq2}`), { before: [...free, ...rows] })
  add('boutique/حذفٌ يمنعه أكثر من سبب', 'admin_a', del(`${B}/${id.bq2}`), { before: [...on, en, H.order, H.item(), H.sheet] })
  add('boutique/حذفٌ وله بندٌ لم يُحصَّل', 'admin_a', del(`${B}/${id.bq2}`), { before: [...free, ...H.inv, H.line({ voided_at: 'null' })] })
  const paid = ["insert into customer_payments (id, business_id, customer_id, number, amount, occurred_at) values (7821, 1, 7731, 'P-1', 10, '2026-03-05')", 'insert into customer_payment_allocations (customer_payment_id, customer_invoice_id, amount) values (7821, 7741, 10)']
  add('boutique/حذفٌ وله بندٌ محصَّل', 'admin_a', del(`${B}/${id.bq2}`), { before: [...free, en, ...H.inv, H.line({ voided_at: 'null', collected_at: at }), ...paid] })
  add('boutique/بندٌ حُصِّل ثمّ أُلغي سدادُه', 'admin_a', del(`${B}/${id.bq2}`), { before: [...free, ...H.inv, H.line({ voided_at: 'null', collected_at: at }), ...paid, `update customer_payments set cancelled_at = ${at}`] })
  add('boutique/بندٌ رُدّ كلُّه', 'admin_a', del(`${B}/${id.bq2}`), { before: [...free, ...H.inv, H.line({ voided_at: 'null', returned_quantity: 2 })] })
  add('boutique/حذفٌ بلا صلاحيّة', 'p_noadjust', del(`${B}/${id.bqoff}`, undefined, json), { before: on })
  add('boutique/حذفُ بوتيك الجار', 'admin_b', del(`${B}/${id.bqoff}`, undefined, json), { before: 'update businesses set boutiques_enabled = true' })
  // ── الأصناف ──
  const link = (b, body, more) => post(`${B}/${b}/products`, body, more)
  add('boutique/ربطُ أصناف', 'admin_a', link(id.bq1, { product_ids: [id.rose, String(id.loose), id.piece] }), { before: on })
  add('boutique/نزعُ أصناف', 'admin_a', link(id.bq1, { product_ids: [id.piece, id.rose, id.piece2], detach: true }), { before: on })
  add('boutique/ربطُ ما لغيره', 'admin_a', link(id.bq1, { product_ids: [id.rose, id.piece2, id.piecev] }, json), { before: on })
  add('boutique/ربطُ ما لغيره بالإنجليزيّة', 'admin_a', link(id.bq1, { product_ids: [id.piece2] }), { before: [...on, en] })
  add('boutique/ربطٌ بموقوف', 'admin_a', link(id.bqoff, { product_ids: [id.rose] }), { before: on })
  add('boutique/نزعٌ من موقوف', 'admin_a', link(id.bqoff, { product_ids: [id.rose, id.ribbon], detach: 1 }), { before: [...on, `update products set boutique_id = ${id.bqoff} where id = ${id.rose}`] })
  add('boutique/ربطُ صنف الجار', 'admin_a', link(id.bq1, { product_ids: [id.other, id.rose] }, json), { before: on })
  add('boutique/ربطُ محذوف', 'admin_a', link(id.bq1, { product_ids: [id.dead] }, json), { before: on })
  add('boutique/ربطٌ بلا أصناف', 'admin_a', link(id.bq1, { product_ids: [], detach: 'x' }, json), { before: [...on, en] })
  add('boutique/ربطٌ بلا صلاحيّة الأصناف', 'p_boutique', link(id.bq1, { product_ids: [id.rose] }, json), { before: on })
  add('boutique/ربطٌ بلا صلاحيّة القراءة', 'p_adjust', link(id.bq1, { product_ids: [id.rose] }, json), { before: on })
  add('boutique/ربطٌ ببوتيك الجار', 'admin_b', link(id.bq1, { product_ids: [id.other] }, json), { before: 'update businesses set boutiques_enabled = true' })
  add('boutique/ربطان متزامنان لبوتيكين', 'admin_a', { parallel: [link(id.bq1, { product_ids: [id.rose] }), link(id.bq2, { product_ids: [id.rose] })] }, { before: on, statusOnly: true })
  // ── خلف سياسةٍ لم تُعتمد: 404 ولو كُتب تاريخُها ──
  const policy = [...on, ...['boutique_agreed_price', 'boutique_cash_rows'].map((k) => `insert into settings (business_id, key, value) values (1, 'accounting_policy.${k}', '2026-01-01T00:00:00+04:00')`)]
  const agree = post(`${B}/${id.bq1}/agreements`, { product_id: id.piece, price: 1, starts_on: '2026-01-01', reference: 'x' }, json)
  for (const [name, before] of [['كما شُحنت', on], ['ولها تاريخ', policy]]) {
    add(`boutique/سعرٌ متّفقٌ عليه ${name}`, 'admin_a', agree, { before })
    add(`boutique/إنهاءُ سعر ${name}`, 'admin_a', post(`${B}/${id.bq1}/agreements/1/end`, { effective_on: '2026-01-01', reference: 'x' }, json), { before })
    add(`boutique/حركاتُه ${name}`, 'admin_a', get(`${B}/${id.bq1}/movements`, undefined, json), { before })
  }
}

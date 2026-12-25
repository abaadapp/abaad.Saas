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
  // ── الملخّصُ وتفصيلُ الطلب ──
  const note = (n, status, amount, more = {}) => { const m = { order_item_id: 7302, source: "'edit'", ...more }; return `insert into boutique_returns (id, business_id, boutique_id, boutique_settlement_id, order_id, name, rate, unit_price, quantity, gross, amount, returned_at, condition, condition_at, status, ${Object.keys(m).join(', ')}) values (${n}, 1, ${id.bq1}, 7721, 7201, 'x', 12.5, 4, 1, ${amount}, ${amount}, ${day(9)}, 'sellable', ${day(9)}, '${status}', ${Object.values(m).join(', ')})` }
  const recovery = (n, kind, amount) => `insert into boutique_return_recoveries (business_id, boutique_id, boutique_return_id, kind, amount, boutique_settlement_id) values (1, ${id.bq1}, ${n}, '${kind}', ${amount}, ${kind === 'offset' ? 7721 : 'null'})`
  const hold = (amount, more) => { const m = { decided_base: 0, reduced_base: 0, paid_before: false, ...more }; return `insert into boutique_sheet_holds (business_id, boutique_id, boutique_settlement_id, amount, why, opened_at, withheld_at, withheld_amount, ${Object.keys(m).join(', ')}) values (1, ${id.bq1}, 7721, ${amount}, 'x', ${day(9)}, ${day(9)}, ${amount}, ${Object.values(m).join(', ')})` }
  const full = [...many, 'update expenses set amount = 7.5 where id = 7811',
    'update boutique_settlements set lines_count = 2, components_net = 1.25, net = 7.123 where id in (7721, 7722)',
    note(7851, 'reduced', 1.5), note(7852, 'claim', 3), note(7853, 'review', 1), note(7854, 'awaiting', 1), note(7855, 'shop', 2.5, { source: "'quantity'" }), recovery(7852, 'offset', 1.25), recovery(7852, 'cash', 0.5),
    hold(2, { order_item_id: 7302, reduced_base: 0.5 }), hold(0.4, { order_item_id: 7302 }), hold(1, { boutique_component_due_id: 7403 }),
    'insert into boutique_credit_offsets (business_id, boutique_id, credit_id, boutique_settlement_id, amount) values (1, ' + id.bq1 + ', 7404, 7722, 1.25)',
    'update orders set tax = 0.5, coupon_discount = 0.25, redeemed_points = 10, discount = 0.75, total = 41 where id = 7204',
    `insert into boutique_price_agreements (id, business_id, boutique_id, product_id, price, starts_on, ends_on, reference) values (7791, 1, ${id.bq2}, ${id.piece}, 6.5, '2026-01-01', '2026-12-31', 'ع-٩')`, 'update order_items set boutique_price_agreement_id = 7791, addons_total = 1.5 where id = 7307',
    `insert into customer_invoices (id, business_id, customer_id, number, status, total, subtotal, issued_at) values (7742, 1, 7731, 'INV-U', 'صادرة', 8, 8, '2026-03-31')`, `insert into customer_invoice_items (id, customer_invoice_id, product_id, description, quantity, unit_price, line_total) values (7752, 7742, ${id.piece}, 'x', 2, 4, 8)`,
  ]
  const byLine = "insert into settings (business_id, key, value) values (1, 'accounting_policy.boutique_line_rounding', '2026-01-01T00:00:00+04:00')"
  const sums = (...list) => list.map((x) => get(`${S}/summary?period=2026-03${x}`, undefined, json)), three = sums('', `&boutique=${id.bq1}`, `&boutique=${id.bq2}`)
  add('boutique/ملخّص', 'admin_a', [...three, get(`${S}/summary`, undefined, json)], { before: full })
  add('boutique/ملخّصٌ بتقريب كلّ بند', 'admin_a', three, { before: [...full, byLine] })
  add('boutique/ملخّصٌ أُوقفت سياستُه', 'admin_a', three, { before: [...full, byLine, "insert into settings (business_id, key, value) values (null, 'accounting_policy_kill.boutique_line_rounding', '0')"] })
  add('boutique/ملخّصٌ بتاريخ سياسةٍ فاسد', 'admin_a', three, { before: [...full, byLine.replace('01-01T', '02-30T')] })
  add('boutique/ملخّصٌ والقطعُ محسوبة', 'admin_a', three, { before: [...full, 'update businesses set boutique_components_enabled = true where id = 1', "delete from settings where business_id = 1 and key = 'vat_enabled'", "insert into settings (business_id, key, value) values (1, 'vat_enabled', '0')"] })
  add('boutique/ملخّصُ متجرٍ آخر', 'admin_b', three, { before: [...full, 'update businesses set boutiques_enabled = true'] })
  add('boutique/ملخّصٌ بلا قراءة المال', 'p_boutique', three, { before: [...full, grant('p_boutique', ['products', 'boutique.view'])] })
  const details = [7201, 7202, 7203, 7204, 7205, 7206, 999999].map((n) => get(`${S}/orders/${n}`, undefined, json))
  add('boutique/تفصيلُ طلب', 'admin_a', details, { before: full })
  add('boutique/تفصيلُ طلبٍ لمن لا يفتح الطلبات', 'p_boutique', details, { before: [...full, en] })
  add('boutique/تفصيلُ طلبٍ بضريبةٍ مضافة', 'admin_a', [details[3], details[0]], { before: [...full, 'update orders set tax = 1.25, delivery_fee = 2, discount = 0, total = 52.527 where id = 7204'] })
  add('boutique/تفصيلُ طلبٍ ضريبتُه في السعر', 'admin_a', details[3], { before: [...full, 'update orders set tax = 1.25, delivery_fee = 2, discount = 0.75, total = 50.527 where id = 7204'] })
  add('boutique/تفصيلُ طلب متجرٍ آخر', 'admin_b', details[0], { before: [...full, 'update businesses set boutiques_enabled = true'] })
  // ── الصفحة والتسوية والسداد والمرتجعات ──
  const shows = (...list) => list.map((x) => get(`${B}/${x}`))
  add('boutique/صفحتُه', 'admin_a', shows(`${id.bq1}?period=2026-03`, `${id.bq2}?period=2026-03&q=وردة`, `${id.bqoff}`, `${id.bq1}?period=2026-04&q=%25`, 999999), { before: [...full.filter((x) => !x.includes('boutique_sheet_holds')), sheet(7724), sheet(7725), "update boutique_settlements set period = case id when 7724 then '2026-02' else '2025-12' end where id in (7724, 7725)"] })
  add('boutique/صفحتُه بتقريب كلّ بند', 'admin_a', shows(`${id.bq1}?period=2026-03`, `${id.bq2}?period=2026-03`), { before: [...full.filter((x) => !x.includes('boutique_sheet_holds')), byLine, en] })
  add('boutique/صفحتُه بلا المال', 'p_boutique', shows(`${id.bq1}?period=2026-03`), { before: [...many, grant('p_boutique', ['products', 'boutique.view'])] })
  add('boutique/صفحةُ بوتيك الجار', 'admin_b', shows(id.bq1), { before: [...many, 'update businesses set boutiques_enabled = true'] })
  const calm = full.filter((x) => !x.includes('boutique_sheet_holds')), act = (b, path, body, more) => post(`${B}/${b}/${path}`, body, more), month = { period: '2026-03' }
  const branched = [...calm, `update orders set branch_id = ${id.b1} where id < 7203`, `update orders set branch_id = ${id.b2} where id >= 7203`], closed = "insert into settings (business_id, key, value) values (1, 'books_closed_through', '2026-06-30')"
  add('boutique/تسوية', 'admin_a', [act(id.bq1, 'settle', month), act(id.bq1, 'settle', month)], { before: calm })
  add('boutique/تسويةٌ على فرعين', 'admin_a', act(id.bq1, 'settle', month), { before: [...branched, en] })
  const split = [...branched, 'delete from boutique_invoice_returns', 'delete from boutique_invoice_lines', `update order_items set boutique_id = ${id.bq1} where id = 7306`, `update orders set payment_status = 'مدفوع' where id = 7203`]
  add('boutique/تسويةٌ موزَّعة على فرعين', 'admin_a', act(id.bq1, 'settle', month), { before: split })
  add('boutique/تسويةٌ موزَّعة بتقريب كلّ بند', 'admin_a', act(id.bq1, 'settle', month), { before: [...split, byLine] })
  const collected = [...branched, "insert into customer_payments (id, business_id, customer_id, number, amount, occurred_at) values (7821, 1, 7731, 'P-1', 10, '2026-03-05')", 'insert into customer_payment_allocations (customer_payment_id, customer_invoice_id, amount) values (7821, 7741, 10)', `update boutique_invoice_lines set collected_at = ${day(8)}, branch_id = ${id.b2} where voided_at is null and returned_quantity < quantity`, 'update boutique_invoice_lines set agreed_price = 4.5 where id = 7765']
  for (const [name, more] of [['', []], [' بتقريب كلّ بند', [byLine]]]) {
    add(`boutique/فواتيرُه محصَّلة: الملخّصُ والصفحة${name}`, 'admin_a', [...three, ...shows(`${id.bq2}?period=2026-03`)], { before: [...collected, ...more] })
    add(`boutique/فواتيرُه محصَّلة: التسوية${name}`, 'admin_a', [act(id.bq2, 'settle', month), act(id.bq1, 'settle', month)], { before: [...collected, ...more] })
  }
  // بيستان نصفيّتان: عمولةُ كلّ فرعٍ تُجبر وحدها فيخالف مجموعُها عمولةَ الورقة
  add('boutique/تسويةٌ موزَّعة بفرق تقريب', 'admin_a', act(id.bq1, 'settle', month), { before: [...split, 'delete from boutique_return_nettings', 'delete from boutique_component_dues', 'delete from boutique_returns', `delete from order_items where id not in (7301, 7306)`, "update order_items set name = 'صنفٌ واحد', price = 0.004, quantity = 1, total = case when id = 7301 then 0.012 else 0.004 end, boutique_rate = 12.5"] })
  add('boutique/تسويةٌ على فرعٍ واحد', 'admin_a', act(id.bq2, 'settle', month), { before: branched })
  add('boutique/تسويةٌ بتقريب كلّ بند', 'admin_a', act(id.bq1, 'settle', month), { before: [...branched, byLine] })
  add('boutique/تسويةٌ ودفاترُه مقفلة', 'admin_a', act(id.bq1, 'settle', month), { before: [...calm, closed] })
  add('boutique/تسويةُ شهرٍ لم يكتمل', 'admin_a', act(id.bq1, 'settle', {}), { before: [...calm, 'update orders set ordered_at = date_trunc(\'month\', now()) where id = 7201'] })
  add('boutique/تسويةُ قطعٍ وحدها', 'admin_a', act(id.bq1, 'settle', month), { before: [...calm, 'delete from boutique_return_nettings', 'delete from boutique_returns', 'delete from order_items where id <> 7310', 'delete from boutique_invoice_lines'] })
  add('boutique/تسويةٌ بلا بيع', 'admin_a', [act(id.bqoff, 'settle', month), act(id.bq1, 'settle', { period: '2020-01' })], { before: calm })
  add('boutique/تسويتان متزامنتان', 'admin_a', { parallel: [act(id.bq1, 'settle', month), act(id.bq1, 'settle', month)] }, { before: calm, anyOrder: true, ignore: ['number', 'reference', 'description', 'memo'] })
  add('boutique/تسويةٌ بلا صلاحيّة', 'p_boutique', act(id.bq1, 'settle', month, json), { before: [...calm, en] })
  add('boutique/تسويةُ بوتيك الجار', 'admin_b', act(id.bq1, 'settle', month, json), { before: [...calm, 'update businesses set boutiques_enabled = true'] })
  const paySheet = (n, method = 'نقدي', more) => act(id.bq1, `settlements/${n}/pay`, { method }, more)
  add('boutique/سدادُ القطع', 'admin_a', [paySheet(7722), paySheet(7722)], { before: [...calm, 'update boutique_settlements set components_credit = 1.25, components_net = 4.75 where id = 7722'] })
  add('boutique/سدادُ القطع بنكًا', 'admin_a', paySheet(7722, 'تحويل'), { before: [...calm, en, 'update boutique_settlements set components_credit = 0, components_net = 6 where id = 7722', 'update boutique_component_dues set waits = true where id = 7403'] })
  add('boutique/سدادُ القطع بخطأ', 'admin_a', [paySheet(7722, 'ذهب', json), paySheet(999, 'نقدي', json), paySheet(7721)], { before: calm })
  add('boutique/سدادُ القطع ولا قطع', 'admin_a', act(id.bq2, 'settlements/7722/pay', { method: 'نقدي' }, json), { before: calm })
  add('boutique/سدادُ القطع بلا صلاحيّة', 'p_boutique', paySheet(7722, 'نقدي', json), { before: calm })
  const back = (body, more) => act(id.bq1, 'refund', body, more), credit2 = piece(7406, 7201, 'credit', 'addon', -2.5)
  add('boutique/استردادُ الرصيد كلِّه', 'admin_a', [back({ method: 'نقدي' }), back({ method: 'نقدي' })], { before: [...calm, credit2] })
  add('boutique/استردادُ بعضه', 'admin_a', [back({ method: 'بطاقة', amount: '2.125' }), back({ method: 'شيك', amount: 1 })], { before: [...calm, credit2, en] })
  add('boutique/استردادُ أكثر منه', 'admin_a', [back({ method: 'نقدي', amount: 50 }), back({ method: 'x', amount: 0 }, json)], { before: calm })
  add('boutique/استردادان متزامنان', 'admin_a', { parallel: [back({ method: 'نقدي' }), back({ method: 'نقدي' })] }, { before: calm, anyOrder: true })
  const judge = (n, bearer, more) => act(id.bq1, 'returns/review', { note: n, bearer, why: 'سببٌ مكتوب' }, more)
  const journal = (sheetId, exp) => [`insert into journal_entries (id, business_id, number, entry_date, description, source, sourceable_type, sourceable_id, posted) values (7901, 1, 'JV-900001', '2026-03-31', 'x', 'استحقاق بوتيك', 'App\\Models\\BoutiqueSettlement', ${sheetId}, true)`, `insert into journal_lines (journal_entry_id, account_id, debit, credit) select 7901, id, case when system_key = 'marketing' then 7.5 else 0 end, case when system_key = 'marketing' then 0 else 7.5 end from accounts where business_id = 1 and system_key in ('marketing', 'boutique_payable')`, `update expenses set status = '${exp}', amount = 7.5, branch_id = ${id.b1} where id in (7811, 7812)`]
  const TO = (n) => `update boutique_returns set boutique_settlement_id = ${n}`
  add('boutique/المرتجعُ على البوتيك من ورقةٍ لم تُسدَّد', 'admin_a', [judge(7853, 'boutique'), judge(7853, 'boutique')], { before: [...calm, TO(7722), ...journal(7722, 'غير مدفوع'), `update boutiques set returns_terms_ref = 'بند ٤'`] })
  add('boutique/المرتجعُ على البوتيك وورقتُه مسدَّدة', 'admin_a', judge(7853, 'boutique'), { before: [...calm, TO(7721), ...journal(7721, 'مدفوع')] })
  add('boutique/المرتجعُ على البوتيك بلا قيدٍ سابق', 'admin_a', judge(7853, 'boutique'), { before: [...calm, TO(7722)] })
  add('boutique/المرتجعُ وورقتُه مسدَّدةٌ بلا قيد', 'admin_a', judge(7853, 'boutique'), { before: [...calm, TO(7721), closed, en] })
  add('boutique/المرتجعُ على ورقةٍ بلا مصروف', 'admin_a', judge(7853, 'boutique'), { before: [...calm, TO(7723)] })
  add('boutique/المرتجعُ أكبرُ من باقي الورقة', 'admin_a', judge(7853, 'boutique'), { before: [...calm, TO(7722), ...journal(7722, 'غير مدفوع'), 'update boutique_returns set amount = 9 where id = 7853'] })
  add('boutique/المرتجعُ على المتجر', 'admin_a', judge(7853, 'shop'), { before: [...calm, `update boutique_returns set product_id = ${id.piece}`, `update orders set branch_id = ${id.b1}`] })
  add('boutique/المرتجعُ على المتجر تالفًا', 'admin_a', judge(7853, 'shop'), { before: [...calm, `update boutique_returns set product_id = ${id.piece}, condition = 'damaged'`] })
  add('boutique/المرتجعُ بخطأ', 'admin_a', [judge(7851, 'shop'), judge(99, 'shop', json), judge('x', 'y', json)], { before: calm })
  add('boutique/المرتجعُ بلا صلاحيّة', 'p_boutique', judge(7853, 'shop', json), { before: calm })
  const claims = [...calm, note(7856, 'claim', 2.25), TO(7722), ...journal(7722, 'غير مدفوع')], got = (amount, method = 'نقدي') => act(id.bq1, 'returns/receipt', { amount, method, reference: 'سند ٧' })
  add('boutique/استلامُ مطالبة', 'admin_a', [got('2.5'), got('9'), got('1', 'تحويل')], { before: claims })
  add('boutique/استلامُ مطالبةٍ أكثر منها', 'admin_a', [got('1000.5'), act(id.bq1, 'returns/receipt', {}, json)], { before: [...claims, en] })
  add('boutique/استلامان متزامنان', 'admin_a', { parallel: [got('3.5'), got('3.5')] }, { before: claims, anyOrder: true })
  const less = (n, more) => act(id.bq1, 'returns/offset', { settlement: n }, more)
  add('boutique/خصمُ مطالبةٍ من ورقة', 'admin_a', [less(7722), less(7722)], { before: claims })
  add('boutique/خصمُ مطالبةٍ على متّسعٍ ضيّق', 'admin_a', [less(7722), less(7722)], { before: [...claims, 'update expenses set amount = 4 where id = 7812', "update boutique_return_recoveries set boutique_settlement_id = 7722 where kind = 'offset'", en] })
  add('boutique/خصمُ مطالبةٍ من ورقةٍ مسدَّدة', 'admin_a', [less(7721), less(7723), less(99, json), less('x', json)], { before: claims })
  add('boutique/خصمُ مطالبةٍ بلا صلاحيّة', 'p_boutique', less(7722, json), { before: claims })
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
  add('boutique/تعديلان متزامنان', 'admin_a', { parallel: [put(`${B}/${id.bq1}`, { ...edit, active: false }), put(`${B}/${id.bq1}`, { ...edit, active: false })] }, { before: on, anyOrder: true, statusOnly: true })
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
  add('boutique/ربطان متزامنان لبوتيكين', 'admin_a', { parallel: [link(id.bq1, { product_ids: [id.rose] }), link(id.bq2, { product_ids: [id.rose] })] }, { before: on, anyOrder: true, statusOnly: true })
  // ── خلف سياسةٍ لم تُعتمد: 404 ولو كُتب تاريخُها ──
  const policy = [...on, ...['boutique_agreed_price', 'boutique_cash_rows'].map((k) => `insert into settings (business_id, key, value) values (1, 'accounting_policy.${k}', '2026-01-01T00:00:00+04:00')`)]
  for (const [who, name] of [['admin_a', 'لمالكه'], ['p_boutique', 'لمن لا يملكه']]) add(`boutique/المعلَّقاتُ وفواتيرُ العملاء ${name}`, who, [get(`${S}/invoices/1`, undefined, json), get(`${B}/invoice-review`, undefined, json), ...['pay', 'release', 'review'].map((x) => post(`${B}/${id.bq1}/holds/1/${x}`, { why: 'سبب' }, json))], { before: on })
  const agree = post(`${B}/${id.bq1}/agreements`, { product_id: id.piece, price: 1, starts_on: '2026-01-01', reference: 'x' }, json)
  for (const [name, before] of [['كما شُحنت', on], ['ولها تاريخ', policy]]) {
    add(`boutique/سعرٌ متّفقٌ عليه ${name}`, 'admin_a', agree, { before })
    add(`boutique/إنهاءُ سعر ${name}`, 'admin_a', post(`${B}/${id.bq1}/agreements/1/end`, { effective_on: '2026-01-01', reference: 'x' }, json), { before })
    add(`boutique/حركاتُه ${name}`, 'admin_a', get(`${B}/${id.bq1}/movements`, undefined, json), { before })
  }
}

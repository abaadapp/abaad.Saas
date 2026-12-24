// C14 — ورقةُ البوتيك وقد قُيّد من حصصها يومَ البيع أو مع الفاتورة. السياسةُ (boutique_sale_accrual) مغلقةٌ ولا تُفتح: العلاماتُ تُكتب في القاعدة كما تكتبها هي،
// والورقةُ والمرتجعُ يقرآن العلامةَ لا السياسة. للمتجر 5 ولمتجرٍ عاديّ، بالتقريبين.
export default function ({ id, add, get, post, P }) {
  const B = `${P}/boutiques`, at = (d) => `'2026-03-${String(d).padStart(2, '0')} 10:00:00'`, month = { period: '2026-03' }
  for (const [who, shop, b1, b2, product, name] of [['admin_e', 5, 9, 10, id.five, 'المتجر ٥'], ['admin_a', 1, id.b1, id.b2, id.piece, 'متجرٌ عاديّ']]) {
    const byLine = `insert into settings (business_id, key, value) values (${shop}, 'accounting_policy.boutique_line_rounding', '2026-01-01T00:00:00+04:00')`
    const order = (n, d, branch = b1) => `insert into orders (id, business_id, branch_id, number, status, payment_status, is_held, total, subtotal, ordered_at, channel) values (${n}, ${shop}, ${branch}, 'R-${n}', 'مكتمل', 'مدفوع', false, 30, 30, ${at(d)}, 'pos')`
    const account = (key) => `(select id from accounts where business_id = ${shop} and system_key = '${key}')`
    /** قيدُ حصّة بندٍ يومَ بيعه كما تكتبه السياسة */
    const booked = (entry, o, item, amount, key, more = {}) => { const m = { posted: true, reversed_at: 'null', label: `قطعة ${item}`, ...more }; return [
      `insert into journal_entries (id, business_id, number, entry_date, description, source, sourceable_type, sourceable_id, posted, reversed_at) values (${entry}, ${shop}, 'JV-9${entry}', '2026-03-05', 'x', 'حصة بوتيك يوم البيع', 'App\\Models\\Order', ${o}, ${m.posted}, ${m.reversed_at})`,
      `insert into journal_lines (journal_entry_id, account_id, debit, credit, memo) values (${entry}, ${account(key)}, ${amount}, 0, '${m.label} · oi:${item}'), (${entry}, ${account('boutique_payable')}, 0, ${amount}, null)`] }
    /** ‎accrued‎: ما قُيّد؛ و‎key‎ حسابُه، وبلا حسابٍ لا قيدَ مربوط */
    const sold = (n, o, price, qty = 1, accrued = null, key = null) => [...(key ? booked(n + 200, o, n, accrued, key) : []),
      `insert into order_items (id, order_id, product_id, name, price, quantity, total, boutique_id, boutique_name, boutique_rate, boutique_accrued, boutique_accrual_entry_id) values (${n}, ${o}, ${product}, 'قطعة ${n}', ${price}, ${qty}, ${price} * ${qty}, 7501, 'بوتيك', 12.35, ${accrued}, ${key ? n + 200 : 'null'})`]
    const kind = (k, from = '2026-01-01') => `insert into boutique_classifications (business_id, boutique_id, accrual_class, effective_from, created_at, updated_at) values (${shop}, 7501, '${k}', '${from}', now(), now())`
    const base = [`update businesses set boutiques_enabled = true, boutique_components_enabled = true where id = ${shop}`, `insert into boutiques (id, business_id, name, commission_rate, active, returns_terms_ref) values (7501, ${shop}, 'بوتيك الاستحقاق', 12.35, true, 'بند ٤')`,
      "select setval(pg_get_serial_sequence('boutique_settlements', 'id'), 7700)", order(7601, 3), order(7602, 9), order(7603, 12, b2)]
    const invoice = (n, net, accrued) => [`insert into customer_invoices (id, business_id, customer_id, number, status, total, subtotal, issued_at) values (${n}, ${shop}, 7731, 'INV-${n}', 'صادرة', 10, 10, '2026-03-04')`, `insert into customer_invoice_items (id, customer_invoice_id, description, quantity, unit_price) values (${n + 10}, ${n}, 'x', 2, 5)`,
      `insert into customer_payments (id, business_id, customer_id, number, amount, occurred_at) values (${n + 20}, ${shop}, 7731, 'P-${n}', 10, '2026-03-05')`, `insert into customer_payment_allocations (customer_payment_id, customer_invoice_id, amount) values (${n + 20}, ${n}, 10)`,
      `insert into boutique_invoice_lines (id, business_id, branch_id, boutique_id, boutique_name, customer_invoice_id, customer_invoice_item_id, name, quantity, unit_price, gross, rule, base, rate, commission, net, issued_at, collected_at, accrued_on) values (${n + 30}, ${shop}, ${b1}, 7501, 'بوتيك', ${n}, ${n + 10}, 'سطر', 2, 5, 10, 'gross', 10, 12.35, ${(10 - net).toFixed(3)}, ${net}, ${at(4)}, ${at(5)}, ${accrued ? "'2026-03-04'" : 'null'})`]
    const customer = `insert into customers (id, business_id, name) values (7731, ${shop}, 'شركة')`
    const settle = (body = month) => post(`${B}/7501/settle`, body), page = get(`${B}/7501?period=2026-03`), S = (n, steps, before, more) => { for (const [r, x] of [['', []], [' بتقريب كلّ بند', [byLine]]]) add(`accrual/${name}: ${n}${r}`, who, steps, { before: [...base, ...x, ...before.flat()], ...more }) }

    S('كلُّها مقيَّدة', [settle(), page], [sold(7611, 7601, 1.115, 1, 0.977, 'boutique_shares'), sold(7612, 7602, 3.345, 1, 2.932, 'boutique_shares')])
    S('بعضُها مقيَّد وفرقُ تقريب', [settle(), page], [sold(7611, 7601, 1.115, 1, 0.977, 'boutique_shares'), sold(7612, 7601, 1.115), sold(7613, 7602, 1.115), sold(7614, 7602, 3.345, 1, 2.932, 'boutique_shares'), sold(7615, 7602, 2.225, 3)])
    S('فرقُ التقريب موجب', settle(), [sold(7611, 7601, 1.115, 1, 0.975, 'boutique_shares'), sold(7612, 7602, 3.345)]); S('فرقُ التقريب سالب', settle(), [sold(7611, 7601, 1.115, 1, 0.980, 'boutique_shares'), sold(7612, 7602, 3.345)])
    S('حسابُ الأصيل من قيده', settle(), [sold(7611, 7601, 1.115, 1, 0.970, 'consigned_cogs'), sold(7612, 7602, 3.345)])
    for (const [n, x] of [['أصيل', [kind('principal')]], ['وكيل', [kind('agent')]], ['بلا تصنيف', []], ['تصنيفٌ لم يحن', [kind('agent'), kind('principal', '2099-01-01')]], ['تبدّل في يومه', [kind('agent'), kind('principal')]], ['أصيلٌ يبيع باسمه', [kind('principal'), "update boutiques set sold_in_name = 'boutique' where id = 7501"]]]) S(`مقيَّدٌ بلا قيدٍ مربوط: ${n}`, settle(), [...x, sold(7611, 7601, 1.115, 1, 0.970), sold(7612, 7602, 3.345)])
    S('قُيّد أكثرُ من حصّته', settle(), [sold(7611, 7601, 1.115, 1, 5, 'boutique_shares')]); S('قُيّد أكثرُ من الورقة ومعه قديم', settle(), [sold(7611, 7601, 1.115, 1, 9, 'boutique_shares'), sold(7612, 7602, 3.345)])
    S('فاتورةٌ مقيَّدة وحدها', [settle(), page], [customer, invoice(7741, 8.765, true)]); S('فاتورةٌ مقيَّدة وأخرى لا', settle(), [customer, invoice(7741, 8.765, true), invoice(7841, 4.321, false)]); S('فاتورةٌ مقيَّدة وبندٌ لا', settle(), [customer, invoice(7741, 8.765, true), sold(7612, 7602, 3.345)])
    S('فاتورتان وبندان وكلٌّ بحاله', [settle(), page], [customer, invoice(7741, 8.765, true), invoice(7841, 4.321, false), sold(7611, 7601, 1.115, 1, 0.977, 'boutique_shares'), sold(7612, 7602, 3.345)])
    S('على فرعين', settle(), [sold(7611, 7601, 1.115, 1, 0.977, 'boutique_shares'), sold(7612, 7603, 3.345), sold(7613, 7603, 2.225, 3, 5.851, 'boutique_shares')])
    S('ومنها قطعةٌ رُدّت قبلها', settle(), [sold(7611, 7601, 2.225, 3, 5.851, 'boutique_shares'), sold(7612, 7602, 2.225, 3), customer, invoice(7741, 8.765, false).slice(0, 2), `insert into customer_credit_notes (id, business_id, customer_invoice_id, number, amount, issued_at) values (7861, ${shop}, 7741, 'CN-1', 1, '2026-03-05')`, ...[[7611, 7601], [7612, 7602]].map(([i, o]) => `insert into boutique_return_nettings (business_id, boutique_id, order_id, order_item_id, customer_credit_note_id, quantity, gross, name, rate, unit_price, condition, status) values (${shop}, 7501, ${o}, ${i}, 7861, 1, 2.225, 'x', 12.35, 2.225, 'sellable', 'netting')`)])
    S('ودفاترُ مقفلة', settle(), [`insert into settings (business_id, key, value) values (${shop}, 'books_closed_through', '2026-06-30')`, sold(7611, 7601, 1.115, 1, 0.977, 'boutique_shares'), sold(7612, 7602, 3.345)])
    S('تسويتان معًا', { parallel: [settle(), settle()] }, [sold(7611, 7601, 1.115, 1, 0.977, 'boutique_shares'), sold(7612, 7602, 3.345)], { anyOrder: true, ignore: ['number', 'reference', 'description', 'memo'] })

    // ── المرتجعُ بعد الورقة: يُردّ إلى الحساب الذي قُيّد به البند
    const note = (item, o = {}) => { const m = { label: `قطعة ${item}`, item, amount: 0.977, ...o }; return `insert into boutique_returns (id, business_id, boutique_id, boutique_settlement_id, order_id, order_item_id, source, name, rate, unit_price, quantity, gross, amount, returned_at, condition, condition_at, status) values (7843, ${shop}, 7501, 7701, 7601, ${m.item}, 'edit', '${m.label}', 12.35, 1.115, 1, 1.115, ${m.amount}, ${at(20)}, 'sellable', ${at(20)}, 'review')` }
    const back = (sql) => [settle(), { ...post(`${B}/7501/returns/review`, { note: 7843, bearer: 'boutique', why: 'سببٌ مكتوب' }), sql: [sql].flat().join('; ') }, page], pair = [sold(7611, 7601, 1.115, 1, 0.977, 'consigned_cogs'), sold(7612, 7601, 3.345)]
    S('مرتجعُ بندٍ قُيّد يومَ بيعه', back(note(7611)), pair); S('مرتجعُ بندٍ لم يُقيَّد في طلبٍ فيه مقيَّد', back(note(7612)), pair); S('مرتجعٌ والورقةُ مسدَّدة', back([note(7611), "update expenses set status = 'مدفوع' where id = (select expense_id from boutique_settlements where id = 7701)"]), pair)
    S('مرتجعٌ بلا بندٍ يُعرف باسمه', back(note(7611, { item: 'null' })), pair); S('مرتجعٌ بلا بندٍ ولا اسمٍ يطابق', back(note(7611, { item: 'null', label: 'قطعة 76' })), pair)
    S('مرتجعٌ وقيدُ بنده عُكس', back([note(7611), "update journal_entries set reversed_at = '2026-03-25 10:00:00' where id = 7811"]), pair); S('مرتجعٌ وقيدُ بنده غيرُ مرحَّل', back([note(7611), 'update journal_entries set posted = false where id = 7811']), pair)
    S('مرتجعٌ أكبرُ من باقي الورقة', back(note(7611, { amount: 50 })), pair)
    S('مرتجعٌ على ورقةٍ كلُّها مقيَّدة', back(note(7611)), [sold(7611, 7601, 1.115, 1, 0.977, 'boutique_shares')])
    // ورقةٌ لا قيدَ لها وحصّتُها مقيَّدة: دَينٌ قائم يُخصم منه
    S('خصمُ مطالبةٍ من ورقةٍ مقيَّدةٍ يومَ البيع', [settle(), { ...post(`${B}/7501/returns/offset`, { settlement: 7701 }), sql: note(7611).replace("'review')", "'claim')") }, page], [sold(7611, 7601, 1.115, 1, 0.977, 'boutique_shares'), sold(7612, 7601, 3.345, 1, 2.932, 'boutique_shares')])
  }
}

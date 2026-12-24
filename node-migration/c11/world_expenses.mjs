// C11 — بذرةُ المصروفات، بعد بذرة المشتريات (world.mjs): ما له قيدٌ بمسارات Laravel، وما لا قيدَ له (صفُّ راتبٍ، ورقةُ بوتيكٍ لم تُسدَّد وما عُلّق منها) في جدوله
export async function expenses({ id, put, q, laravel, last, scalar, T, pdf, at }) {
  const add = async (name, who, body, files) => { await laravel(who, 'POST', '/admin/expenses', { method: 'نقدي', status: 'مدفوع', ...body }, files); id[name] = Number(await last('expenses')) }
  const five = new Date(Date.parse(T.today) + 5 * 864e5).toISOString().slice(0, 10), eight = new Date(Date.parse(T.today) + 8 * 864e5).toISOString().slice(0, 10)
  for (const [b, name, key] of [[1, 'إيجار', 'rent'], [1, 'كهرباء', 'utilities'], [1, 'قرطاسية', null], [5, 'إيجار', 'rent']]) await put('expense_types', { business_id: b, name, account_key: key, description: key ? 'شهريّ' : null, created_at: at, updated_at: at })
  id.type_a = Number(await scalar("select id from expense_types where business_id = 1 and name = 'إيجار'")); id.type_free = Number(await scalar("select id from expense_types where business_id = 1 and name = 'قرطاسية'")); id.type_b = Number(await scalar('select min(id) from expense_types where business_id = 2'))
  await add('x_paid', 'admin_a', { type: 'إيجار', amount: '120.505', spent_at: T.today, description: 'إيجار المحلّ' })
  await add('x_branch', 'admin_a', { type: 'كهرباء', amount: '33.333', spent_at: T.this1, method: 'تحويل بنكي', scope: 'branch', branch_id: 2 }, { attachment: pdf })
  await add('x_split', 'admin_a', { type: 'قرطاسية', amount: '10', spent_at: T.today, scope: 'split', allocations: [{ branch_id: 2, amount: '3.333' }, { branch_id: 1, amount: '6.667' }] })
  await add('x_prev', 'admin_a', { type: 'إيجار', amount: '80', spent_at: T.prev15, scope: 'branch', branch_id: 1 })
  await add('x_old', 'admin_a', { type: 'نوعٌ بلا صفّ', amount: '5.005', spent_at: T.old })
  await add('x_late', 'admin_a', { type: 'كهرباء', amount: '14.200', status: 'غير مدفوع', due_date: T.yesterday })
  await add('x_soon', 'admin_a', { type: 'كهرباء', amount: '7', status: 'غير مدفوع', due_date: five, spent_at: T.prev28, description: 'فاتورة 100%' })
  await add('x_today', 'admin_a', { type: 'إيجار', amount: '1', status: 'غير مدفوع', due_date: T.today }); await add('x_far', 'admin_a', { type: 'إيجار', amount: '2', status: 'غير مدفوع', due_date: eight })
  await add('x_gone', 'admin_a', { type: 'إيجار', amount: '9.990' }); await laravel('admin_a', 'DELETE', `/admin/expenses/${id.x_gone}`)
  await add('x_gone_due', 'admin_a', { type: 'إيجار', amount: '4', status: 'غير مدفوع' }, { attachment: pdf }); await laravel('admin_a', 'DELETE', `/admin/expenses/${id.x_gone_due}`)
  id.x_loss = await put('expenses', { business_id: 1, type: 'هالك مخزون', amount: '1.234', method: 'قيد داخلي', reference: 'EXP-1900', spent_at: T.today, created_at: at, updated_at: at })
  await add('x_b', 'admin_b', { type: 'إيجار', amount: '45.5', spent_at: T.prev5, scope: 'branch', branch_id: 3 }); await add('x_b_due', 'admin_b', { type: 'قرطاسية', amount: '6', status: 'غير مدفوع', due_date: T.yesterday })
  await add('x_e', 'admin_e', { type: 'إيجار', amount: '60', spent_at: T.today }); await add('x_e_due', 'admin_e', { type: 'إيجار', amount: '11.110', status: 'غير مدفوع', due_date: five })

  // رواتب: مسيرةٌ معتمدةٌ صُرف بعضُها، ومسودّةٌ، ومتوقَّعٌ بلا مسيرة
  const month = T.this1.slice(0, 7), run = (number, status, n) => put('payroll_runs', { business_id: 1, number, period: [T.this1, T.prev5.slice(0, 7) + '-01'][n], status, created_at: at, updated_at: at })
  id.run_ok = await run('PAY-1', 'معتمدة', 0); id.run_draft = await run('PAY-2', 'مسودة', 1)
  const wage = (name, key, row) => put('expenses', { business_id: 1, type: 'رواتب', method: 'نقدي', status: 'غير مدفوع', employee_name: name, payroll_key: key, payroll_period: T.this1, spent_at: T.this1, reference: 'EXP-19' + key.length, created_at: at, updated_at: at, ...row })
  id.x_wage = await wage('سالم', `1:1:${month}`, { amount: '300', payroll_paid: '120.5', payroll_basic: '280', payroll_allowances: '30', payroll_deductions: '10', payroll_run_id: id.run_ok })
  await wage('خالد', `1:22:${month}`, { amount: '250.005', payroll_paid: '250.005', status: 'مدفوع', payroll_basic: '250.005', payroll_run_id: id.run_draft, spent_at: T.prev28 }); await wage('متوقَّع', `1:333:${month}`, { amount: '99', payroll_period: null })

  // ورقتا بوتيك لم تُسدَّدا: إحداهما خفّضها مرتجعٌ وخصمٌ وعُلّق بعضُها، والأخرى كما صدرت
  id.boutique_a = await put('boutiques', { business_id: 1, name: 'بوتيك ليلى', created_at: at, updated_at: at })
  const sheet = async (key, number, amount, bid = 1, boutique = id.boutique_a) => {
    id['x_' + key] = await put('expenses', { business_id: bid, type: 'تسوية بوتيكات', amount, method: 'نقدي', status: 'غير مدفوع', reference: 'EXP-' + number, description: 'تسوية ' + number, spent_at: T.today, created_at: at, updated_at: at })
    id[key] = await put('boutique_settlements', { business_id: bid, boutique_id: boutique, number, period: T.prev5.slice(0, 7), gross: amount, net: amount, lines_count: 1, expense_id: id['x_' + key], issued_at: at, created_at: at, updated_at: at })
  }
  await sheet('sheet', 'BS-1', '50'); await sheet('sheet_plain', 'BS-2', '20.250'); await sheet('sheet_full', 'BS-3', '8')
  id.customer_a = await put('customers', { business_id: 1, name: 'عميل البوتيك', phone: '95000001', created_at: at, updated_at: at })
  const order = Number(await scalar('select min(id) from orders where business_id = 1')), item = Number(await scalar('select min(id) from order_items where order_id = $1', [order]))
  const invoice = (number, status, total) => put('customer_invoices', { business_id: 1, customer_id: id.customer_a, number, status, total, issued_at: T.today, created_at: at, updated_at: at })
  const [owed, free] = [await invoice('INV-H1', 'صادرة', '30'), await invoice('INV-H2', 'صادرة', '0')]
  const back = (sheetId, status, amount) => put('boutique_returns', { business_id: 1, boutique_id: id.boutique_a, boutique_settlement_id: sheetId, order_id: order, order_item_id: item, source: 'order_edit', name: 'قطعة', rate: '10', unit_price: '5', quantity: 1, gross: '5', amount, returned_at: at, condition: 'pending', status, created_at: at, updated_at: at })
  id.back = await back(id.sheet, 'reduced', '4.125'); await back(id.sheet_plain, 'awaiting', '1.5')
  await put('boutique_return_recoveries', { business_id: 1, boutique_id: id.boutique_a, boutique_return_id: id.back, boutique_settlement_id: id.sheet, kind: 'offset', amount: '2.005', created_at: at, updated_at: at })
  const piece = await put('customer_invoice_items', { customer_invoice_id: owed, description: 'بند', created_at: at, updated_at: at })
  const line = await put('boutique_invoice_lines', { business_id: 1, boutique_id: id.boutique_a, boutique_settlement_id: id.sheet, customer_invoice_id: owed, boutique_name: 'بوتيك ليلى', customer_invoice_item_id: piece, name: 'بند', quantity: 1, unit_price: '15', gross: '15', rule: 'rate', base: '15', rate: '10', commission: '1.5', net: '13.5', issued_at: at, created_at: at, updated_at: at })
  let n = 0; const hold = (sheetId, amount, row) => put('boutique_sheet_holds', { business_id: 1, boutique_id: id.boutique_a, boutique_settlement_id: sheetId, amount, why: 'أُلغي التحصيل', opened_at: at, live_key: 'k' + ++n, created_at: at, updated_at: at, ...row })
  await hold(id.sheet, '12.5', { boutique_invoice_line_id: line, customer_invoice_id: owed }); await hold(id.sheet, '6', { customer_invoice_id: owed, order_item_id: item, decided_base: '1' }); await hold(id.sheet, '9', { customer_invoice_id: free, order_item_id: item }); await hold(id.sheet, '1.250', { customer_invoice_id: owed, boutique_invoice_line_id: line, order_item_id: item, decided_base: '0.5' })
  await hold(id.sheet, '2', { boutique_invoice_line_id: line, customer_invoice_id: owed, paid_before: true }); await hold(id.sheet, '2', { boutique_invoice_line_id: line, customer_invoice_id: owed, live_key: null }); await hold(id.sheet, '2', { boutique_invoice_line_id: line, customer_invoice_id: owed, withheld_at: at }); await hold(id.sheet, '2', { boutique_invoice_line_id: line, customer_invoice_id: owed, closed_at: at })
  await hold(id.sheet_full, '8', { boutique_invoice_line_id: line, customer_invoice_id: owed })
}

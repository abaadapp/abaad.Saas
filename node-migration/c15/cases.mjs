// C15 — الحالات: كلُّ مستندٍ في القاعدة × لغتين، وفوقه خياراتُ القالب
export async function cases(db) {
  const out = [], NOW = '2026-12-23 14:30:15', rows = async (q) => (await db.query(q)).rows
  const add = (c) => { for (const locale of ['ar', 'en']) out.push({ now: NOW, ...c, locale, name: `${c.op}/${c.name ?? c.id}/${locale}` }) }
  for (const [op, table, extra = ''] of [['sale', 'orders'], ['thermal', 'orders'], ['delivery', 'orders'], ['delivery_strip', 'orders'], ['invoice', 'customer_invoices'], ['purchase', 'purchase_orders'], ['grn', 'goods_receipt_notes'], ['supplier_invoice', 'supplier_invoices'], ['credit_note', 'customer_credit_notes'], ['debit_note', 'customer_debit_notes'], ['customer_receipt', 'customer_payments'], ['quotation', 'quotations']])
    for (const r of await rows(`select id, business_id from ${table} ${extra} order by id desc limit 40`)) add({ op, id: Number(r.id), bid: Number(r.business_id) })
  for (const bid of [1, 2]) for (const type of ['sale', 'customer_invoice', 'delivery', 'purchase', 'grn', 'supplier_invoice', 'credit_note', 'customer_receipt', 'quotation']) { add({ op: 'preview', type, bid, name: `${type}-${bid}` }); if (type === 'sale') add({ op: 'preview', type, bid, thermal: true, name: `thermal-${bid}` }) }
  // ── أفعالُ المتحكّمات: الفعلُ كاملًا بصاحبه (الردُّ والورقةُ وما كُتب)
  const REQ = { $req: 1 }, uid = Object.fromEntries((await rows('select id, email from users')).map((u) => [u.email.split('@')[0], Number(u.id)]))
  const act = (c, m, args, x = {}) => add({ op: 'act', c, m, args, user: uid.admin_a, ...x, name: `${c.split('\\').pop()}.${m}(${args.map((a) => (a?.$req ? 'req' : JSON.stringify(a))).join(',')})${x.query ? JSON.stringify(x.query) : ''}${x.tag ?? ''}` })
  const ids = async (q) => (await rows(q)).map((r) => Object.values(r)[0]).map((v) => (/^\d+$/.test(v) ? Number(v) : v))
  const P = 'PdfController', A = (n) => 'Admin\\' + n, S = (n) => 'SuperAdmin\\' + n
  const last = 'where business_id = 1 order by id desc'
  for (const n of [...await ids(`select number from orders where number like 'C15-%' order by id`), ...await ids(`select number from orders ${last} offset 10 limit 6`)]) {
    act(P, 'orderReceipt', [n]); act(P, 'orderThermal', [n]); act(P, 'taxInvoice', [n]); act(A('DocumentPrintController'), 'delivery', [n]); act(A('DocumentPrintController'), 'deliveryThermal', [n]); act('Pos\\PosController', 'receiptPaper', [n])
    if (/^C15/.test(n)) for (const m of ['receipt', 'sheet', 'deliveryNote', 'deliveryNoteThermal']) act(A('PreparationController'), m, [n])
  }
  for (const [c, m, q] of [[A('DocumentPrintController'), 'purchase', `select id from purchase_orders ${last} limit 6`], [A('DocumentPrintController'), 'supplierInvoice', `select id from supplier_invoices ${last} limit 6`], [A('DocumentPrintController'), 'grn', `select id from goods_receipt_notes ${last} limit 6`], [A('DocumentPrintController'), 'creditNote', `select id from customer_credit_notes ${last} limit 6`], [A('DocumentPrintController'), 'debitNote', `select id from customer_debit_notes ${last} limit 6`], [A('DocumentPrintController'), 'customerReceipt', `select id from customer_payments ${last} limit 8`], [A('QuotationController'), 'pdf', `select id from quotations ${last}`], [A('DeliveryNoteController'), 'pdf', `select id from delivery_notes ${last}`], [P, 'customerInvoice', `select id from customer_invoices ${last} limit 14`], [P, 'customerStatement', `(select id from customers ${last} limit 4) union (select customer_id from orders where business_id = 1 and customer_id is not null order by 1 limit 6)`], [P, 'customerAccountStatement', `(select id from customers ${last} limit 3) union (select customer_id from customer_invoices where business_id = 1 order by 1 limit 6)`]])
    for (const id of await ids(q)) act(c, m, m === 'customerAccountStatement' ? [REQ, id] : [id])
  for (const id of await ids('select id from customer_invoice_preparations order by id')) for (const m of ['invoiceSheet', 'invoiceInternal', 'invoiceDeliveryNote']) act(A('PreparationController'), m, [id])
  for (const q of [{}, { range: 'month' }, { range: 'all' }, { from: '2026-01-01', to: '2026-06-30' }]) {
    for (const m of ['salesReport', 'financeReport', 'ordersReport', 'productsReport', 'inventoryReport', 'expensesReport']) act(P, m, [], { query: q })
    act(A('SalesRegisterController'), 'pdf', [REQ], { query: q })
  }
  for (const [c, m, a] of [[A('CustomerImportExportController'), 'exportPdf', []], [A('ProductImportExportController'), 'exportPdf', []], [A('SupplierExportController'), 'pdf', []]]) for (const user of [uid.admin_a, uid.admin_b]) act(c, m, a, { user, tag: '#' + user })
  // متجرٌ آخر لا يبلغ الورقة، ومتجرٌ بلا بيانات
  for (const m of ['orderReceipt', 'orderThermal', 'taxInvoice']) act(P, m, ['C15-0001'], { user: uid.admin_b, tag: '#b' })
  act(P, 'customerInvoice', [(await ids(`select id from customer_invoices ${last} limit 1`))[0]], { user: uid.admin_b, tag: '#b' })
  // المنصّة
  const sup = { user: uid.super }
  for (const [m, q] of [['platformReport', {}], ['businessesReport', {}], ['businessesReport', { q: 'متجر' }], ['invoicesReport', {}]]) act(P, m, [], { ...sup, query: q })
  for (const n of await ids('select number from invoices order by id desc limit 12')) act(P, 'platformInvoice', [n], sup)
  for (const id of await ids('select id from platform_documents order by id')) act(S('DocumentController'), 'pdf', [id], sup)
  for (const id of await ids('select id from platform_document_templates order by id')) act(S('DocumentTemplateController'), 'previewPdf', [id], sup)
  act(S('DocumentTemplateController'), 'termsBook', [REQ], sup)
  for (const r of await rows('select id, signup_request_id from signup_request_documents order by id')) for (const q of [{}, { download: '1' }]) act(S('SignupRequestController'), 'pdf', [REQ, Number(r.signup_request_id), Number(r.id)], { ...sup, query: q })
  for (const id of await ids('select distinct business_id from invoices where business_id is not null')) act(S('SubscriptionFileController'), 'invoice', [REQ, id], sup)
  return out
}

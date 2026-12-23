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
  // رمزٌ وكوكي يُكتبان في الصفّ داخل المعاملة نفسها على الطرفين
  const H = (t) => `encode(sha256('${t}'::bytea), 'hex')`
  for (const d of await rows('select id, kind, status from platform_documents order by id')) for (const [tag, ck, extra] of [['held', 'copy-key', ''], ['stranger', 'x', ''], ['old', 'copy-key', ", signed_at = '2026-10-01'"]])
    act('ContractSigningController', 'pdf', [REQ, 'tok15'], { user: null, tag: `#${d.id}${tag}`, cookies: { abaad_signed_copy: ck }, sql: [`update platform_documents set copy_key_hash = ${H('copy-key')}, ${d.kind ? `token_hash = ${H('tok15')}` : "token = 'tok15'"}${extra} where id = ${d.id}`] })
  const T48 = 'a1'.repeat(24)
  for (const id of await ids('select id from invoices order by id desc limit 6')) for (const [tag, x] of [['live', "share_expires_at = '2027-01-01', share_revoked_at = null"], ['expired', "share_expires_at = '2026-01-01', share_revoked_at = null"], ['revoked', "share_expires_at = '2027-01-01', share_revoked_at = '2026-12-01'"]]) act('PublicPlatformInvoiceController', 'pdf', [T48], { user: null, tag: `#${id}${tag}`, sql: [`update invoices set status = 'مدفوعة', share_token_enc = 'x', share_token_hash = ${H(T48)}, ${x} where id = ${id}`] })
  act('PublicPlatformInvoiceController', 'pdf', ['short'], { user: null })
  act('PublicSignupQuoteController', 'pdf', ['nope'], { user: null })
  for (const id of await ids('select id from signup_request_documents order by id')) for (const [tag, x] of [['live', "token_expires_at = '2027-01-01'"], ['expired', "token_expires_at = '2026-01-01'"], ['revoked', "token_expires_at = '2027-01-01', token_revoked_at = '2026-12-01'"], ['nopdf', "token_expires_at = '2027-01-01', pdf_path = null"], ['lost', "token_expires_at = '2027-01-01', pdf_path = 'missing.pdf'"]]) act('PublicSignupQuoteController', 'pdf', [T48], { user: null, tag: `#${id}${tag}`, sql: [`update signup_request_documents set token_hash = ${H(T48)}, ${x} where id = ${id}`] })
  for (const r of await rows('select d.id, r.crm_lead_id from signup_request_documents d join signup_requests r on r.id = d.signup_request_id where r.crm_lead_id is not null')) for (const u of ['super', 'psales', 'admin_a']) act(S('CrmSignupDocumentController'), 'pdf', [REQ, Number(r.crm_lead_id), Number(r.id)], { user: uid[u], tag: '#' + u })
  for (const id of await ids('select id from print_jobs order by id')) { act('Pos\\PrintJobController', 'pdf', [id], { cookies: { pos_device: '1|c15-till' } }); act('Pos\\PrintJobController', 'pdf', [id], { tag: '#nodevice' }) }
  for (const model of ['Order', 'CustomerInvoice']) for (const id of await ids(`select id from ${model === 'Order' ? 'orders' : 'customer_invoices'} ${last} limit 6`)) add({ op: 'portal', model, id })
  // التقاريرُ كلُّها: الأرقامُ من C2 والورقةُ من القالب
  for (const r of ['vat', 'payments', 'staff', 'customers', 'finance', 'expenses', 'costs', 'waste', 'profit', 'branches', 'branchesWeekly', 'transfers', 'bank', 'orders', 'addons', 'products', 'inventory', 'purchases', 'suppliers', 'activity', 'stocktake', 'seasons', 'marketing'])
    for (const q of [{}, { range: 'all' }, { from: '2026-03-01', to: '2026-05-31' }]) act(A('ReportDownloadController'), 'pdf', [REQ, r], { query: q })
  await matrix(out, rows, act, add, uid)
  return out
}

const EVIL = [`<script>alert("x")</script> & 'مرحبا' "اقتباس"`, 'سطرٌ أوّل\nسطرٌ ثانٍ', '٠١٢٣ ۰۱۲ و0123', 'Lama حقيبة رقم #A-102 (6)', ' ', '']
const lit = (v) => (v === null ? 'null' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : `'${String(v).replace(/'/g, "''")}'`)
const put = (bid, k, v) => [`delete from settings where business_id ${bid === null ? 'is null' : '= ' + bid} and key = ${lit(k)}`, ...(v === undefined ? [] : [`insert into settings (business_id, key, value, created_at, updated_at) values (${lit(bid)}, ${lit(k)}, ${lit(v)}, now(), now())`])]
const TPL = { delivery: ['show_logo', 'show_branch', 'show_employee', 'show_customer', 'show_datetime', 'show_items_count', 'show_prices', 'show_notes', 'show_signature'], purchase: ['show_logo', 'show_supplier', 'show_branch', 'show_datetime', 'show_items_count', 'show_prices', 'show_notes', 'show_vat_no', 'show_signature'], grn: ['show_logo', 'show_supplier', 'show_branch', 'show_employee', 'show_datetime', 'show_items_count', 'show_prices', 'show_notes', 'show_signature'], supplier_invoice: ['show_logo', 'show_supplier', 'show_datetime', 'show_vat_no', 'show_notes'], credit_note: ['show_logo', 'show_vat_no', 'show_notes'], quotation: ['show_logo', 'show_vat_no', 'show_notes', 'show_signature'], customer_receipt: ['show_logo', 'show_datetime', 'show_vat_no', 'show_notes', 'show_signature'], customer_invoice: ['show_logo', 'show_vat_no', 'show_notes'], sale: ['show_logo', 'show_branch', 'show_employee', 'show_customer', 'show_datetime', 'show_items_count', 'show_vat_no', 'show_qr', 'show_phone', 'show_website', 'show_payment_status'] }
const MODEL = { delivery: 'orders', purchase: 'purchase_orders', grn: 'goods_receipt_notes', supplier_invoice: 'supplier_invoices', credit_note: 'customer_credit_notes', quotation: 'quotations', customer_receipt: 'customer_payments', customer_invoice: 'customer_invoices', sale: 'orders' }
/** كلُّ مقبضٍ مفتوحًا ومغلقًا، والخطوطُ والمقاساتُ والنصوصُ والألوانُ والعملةُ والضريبة */
async function matrix(out, rows, act, add, uid) {
  const pick = async (t) => Number((await rows(`select id from ${t} where business_id = 1 order by ${t === 'orders' ? "(number = 'C15-0001') desc," : ''} id desc limit 1`))[0].id)
  const world = [
    ['قُطع', put(1, 'cr_number').concat(put(1, 'vat_number'), put(1, 'document_cover'), ['update businesses set logo = null where id = 1'])], ['شعارٌ خارجيّ', ["update businesses set logo = 'https://cdn.test/a&b.png' where id = 1"]], ['شعارٌ مفقود', ["update businesses set logo = 'logos/none.png' where id = 1"]], ['غلافٌ data', put(1, 'document_cover', 'data:image/png;base64,AAAA')],
    ['ألوانٌ فاسدة', put(1, 'document_primary', 'red;}').concat(put(1, 'document_accent', '#abc'))], ['ألوانٌ فاتحة', put(1, 'document_primary', '#ffff00').concat(put(1, 'document_accent', '#ffffff'))],
    ['دينار', ["update currencies set code = 'KWD', symbol = 'د.ك' where business_id = 1 and is_base"]], ['دولارٌ قبل', ["update currencies set code = 'USD', symbol = '$' where business_id = 1 and is_base"].concat(put(1, 'currency_position', 'before'), put(1, 'currency_decimals', '2'))], ['بلا عملة', ['delete from currencies where business_id = 1'].concat(put(1, 'currency', 'AED'))],
    ['ضريبة', put(1, 'vat_enabled', '1').concat(put(1, 'vat_rate', '5'))], ['بلا ضريبة', put(1, 'vat_enabled', '0')], ['نشاطٌ فارغ', ["update businesses set type = '', city = '', phone = null, email = null, address = null, name_en = 'Shop <A>' where id = 1"]], ['لغةُ الفاتورة en', put(1, 'invoice_language', 'en')], ['لغةُ الفاتورة ar', put(1, 'invoice_language', 'ar')],
    ['بلا لقطة', ['update orders set document_snapshot = null where business_id = 1', 'update customer_invoices set document_snapshot = null where business_id = 1']], ['اسمُ العرض', put(1, 'invoice_display_name', 'اسمٌ <للعرض>')], ['التصحيح', put(null, 'invoice_corrections_enabled', '1')],
  ]
  for (const [type, fields] of Object.entries(TPL)) {
    const id = await pick(MODEL[type]), base = type === 'sale' ? ['sale', 'thermal'] : type === 'customer_invoice' ? ['invoice'] : type === 'delivery' ? ['delivery', 'delivery_strip'] : [type], key = (f) => (type === 'sale' ? (f === 'paper' ? 'paper' : 'tpl_' + f) : `tpl_${type}_${f}`)
    const opts = [['كلُّها', fields.map((f) => [f, '1'])], ['لا شيء', fields.map((f) => [f, '0'])], ...fields.flatMap((f) => [[f + '=1', [[f, '1']]], [f + '=0', [[f, '0']]]]), ['صغير', [['font', 'صغير']]], ['كبير', [['font', 'كبير']]], ['خطٌّ مجهول', [['font', 'x']]], ['نصوص', [['header', EVIL[0]], ['footer', EVIL[0] + '\n' + EVIL[1]]]], ['فراغ', [['header', ' '], ['footer', '']]]]
    if (type === 'sale') opts.push(['A5', [['paper', 'A5']]], ['58', [['strip', '58mm']]], ['80 قديم', [['paper', '80mm']]], ['58 قديم', [['paper', '58mm']]], ['مجهول', [['paper', 'x'], ['strip', 'y']]], ['نصُّ en', [['header_en', EVIL[0]], ['footer_en', EVIL[1]]]], ['58 كبير بكلّ شيء', [['strip', '58mm'], ['font', 'كبير'], ...fields.map((f) => [f, '1'])]])
    for (const op of base) {
      for (const [n, kv] of opts) add({ op, id, bid: 1, name: `${id}[${n}]`, sql: kv.flatMap(([f, v]) => put(1, key(f), v)) })
      for (const [n, sql] of world) add({ op, id, bid: 1, name: `${id}[${n}]`, sql })
    }
  }
  const inv = await pick('customer_invoices'), ord = await pick('orders')
  for (const [n, sql] of world) { act('PdfController', 'taxInvoice', ['C15-0001'], { tag: `[${n}]`, sql }); act('PdfController', 'customerInvoice', [inv], { tag: `[${n}]`, sql }); for (const m of ['invoiceSheet', 'invoiceInternal', 'invoiceDeliveryNote']) act('Admin\\PreparationController', m, [2], { tag: `[${n}]`, sql }); act('PdfController', 'salesReport', [], { tag: `[${n}]`, sql }) }
  await fuzz(out, rows, add, { ord, inv })
}
/** تشويشٌ محدَّد: أعمدةٌ تُفرَّغ أو تُملأ بغريبٍ في صفّ الورقة وما يتبعه. ما ترفضه القاعدةُ يُترك في الطرفين */
async function fuzz(out, rows, add, { ord, inv }) {
  let seed = 20261223; const R = (n) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n, one = (a) => a[R(a.length)]
  const cols = {}; for (const c of await rows("select table_name t, column_name c, data_type d, is_nullable n from information_schema.columns where table_schema = 'public'")) (cols[c.t] ??= []).push(c)
  const val = (c) => { const v = /char|text/.test(c.d) ? one([...EVIL, 'x', '0', '5']) : /numeric|double/.test(c.d) ? one([0, 0.001, 1.005, 12.345, 9999.999, 1]) : /int/.test(c.d) ? one([0, 1, 2, 40]) : c.d === 'boolean' ? one([true, false]) : /timestamp|date/.test(c.d) ? one(['2026-12-20 09:05:00', '2027-03-01 00:00:00', '2025-01-31 23:59:59']) : null; return c.n === 'YES' && R(3) === 0 ? null : v }
  const SKIP = /^(id|business_id|order_id|customer_invoice_id|.*_hash|token|created_at|updated_at|deleted_at|document_snapshot|supplier_invoice_id|purchase_order_id|quotation_id|goods_receipt_note_id|product_id|branch_id)$/
  const ST = { orders: ['مكتمل', 'ملغي', 'قيد التجهيز', '', 'مؤكد'], customer_invoices: ['مسودة', 'صادرة', 'ملغاة'] }
  const jobs = [['sale', 'orders', 'order_items', 'order_id'], ['thermal', 'orders', 'order_items', 'order_id'], ['delivery', 'orders', 'order_items', 'order_id'], ['delivery_strip', 'orders', 'order_items', 'order_id'], ['invoice', 'customer_invoices', 'customer_invoice_items', 'customer_invoice_id'], ['purchase', 'purchase_orders', 'purchase_order_items', 'purchase_order_id'], ['grn', 'goods_receipt_notes', 'goods_receipt_note_items', 'goods_receipt_note_id'], ['supplier_invoice', 'supplier_invoices', 'suppliers', null], ['credit_note', 'customer_credit_notes', 'customer_invoices', null], ['debit_note', 'customer_debit_notes', 'customer_invoices', null], ['customer_receipt', 'customer_payments', 'customer_payment_allocations', 'customer_payment_id'], ['quotation', 'quotations', 'quotation_items', 'quotation_id']]
  for (const [op, t, child, fk] of jobs) {
    const ids = (await rows(`select id from ${t} where business_id = 1 order by ${t === 'orders' ? "(number like 'C15%') desc," : ''} id desc limit 12`)).map((r) => Number(r.id))
    for (let i = 0; i < 45; i++) {
      const id = one(ids), sql = []
      const upd = (tb, where) => { const cs = cols[tb].filter((c) => !SKIP.test(c.c) && !/json/.test(c.d)); for (let k = 0; k <= R(3); k++) { const c = one(cs); sql.push(`update ${tb} set ${c.c} = ${lit(c.c === 'status' && ST[tb] ? one(ST[tb]) : val(c))} where ${where}`) } }
      upd(t, `id = ${id}`); if (fk && R(2)) upd(child, `${fk} = ${id}`); if (R(4) === 0) upd('businesses', 'id = 1')
      if (R(4) === 0) { const c = one(['font', 'header', 'footer', 'show_logo']); sql.push(...put(1, op === 'sale' || op === 'thermal' ? `tpl_${c}` : `tpl_${op === 'debit_note' ? 'credit_note' : op.replace('_strip', '')}_${c}`, one(['صغير', 'كبير', '0', '1', EVIL[0], '']))) }
      add({ op, id, bid: 1, name: `${id}~${i}`, sql })
    }
  }
}

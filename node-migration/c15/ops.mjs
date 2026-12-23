// C15 — العمليّات نفسها على شيفرة Node (تقابل c15/ops.php)
const G = '../server/app/pdf/generated/classes/'
const load = async (n) => (await import(`${G}${n}.ts`))[n]
await import('../server/app/pdf/generated/models.ts')
const { R, F } = await import('../server/app/pdf/runtime/index.ts')
const [PdfController, DocumentRenderer, DocumentPaper] = await Promise.all(['PdfController', 'DocumentRenderer', 'DocumentPaper'].map(load))
const M = Object.fromEntries(await Promise.all(['Order', 'CustomerInvoice', 'PurchaseOrder', 'GoodsReceiptNote', 'SupplierInvoice', 'CustomerCreditNote', 'CustomerDebitNote', 'CustomerPayment', 'Quotation'].map(async (n) => [n, await load(n)])))
const js = (x) => (x === undefined ? null : R.fromJs(x))
const doc = (type, model, f) => async (v) => { const r = await M[model].query().findOrFail(v.id); return DocumentRenderer.generic(v.bid, type, await DocumentPaper[f](r), js(v.tpl), r) }
export const ops = {
  sale: async (v) => PdfController.saleHtml(v.bid, await M.Order.query().with('items').findOrFail(v.id)),
  thermal: async (v) => PdfController.saleHtml(v.bid, await M.Order.query().with('items.addons').findOrFail(v.id), true),
  invoice: async (v) => PdfController.customerInvoiceHtml(v.bid, await M.CustomerInvoice.query().with('items').findOrFail(v.id)),
  preview: async (v) => DocumentRenderer.preview(v.bid, v.type, js(v.tpl), v.thermal ?? false),
  delivery: doc('delivery', 'Order', 'forDelivery'),
  purchase: doc('purchase', 'PurchaseOrder', 'forPurchase'),
  grn: doc('grn', 'GoodsReceiptNote', 'forGrn'),
  supplier_invoice: doc('supplier_invoice', 'SupplierInvoice', 'forSupplierInvoice'),
  credit_note: doc('credit_note', 'CustomerCreditNote', 'forCreditNote'),
  debit_note: doc('credit_note', 'CustomerDebitNote', 'forDebitNote'),
  customer_receipt: doc('customer_receipt', 'CustomerPayment', 'forCustomerReceipt'),
  quotation: doc('quotation', 'Quotation', 'forQuotation'),
  delivery_strip: async (v) => DocumentRenderer.deliveryStrip(v.bid, await M.Order.query().findOrFail(v.id), v.width ?? 80),
}
export { R, F }

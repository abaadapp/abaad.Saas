/**
 * C15 — كلُّ ورقةٍ باسم مسارها في Laravel: المتحكّمُ المولَّد وفعلُه ووسائطُه. يُستعمل خلف حارس أيّ قسم:
 *
 *   import { paper } from '../pdf/papers.js'
 *   return paper(http, { user, session, query, cookies, c: { bid, locale } })          // اسمُ المسار من الطلب
 *
 * الحارسُ (دخول، متجر، صلاحيّة، باقة، رقمُ النشاط في الرابط) على المنادي؛ والورقةُ وترويساتُها وما تكتبه وختمُ المتجر هنا.
 * والرفضُ يُرمى ‎Abort(status, message)‎ من reports/php.js. وما لا طلبَ له (واتساب، أرشيف): ‎drawOffline‎ في draw.ts.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { perform, type Args, type Reader } from './http.js'

export type Paper = [controller: () => Promise<any>, method: string, args?: Args]
const G = {
  pdf: async () => (await import('./generated/classes/PdfController.js')).PdfController,
  print: async () => (await import('./generated/classes/DocumentPrintController.js')).DocumentPrintController,
  prep: async () => (await import('./generated/classes/PreparationController.js')).PreparationController,
  quote: async () => (await import('./generated/classes/QuotationController.js')).QuotationController,
  delivery: async () => (await import('./generated/classes/DeliveryNoteController.js')).DeliveryNoteController,
  register: async () => (await import('./generated/classes/SalesRegisterController.js')).SalesRegisterController,
  customers: async () => (await import('./generated/classes/CustomerImportExportController.js')).CustomerImportExportController,
  products: async () => (await import('./generated/classes/ProductImportExportController.js')).ProductImportExportController,
  suppliers: async () => (await import('./generated/classes/SupplierExportController.js')).SupplierExportController,
  report: async () => (await import('./generated/classes/ReportDownloadController.js')).ReportDownloadController,
}
const S = {
  file: async () => (await import('./generated/classes/SubscriptionFileController.js')).SubscriptionFileController,
  lead: async () => (await import('./generated/classes/CrmSignupDocumentController.js')).CrmSignupDocumentController,
  template: async () => (await import('./generated/classes/DocumentTemplateController.js')).DocumentTemplateController,
  document: async () => (await import('./generated/classes/DocumentController.js')).DocumentController,
  signup: async () => (await import('./generated/classes/SignupRequestController.js')).SignupRequestController,
  invoice: async () => (await import('./generated/classes/PublicPlatformInvoiceController.js')).PublicPlatformInvoiceController,
  quote: async () => (await import('./generated/classes/PublicSignupQuoteController.js')).PublicSignupQuoteController,
  sign: async () => (await import('./generated/classes/ContractSigningController.js')).ContractSigningController,
}
const id: Args = (c) => [c.params.id]
const number: Args = (c) => [c.params.number]
const req: Args = (_, r) => [r]
const MERCHANT: Record<string, Paper> = {
  'admin.reports.pdf': [G.pdf, 'salesReport'],
  'admin.finance.pdf': [G.pdf, 'financeReport'],
  'admin.orders.exportPdf': [G.pdf, 'ordersReport'],
  'admin.products.exportPdf': [G.pdf, 'productsReport'],
  'admin.inventory.exportPdf': [G.pdf, 'inventoryReport'],
  'admin.expenses.exportPdf': [G.pdf, 'expensesReport'],
  'admin.orders.pdf': [G.pdf, 'orderReceipt', number],
  'admin.orders.receipt': [G.pdf, 'orderThermal', number],
  'admin.orders.taxInvoice': [G.pdf, 'taxInvoice', number],
  'admin.customers.statement': [G.pdf, 'customerStatement', id],
  'admin.customerInvoices.pdf': [G.pdf, 'customerInvoice', id],
  'admin.finance.customerStatement.pdf': [G.pdf, 'customerAccountStatement', (c, r) => [r, c.params.customer]],
  'admin.customerInvoices.creditNotes.pdf': [G.print, 'creditNote', (c) => [c.params.note]],
  'admin.customerInvoices.debitNotes.pdf': [G.print, 'debitNote', (c) => [c.params.note]],
  'admin.customerPayments.pdf': [G.print, 'customerReceipt', id],
  'admin.inventory.receipts.pdf': [G.print, 'grn', id],
  'admin.purchases.pdf': [G.print, 'purchase', id],
  'admin.purchases.invoices.pdf': [G.print, 'supplierInvoice', id],
  'admin.orders.deliveryNote': [G.print, 'delivery', number],
  'admin.orders.deliveryNoteThermal': [G.print, 'deliveryThermal', number],
  'admin.preparation.receipt': [G.prep, 'receipt', number],
  'admin.preparation.sheet': [G.prep, 'sheet', number],
  'admin.preparation.deliveryNote': [G.prep, 'deliveryNote', number],
  'admin.preparation.deliveryNoteThermal': [G.prep, 'deliveryNoteThermal', number],
  'admin.preparation.invoiceSheet': [G.prep, 'invoiceSheet', id],
  'admin.preparation.invoiceInternalPdf': [G.prep, 'invoiceInternal', id],
  'admin.preparation.invoiceDeliveryNote': [G.prep, 'invoiceDeliveryNote', id],
  'admin.quotations.pdf': [G.quote, 'pdf', id],
  'admin.deliveryNotes.pdf': [G.delivery, 'pdf', id],
  'admin.customerInvoices.sales.pdf': [G.register, 'pdf', req],
  'admin.customers.export.pdf': [G.customers, 'exportPdf'],
  'admin.products.export.pdf': [G.products, 'exportPdf'],
  'admin.suppliers.export.pdf': [G.suppliers, 'pdf'],
  'admin.reports.export.pdf': [G.report, 'pdf', (c, r) => [r, c.params.report]],
}
const token: Args = (c) => [c.params.token]
const PLATFORM: Record<string, Paper> = {
  'super-admin.crm.leads.signup-documents.pdf': [S.lead, 'pdf', (c, r) => [r, c.params.id, c.params.doc]],
  'super-admin.service-terms.book': [S.template, 'termsBook', req],
  'super-admin.documents.templates.preview-pdf': [S.template, 'previewPdf', id],
  'super-admin.documents.pdf': [S.document, 'pdf', id],
  'super-admin.businesses.exportPdf': [G.pdf, 'businessesReport'],
  'super-admin.businesses.final-invoice': [S.file, 'invoice', (c, r) => [r, c.params.business]],
  'super-admin.businesses.subscription-file': [S.file, 'full', (c, r) => [r, c.params.business]],
  'super-admin.signup-requests.pdf': [S.signup, 'pdf', (c, r) => [r, c.params.id, c.params.docId]],
  'super-admin.invoices.pdf': [G.pdf, 'platformInvoice', number],
  'super-admin.invoices.exportPdf': [G.pdf, 'invoicesReport'],
  'super-admin.reports.pdf': [G.pdf, 'platformReport'],
}
const SHARED: Record<string, Paper> = {
  'platform-invoice.pdf': [S.invoice, 'pdf', token],
  'signup-quote.pdf': [S.quote, 'pdf', token],
  'documents.sign.pdf': [S.sign, 'pdf', (c, r) => [r, c.params.token]],
}
/** حارسُها في قسمها: الصندوق (C5) وبوّابةُ العملاء (C8) */
const ELSEWHERE: Record<string, Paper> = {
  'pos.receipt.pdf': [G.pdf, 'orderThermal', number],
  'pos.receipt.paper': [async () => (await import('./generated/classes/PosController.js')).PosController, 'receiptPaper', number],
  'pos.printJobs.pdf': [async () => (await import('./generated/classes/PrintJobController.js')).PrintJobController, 'pdf', (c) => [Number(c.params.id)]],
  'my.paper.pdf': [async () => (await import('./generated/classes/RibbonPortalController.js')).RibbonPortalController, 'pdf', (c, r) => [r, c.params.kind, Number(c.params.id)]],
  'my.paper.sheet': [async () => (await import('./generated/classes/RibbonPortalController.js')).RibbonPortalController, 'sheet', (c, r) => [r, c.params.kind, Number(c.params.id)]],
}
export const PAPERS = { merchant: MERCHANT, platform: PLATFORM, shared: SHARED, elsewhere: ELSEWHERE }
const ALL: Record<string, Paper> = { ...MERCHANT, ...PLATFORM, ...SHARED, ...ELSEWHERE }
/** يرسم ورقةَ هذا المسار ويرسلها */
export async function paper(http: HttpContext, reader: Reader, name: string = http.route?.name ?? ''): Promise<unknown> {
  const p = ALL[name]
  if (!p) throw new Error(`C15: لا ورقةَ لمسار «${name}»`)
  return perform(http, reader, p[0], p[1], p[2] ?? (() => []))
}

/** C15 — مساراتُ الورق وPDF. يُستورد من start/routes.ts بسطر واحد: `import './routes_c15.js'` */
import { registerFromManifest } from '../app/manifest/register.js'
import { admin, platform, shared, type Args } from '../app/pdf/http.js'

const G = {
  pdf: async () => (await import('../app/pdf/generated/classes/PdfController.js')).PdfController,
  print: async () => (await import('../app/pdf/generated/classes/DocumentPrintController.js')).DocumentPrintController,
  prep: async () => (await import('../app/pdf/generated/classes/PreparationController.js')).PreparationController,
  quote: async () => (await import('../app/pdf/generated/classes/QuotationController.js')).QuotationController,
  delivery: async () => (await import('../app/pdf/generated/classes/DeliveryNoteController.js')).DeliveryNoteController,
  register: async () => (await import('../app/pdf/generated/classes/SalesRegisterController.js')).SalesRegisterController,
  customers: async () => (await import('../app/pdf/generated/classes/CustomerImportExportController.js')).CustomerImportExportController,
  products: async () => (await import('../app/pdf/generated/classes/ProductImportExportController.js')).ProductImportExportController,
  suppliers: async () => (await import('../app/pdf/generated/classes/SupplierExportController.js')).SupplierExportController,
  report: async () => (await import('../app/pdf/generated/classes/ReportDownloadController.js')).ReportDownloadController,
}
const S = {
  file: async () => (await import('../app/pdf/generated/classes/SubscriptionFileController.js')).SubscriptionFileController,
  lead: async () => (await import('../app/pdf/generated/classes/CrmSignupDocumentController.js')).CrmSignupDocumentController,
  template: async () => (await import('../app/pdf/generated/classes/DocumentTemplateController.js')).DocumentTemplateController,
  document: async () => (await import('../app/pdf/generated/classes/DocumentController.js')).DocumentController,
  signup: async () => (await import('../app/pdf/generated/classes/SignupRequestController.js')).SignupRequestController,
  invoice: async () => (await import('../app/pdf/generated/classes/PublicPlatformInvoiceController.js')).PublicPlatformInvoiceController,
  quote: async () => (await import('../app/pdf/generated/classes/PublicSignupQuoteController.js')).PublicSignupQuoteController,
  sign: async () => (await import('../app/pdf/generated/classes/ContractSigningController.js')).ContractSigningController,
}
const id: Args = (c) => [c.params.id]
const number: Args = (c) => [c.params.number]
const req: Args = (_, r) => [r]
const ROUTES: Record<string, [() => Promise<any>, string, Args?]> = {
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
/** ضمُّ ملفّ الاشتراك يحتاج pdf-lib؛ وما لم تُثبَّت فالمسارُ يبقى عند Laravel */
const merges = (() => {
  try {
    return Boolean(import.meta.resolve('pdf-lib'))
  } catch {
    return false
  }
})()
const PLATFORM: Record<string, [() => Promise<any>, string, Args?]> = {
  'super-admin.crm.leads.signup-documents.pdf': [S.lead, 'pdf', (c, r) => [r, c.params.id, c.params.doc]],
  'super-admin.service-terms.book': [S.template, 'termsBook', req],
  'super-admin.documents.templates.preview-pdf': [S.template, 'previewPdf', id],
  'super-admin.documents.pdf': [S.document, 'pdf', id],
  'super-admin.businesses.exportPdf': [G.pdf, 'businessesReport'],
  'super-admin.businesses.final-invoice': [S.file, 'invoice', (c, r) => [r, c.params.business]],
  ...(merges ? { 'super-admin.businesses.subscription-file': [S.file, 'full', (c, r) => [r, c.params.business]] as [() => Promise<any>, string, Args] } : {}),
  'super-admin.signup-requests.pdf': [S.signup, 'pdf', (c, r) => [r, c.params.id, c.params.docId]],
  'super-admin.invoices.pdf': [G.pdf, 'platformInvoice', number],
  'super-admin.invoices.exportPdf': [G.pdf, 'invoicesReport'],
  'super-admin.reports.pdf': [G.pdf, 'platformReport'],
}
type Run = (http: any) => Promise<unknown>
const handler = (run: Run) => [async () => ({ default: class { run = run } }), 'run'] as [() => Promise<any>, string]
registerFromManifest({
  ...Object.fromEntries(Object.entries(ROUTES).map(([n, [c, m, a]]) => [n, handler(admin(n, c, m, a))])),
  ...Object.fromEntries(Object.entries(PLATFORM).map(([n, [c, m, a]]) => [n, handler(platform(n, n.includes('.crm.') ? 'sales' : 'super', c, m, a))])),
  'platform-invoice.pdf': handler(shared(60, 'platform-invoice', S.invoice, 'pdf', token)),
  'signup-quote.pdf': handler(shared(60, 'signup-quote', S.quote, 'pdf', token)),
  'documents.sign.pdf': handler(shared(30, 'sign-paper', S.sign, 'pdf', (c, r) => [r, c.params.token], ['abaad_signed_copy'])),
})

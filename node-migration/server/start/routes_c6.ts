/**
 * C6 — مساراتُ الفواتير والعروض والمشاريع ومذكّرات التسليم. الطريقةُ والمسارُ وقيودُه من المانيفست.
 * يلزمه في start/routes.ts سطرُ الاستيراد (PROGRESS-C6 §8؛ c6/hooks.py يطبّقه في نسخة الاختبار).
 */
import config from '@adonisjs/core/services/config'
import { registeredFromManifest, registerFromManifest } from '../app/manifest/register.js'

const C = () => import('../app/invoices/controller.js')
const V = () => import('../app/invoices/public.js')
const ROUTES: Parameters<typeof registerFromManifest>[0] = {
  'admin.projects.index': [C, 'projectsIndex'],
  'admin.projects.store': [C, 'projectsStore'],
  'admin.projects.show': [C, 'projectsShow'],
  'admin.projects.update': [C, 'projectsUpdate'],
  'admin.projects.destroy': [C, 'projectsDestroy'],
  'admin.projects.invoices': [C, 'projectsInvoices'],

  // «create» قبل «{id}»
  'admin.quotations.index': [C, 'quotationsIndex'],
  'admin.quotations.create': [C, 'quotationsCreate'],
  'admin.quotations.store': [C, 'quotationsStore'],
  'admin.quotations.show': [C, 'quotationsShow'],
  'admin.quotations.edit': [C, 'quotationsEdit'],
  'admin.quotations.update': [C, 'quotationsUpdate'],
  'admin.quotations.destroy': [C, 'quotationsDestroy'],
  'admin.quotations.status': [C, 'quotationsStatus'],
  'admin.quotations.convert': [C, 'quotationsConvert'],

  'admin.deliveryNotes.index': [C, 'deliveriesIndex'],
  'admin.deliveryNotes.store': [C, 'deliveriesStore'],
  'admin.deliveryNotes.cancel': [C, 'deliveriesCancel'],

  'admin.customerPayments.store': [C, 'paymentsStore'],
  'admin.customerPayments.cancel': [C, 'paymentsCancel'],

  // «corrections» قبل «{id}»
  'admin.customerInvoices.corrections.index': [C, 'correctionsIndex'],
  'admin.customerInvoices.corrections.approve': [C, 'correctionsApprove'],
  'admin.customerInvoices.corrections.reject': [C, 'correctionsReject'],
  'admin.customerInvoices.corrections.withdraw': [C, 'correctionsWithdraw'],
  'admin.customerInvoices.index': [C, 'invoicesIndex'],
  'admin.customerInvoices.storeCustomer': [C, 'invoicesStoreCustomer'],
  'admin.customerInvoices.defaultCustomer': [C, 'invoicesDefaultCustomer'],
  'admin.customerInvoices.creditNotes.order': [C, 'creditNoteOrder'],
  'admin.customerInvoices.issue': [C, 'invoicesIssue'],
  'admin.customerInvoices.cancel': [C, 'invoicesCancel'],
  'admin.customerInvoices.creditNote': [C, 'invoicesCreditNote'],

  'admin.customerInvoices.paymentLink': [C, 'invoicesPaymentLink'],
  'admin.customers.paymentLink': [C, 'customersPaymentLink'],
  'admin.customerInvoices.sales': [C, 'salesIndex'],
  'admin.customerInvoices.posSales': [C, 'salesPos'],
  'admin.customerInvoices.websiteOrders': [C, 'salesWebsite'],
  'admin.customerInvoices.sales.csv': [C, 'salesCsv'],
  'admin.customerInvoices.sales.xlsx': [C, 'salesXlsx'],

  'admin.finance.paymentLinks.keepRest': [C, 'paymentsKeepRest'],
  'admin.finance.paymobRefunds.treat': [C, 'refundTreat'],
  'admin.finance.paymobRefunds.recognise': [C, 'refundRecognise'],
  'admin.finance.paymobTreatments.undo': [C, 'refundUndo'],
  'admin.finance.paymobTreatments.collect': [C, 'refundCollect'],
  'admin.customerInvoices.show': [C, 'invoicesShow'],
  'admin.customerInvoices.create': [C, 'invoicesCreate'],
  'admin.customerInvoices.creditNotes.show': [C, 'creditNotesShow'],
  'admin.customerInvoices.debitNotes.show': [C, 'debitNotesShow'],
  'admin.customerPayments.show': [C, 'paymentsShow'],

  'admin.customerInvoices.store': [C, 'invoicesStore'],
  'admin.customerInvoices.preview': [C, 'invoicesPreview'],
  'admin.customerInvoices.edit': [C, 'invoicesEdit'],
  'admin.customerInvoices.update': [C, 'invoicesUpdate'],
  'admin.customerInvoices.editPreview': [C, 'invoicesEditPreview'],
  'admin.customerInvoices.replace': [C, 'invoicesReplace'],
  'admin.customerInvoices.branding': [C, 'invoicesBranding'],
  'admin.customerInvoices.attach': [C, 'invoicesAttach'],
  'admin.customerInvoices.detach': [C, 'invoicesDetach'],
  'admin.customerInvoices.attachment': [C, 'invoicesAttachment'],
  'admin.customerInvoices.boutiquePieces': [C, 'invoicesBoutiquePieces'],
  'admin.customerInvoices.remind': [C, 'invoicesRemind'],
  'admin.customerInvoices.whatsappSend': [C, 'invoicesWhatsApp'],
  'admin.customerInvoices.preparation.save': [C, 'preparationSave'],
  'admin.customerInvoices.preparation.remove': [C, 'preparationRemove'],
  'admin.customerInvoices.preparation.activate': [C, 'preparationActivate'],

  'paper.show': [V, 'paper'],
  'signup-quote.show': [V, 'quote'],
  'platform-invoice.show': [V, 'invoice'],
  'documents.sign': [V, 'signPage'],
  'documents.sign.submit': [V, 'sign'],
  'review.write': [V, 'review'],
  'review.submit': [V, 'reviewStore'],

  'admin.integrations.paymob': [C, 'paymobShow'],
  'admin.integrations.paymob.save': [C, 'paymobSave'],
  'webhooks.paymob': [C, 'paymobWebhook'],
}
registerFromManifest(ROUTES)

// جسمُ multipart يقرؤه محرّكُ التحقّق كما تقرؤه PHP (القائمةُ أنماطٌ حرفيّة)
const manual = config.get<string[]>('bodyparser.multipart.processManually')
for (const { pattern, method, name } of registeredFromManifest())
  if (method !== 'GET' && name in ROUTES) manual.push(pattern)

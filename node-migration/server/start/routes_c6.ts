/**
 * C6 — مساراتُ الفواتير والعروض والمشاريع ومذكّرات التسليم. الطريقةُ والمسارُ وقيودُه من المانيفست.
 * يلزمه في start/routes.ts سطرُ الاستيراد (PROGRESS-C6 §8؛ c6/hooks.py يطبّقه في نسخة الاختبار).
 */
import config from '@adonisjs/core/services/config'
import { registeredFromManifest, registerFromManifest } from '../app/manifest/register.js'

const C = () => import('../app/invoices/controller.js')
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

  'admin.customerInvoices.show': [C, 'invoicesShow'],
  'admin.customerInvoices.create': [C, 'invoicesCreate'],
  'admin.customerInvoices.creditNotes.show': [C, 'creditNotesShow'],
  'admin.customerInvoices.debitNotes.show': [C, 'debitNotesShow'],
  'admin.customerPayments.show': [C, 'paymentsShow'],

  'admin.integrations.paymob': [C, 'paymobShow'],
  'admin.integrations.paymob.save': [C, 'paymobSave'],
  'webhooks.paymob': [C, 'paymobWebhook'],
}
registerFromManifest(ROUTES)

// جسمُ multipart يقرؤه محرّكُ التحقّق كما تقرؤه PHP (القائمةُ أنماطٌ حرفيّة)
const manual = config.get<string[]>('bodyparser.multipart.processManually')
for (const { pattern, method, name } of registeredFromManifest())
  if (method !== 'GET' && name in ROUTES) manual.push(pattern)

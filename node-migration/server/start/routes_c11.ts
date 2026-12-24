/**
 * C11 — مساراتُ المشتريات والموردين والاستلام. الطريقةُ والمسارُ وقيودُه من المانيفست.
 * يلزمه في start/routes.ts سطرُ الاستيراد (PROGRESS-C11 §8؛ c11/hooks.py يطبّقه في نسخة الاختبار).
 */
import config from '@adonisjs/core/services/config'
import { registeredFromManifest, registerFromManifest } from '../app/manifest/register.js'

const C = () => import('../app/purchases/controller.js')
const ROUTES: Parameters<typeof registerFromManifest>[0] = {
  'admin.purchases.index': [C, 'registerIndex'],
  'admin.purchases.orders': [C, 'ordersIndex'],
  'admin.purchases.create': [C, 'ordersCreate'],
  'admin.purchases.store': [C, 'ordersStore'],
  'admin.purchases.preview': [C, 'ordersPreview'],
  'admin.purchases.defaultSupplier': [C, 'ordersDefaultSupplier'],
  'admin.purchases.units.destroy': [C, 'ordersHideUnit'],
  'admin.purchases.settings.billMode': [C, 'billMode'],

  'admin.purchases.invoices': [C, 'invoicesIndex'],
  'admin.purchases.invoices.store': [C, 'invoicesStore'],
  'admin.purchases.invoices.stock.store': [C, 'invoicesStoreStock'],
  'admin.purchases.invoices.show': [C, 'invoicesShow'],
  'admin.purchases.invoices.approve': [C, 'invoicesApprove'],
  'admin.purchases.invoices.reject': [C, 'invoicesReject'],
  'admin.purchases.invoices.cancel': [C, 'invoicesCancel'],
  'admin.purchases.invoices.pay': [C, 'invoicesPay'],
  'admin.purchases.invoices.payments.reverse': [C, 'invoicesReversePayment'],
  'admin.purchases.invoices.destroy': [C, 'invoicesDestroy'],
  'admin.purchases.invoices.attachment': [C, 'invoicesAttachment'],

  'admin.purchases.settlements': [C, 'settlementsIndex'],
  'admin.purchases.settlements.show': [C, 'settlementsShow'],
  'admin.purchases.settlements.approve': [C, 'settlementsApprove'],
  'admin.purchases.settlements.pay': [C, 'settlementsPay'],
  'admin.purchases.settlements.payments.reverse': [C, 'settlementsReverse'],

  'admin.purchases.show': [C, 'ordersShow'],
  'admin.purchases.destroy': [C, 'ordersDestroy'],
  'admin.purchases.receive': [C, 'ordersReceive'],
  'admin.purchases.receipt': [C, 'ordersReceipt'],
  'admin.purchases.attachment': [C, 'ordersAttachment'],
  'admin.purchases.receiptFile': [C, 'ordersReceiptFile'],
  'admin.inventory.receipts': [C, 'receiptsIndex'],
  'admin.inventory.receipts.show': [C, 'receiptsShow'],
  'admin.inventory.receipts.approve': [C, 'receiptApprove'],
  'admin.inventory.receipts.reject': [C, 'receiptReject'],
  'admin.inventory.receipts.attachment': [C, 'receiptAttachment'],

  'admin.expenses.index': [C, 'expensesIndex'],
  'admin.expenses.store': [C, 'expensesStore'],
  'admin.expenses.paid': [C, 'expensesPaid'],
  'admin.expenses.scope': [C, 'expensesScope'],
  'admin.expenses.attachment': [C, 'expensesAttachment'],
  'admin.expenses.destroy': [C, 'expensesDestroy'],
  'admin.expenses.restore': [C, 'expensesRestore'],
  'admin.expenses.purge': [C, 'expensesPurge'],
  'admin.expenseTypes.store': [C, 'expenseTypesStore'],
  'admin.expenseTypes.update': [C, 'expenseTypesUpdate'],
  'admin.expenseTypes.destroy': [C, 'expenseTypesDestroy'],

  'admin.suppliers.index': [C, 'suppliersIndex'],
  'admin.suppliers.export.xlsx': [C, 'suppliersXlsx'],
  'admin.suppliers.store': [C, 'suppliersStore'],
  'admin.suppliers.update': [C, 'suppliersUpdate'],
  'admin.suppliers.destroy': [C, 'suppliersDestroy'],
  'admin.suppliers.import.upload': [C, 'importUpload'],
  'admin.suppliers.import.preview': [C, 'importPreview'],
  'admin.suppliers.import.confirm': [C, 'importConfirm'],
  'admin.suppliers.import.cancel': [C, 'importCancel'],
}
registerFromManifest(ROUTES)

// جسمُ multipart يقرؤه محرّكُ التحقّق كما تقرؤه PHP، فلا يسبقه إليه قارئُ الإطار
const manual = config.get<string[]>('bodyparser.multipart.processManually')
for (const { pattern, method, name } of registeredFromManifest()) if (method !== 'GET' && name in ROUTES) manual.push(pattern)

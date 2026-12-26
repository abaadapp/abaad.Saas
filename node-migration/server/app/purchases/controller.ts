/** C11 — المتحكّمُ الذي تُسجَّل به المسارات (start/routes_c11.ts): كلُّ فعلٍ دالّةٌ في وحدته */
import { behind } from './http.js'
import * as expenseActions from './expenses/actions.js'
import * as expenses from './expenses/index.js'
import { store as expenseStore } from './expenses/store.js'
import * as expenseTypes from './expenses/types.js'
import * as imports from './import.js'
import * as invoices from './invoices.js'
import * as orders from './orders.js'
import * as receipts from './receipts.js'
import * as register from './register.js'
import * as settlements from './settlements.js'
import * as suppliers from './suppliers.js'

const file = { export: 'documents' } as const
export default class PurchasesController {
  registerIndex = behind(register.index)
  ordersIndex = behind(orders.index)
  ordersCreate = behind(orders.createPage)
  ordersStore = behind(orders.store)
  ordersShow = behind(orders.show)
  ordersPreview = behind(orders.preview)
  ordersDefaultSupplier = behind(orders.defaultSupplier)
  ordersHideUnit = behind(orders.hideUnit)
  ordersReceive = behind(orders.receive)
  ordersReceipt = behind(orders.uploadReceipt)
  ordersDestroy = behind(orders.destroy)
  ordersAttachment = behind(orders.attachment, file)
  ordersReceiptFile = behind(orders.receiptFile, file)
  receiptsIndex = behind(receipts.index)
  receiptsShow = behind(receipts.show)
  receiptApprove = behind(orders.approveReceipt)
  receiptReject = behind(orders.rejectReceipt)
  receiptAttachment = behind(orders.noteAttachment, file)

  invoicesIndex = behind(invoices.index)
  invoicesShow = behind(invoices.show)
  invoicesStore = behind(invoices.store)
  invoicesStoreStock = behind(invoices.storeStock)
  invoicesApprove = behind(invoices.approve)
  invoicesReject = behind(invoices.reject)
  invoicesCancel = behind(invoices.cancel)
  invoicesPay = behind(invoices.pay)
  invoicesReversePayment = behind(invoices.reversePayment)
  invoicesDestroy = behind(invoices.destroy)
  invoicesAttachment = behind(orders.invoiceAttachment, file)
  billMode = behind(invoices.billMode)

  settlementsIndex = behind(settlements.index)
  settlementsShow = behind(settlements.show)
  settlementsApprove = behind(settlements.approve)
  settlementsPay = behind(settlements.pay)
  settlementsReverse = behind(settlements.reverse)

  suppliersIndex = behind(suppliers.index)
  suppliersXlsx = behind(suppliers.xlsx, { export: 'required' })
  suppliersStore = behind(suppliers.store)
  suppliersUpdate = behind(suppliers.update)
  suppliersDestroy = behind(suppliers.destroy)

  expensesIndex = behind(expenses.index)
  expensesStore = behind(expenseStore)
  expensesPaid = behind(expenseActions.pay)
  expensesScope = behind(expenseActions.scope)
  expensesDestroy = behind(expenseActions.destroy)
  expensesRestore = behind(expenseActions.restore)
  expensesPurge = behind(expenseActions.purge)
  expensesAttachment = behind(expenseActions.attachment, file)
  expenseTypesStore = behind(expenseTypes.store)
  expenseTypesUpdate = behind(expenseTypes.update)
  expenseTypesDestroy = behind(expenseTypes.destroy)

  importUpload = behind(imports.upload)
  importPreview = behind(imports.preview)
  importConfirm = behind(imports.confirm)
  importCancel = behind(imports.cancel)
}

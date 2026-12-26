/** C11 — أسماءُ مستندات القسم في الدفتر. والعكسُ والترحيلُ النسخةُ الواحدة في console/support (وحّدها C13: كانت هنا نسخةٌ من العكس تفارق Laravel في 8 حالات) */
export { parse } from '../../console/clock.js'
export { reverse } from '../../console/support/ledger_reverse.js'

export const INVOICE = 'App\\Models\\SupplierInvoice'
export const NOTE = 'App\\Models\\GoodsReceiptNote'
export const ORDER = 'App\\Models\\PurchaseOrder'
export const EXPENSE = 'App\\Models\\Expense'

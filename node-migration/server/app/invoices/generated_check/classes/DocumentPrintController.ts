// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Demo } from './Demo.js'
import { CustomerCreditNote } from './CustomerCreditNote.js'
import { Activity } from './Activity.js'
import { DocumentPaper } from './DocumentPaper.js'
import { DocumentRenderer } from './DocumentRenderer.js'
import { CustomerPayment } from './CustomerPayment.js'
import { CustomerDebitNote } from './CustomerDebitNote.js'
import { Order } from './Order.js'
import { DeliveryPaper } from './DeliveryPaper.js'
import { Permissions } from './Permissions.js'
import { GoodsReceiptNote } from './GoodsReceiptNote.js'
import { PurchaseOrder } from './PurchaseOrder.js'
import { SupplierInvoice } from './SupplierInvoice.js'
import { R, F } from '../../render/runtime.js'

export class DocumentPrintController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Admin\\DocumentPrintController'

  async bid(): Promise<any> {
    return R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid())
  }

  async creditNote($note: any): Promise<any> {
    let $bid: any
    $note = R.int($note)
    $bid = await this.bid()
    $note = await R.call(
      R.call(
        R.call(CustomerCreditNote.query().where('business_id', $bid), 'whereKey', [$note]),
        'with',
        ['invoice']
      ),
      'firstOrFail',
      []
    )
    await Activity.log(
      'report',
      'طبع إشعار دائن: ' + R.s(R.prop($note, 'number')),
      R.m(['subject_id', R.prop($note, 'id')])
    )
    return await DocumentRenderer.pdf(
      await DocumentRenderer.generic($bid, 'credit_note', await DocumentPaper.forCreditNote($note)),
      'credit-note-' + R.s(R.prop($note, 'number')),
      R.s(F.__('إشعار دائن')) + ' ' + R.s(R.prop($note, 'number'))
    )
  }

  async customerReceipt($id: any): Promise<any> {
    let $bid: any, $payment: any
    $id = R.int($id)
    $bid = await this.bid()
    $payment = await R.call(
      R.call(
        R.call(CustomerPayment.query().where('business_id', $bid), 'whereKey', [$id]),
        'with',
        ['customer', 'bankAccount', 'allocations.invoice']
      ),
      'firstOrFail',
      []
    )
    await Activity.log(
      'report',
      'طبع سند قبض: ' + R.s(R.prop($payment, 'number')),
      R.m(['subject_id', R.prop($payment, 'id')])
    )
    return await DocumentRenderer.pdf(
      await DocumentRenderer.generic(
        $bid,
        'customer_receipt',
        await DocumentPaper.forCustomerReceipt($payment)
      ),
      'receipt-' + R.s(R.prop($payment, 'number')),
      R.s(F.__('سند قبض')) + ' ' + R.s(R.prop($payment, 'number'))
    )
  }

  async debitNote($note: any): Promise<any> {
    let $bid: any
    $note = R.int($note)
    $bid = await this.bid()
    $note = await R.call(
      R.call(
        R.call(CustomerDebitNote.query().where('business_id', $bid), 'whereKey', [$note]),
        'with',
        ['invoice']
      ),
      'firstOrFail',
      []
    )
    await Activity.log(
      'report',
      'طبع إشعار مدين: ' + R.s(R.prop($note, 'number')),
      R.m(['subject_id', R.prop($note, 'id')])
    )
    return await DocumentRenderer.pdf(
      await DocumentRenderer.generic($bid, 'credit_note', await DocumentPaper.forDebitNote($note)),
      'debit-note-' + R.s(R.prop($note, 'number')),
      R.s(F.__('إشعار مدين')) + ' ' + R.s(R.prop($note, 'number'))
    )
  }

  async delivery($number: any): Promise<any> {
    let $bid: any, $order: any
    $number = R.s($number)
    $bid = await this.bid()
    $order = await R.call(
      R.call(
        R.call(Order.query().where('business_id', $bid), 'where', ['number', $number]),
        'with',
        ['items']
      ),
      'firstOrFail',
      []
    )
    return await DeliveryPaper.pdf($bid, $order)
  }

  async deliveryThermal($number: any): Promise<any> {
    let $bid: any, $order: any
    $number = R.s($number)
    $bid = await this.bid()
    $order = await R.call(
      R.call(
        R.call(Order.query().where('business_id', $bid), 'where', ['number', $number]),
        'with',
        ['items']
      ),
      'firstOrFail',
      []
    )
    return await DeliveryPaper.stripPdf($bid, $order)
  }

  async grn($id: any): Promise<any> {
    let $bid: any, $note: any
    $id = R.int($id)
    F.abort_unless(
      await R.call(R.call(F.auth(), 'user', []), 'may', [Permissions.RECEIPT_VIEW], true),
      403
    )
    $bid = await this.bid()
    $note = await R.call(
      R.call(
        R.call(GoodsReceiptNote.query().where('business_id', $bid), 'whereKey', [$id]),
        'with',
        ['items', 'supplier', 'branch', 'purchaseOrder']
      ),
      'firstOrFail',
      []
    )
    await Activity.log(
      'report',
      'طبع سند الاستلام: ' + R.s(R.prop($note, 'number')),
      R.m(['subject_id', R.prop($note, 'id')])
    )
    return await DocumentRenderer.pdf(
      await DocumentRenderer.generic($bid, 'grn', await DocumentPaper.forGrn($note)),
      'grn-' + R.s(R.prop($note, 'number')),
      R.s(F.__('سند استلام بضاعة')) + ' ' + R.s(R.prop($note, 'number'))
    )
  }

  async purchase($id: any): Promise<any> {
    let $bid: any, $po: any
    $id = R.int($id)
    $bid = await this.bid()
    $po = await R.call(
      R.call(R.call(PurchaseOrder.query().where('business_id', $bid), 'whereKey', [$id]), 'with', [
        'items',
        'supplier',
      ]),
      'firstOrFail',
      []
    )
    await Activity.log(
      'report',
      'طبع أمر الشراء: ' + R.s(R.prop($po, 'number')),
      R.m(['subject_id', R.prop($po, 'id')])
    )
    return await DocumentRenderer.pdf(
      await DocumentRenderer.generic($bid, 'purchase', await DocumentPaper.forPurchase($po)),
      'purchase-' + R.s(R.prop($po, 'number')),
      R.s(F.__('أمر شراء')) + ' ' + R.s(R.prop($po, 'number'))
    )
  }

  async supplierInvoice($id: any): Promise<any> {
    let $bid: any, $invoice: any
    $id = R.int($id)
    F.abort_unless(
      await R.call(R.call(F.auth(), 'user', []), 'may', [Permissions.INVOICE_VIEW], true),
      403
    )
    $bid = await this.bid()
    $invoice = await R.call(
      R.call(
        R.call(SupplierInvoice.query().where('business_id', $bid), 'whereKey', [$id]),
        'with',
        ['supplier', 'purchaseOrder']
      ),
      'firstOrFail',
      []
    )
    await Activity.log(
      'report',
      'طبع فاتورة المورّد: ' + R.s(R.prop($invoice, 'supplier_ref')),
      R.m(['subject_id', R.prop($invoice, 'id')])
    )
    return await DocumentRenderer.pdf(
      await DocumentRenderer.generic(
        $bid,
        'supplier_invoice',
        await DocumentPaper.forSupplierInvoice($invoice)
      ),
      'supplier-invoice-' + R.s(R.prop($invoice, 'id')),
      R.s(F.__('فاتورة مورّد')) + ' ' + R.s(R.prop($invoice, 'supplier_ref'))
    )
  }
}
R.register(DocumentPrintController)

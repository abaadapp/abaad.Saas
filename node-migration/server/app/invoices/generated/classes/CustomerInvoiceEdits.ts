// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { CustomerInvoiceRevision } from './CustomerInvoiceRevision.js'
import { Permissions } from './Permissions.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { AccountingPolicies } from './AccountingPolicies.js'
import { R, F } from '../../render/runtime.js'

export class CustomerInvoiceEdits {
  static fqcn = 'App\\Support\\CustomerInvoiceEdits'
  static get POLICY(): any {
    return R.once(this, 'POLICY', () => 'invoice_corrections')
  }
  static get BASIS_LABELS(): any {
    return R.once(this, 'BASIS_LABELS', () =>
      R.m(
        [CustomerInvoiceRevision.ERROR, 'تصحيح خطأ في الفاتورة'],
        [CustomerInvoiceRevision.RETURN, 'إرجاع أو إلغاء جزئي']
      )
    )
  }

  static actionFor($kind: any): any {
    let _t1: any
    $kind = R.s($kind)
    return (
      (_t1 = $kind),
      R.same(_t1, CustomerInvoiceRevision.DRAFT)
        ? Permissions.CUSTOMER_INVOICE_EDIT_DRAFT
        : R.same(_t1, CustomerInvoiceRevision.PAID)
          ? Permissions.CUSTOMER_INVOICE_EDIT_PAID
          : Permissions.CUSTOMER_INVOICE_EDIT_ISSUED
    )
  }

  static async correctionsShown($invoice: any): Promise<any> {
    return (
      R.t(await CustomerInvoiceEdits.on(R.int(R.prop($invoice, 'business_id')))) ||
      R.int(await R.prop($invoice, 'revision')) > 0 ||
      R.prop($invoice, 'replaces_invoice_id') != null ||
      R.t(
        await R.call(
          R.call(
            CustomerInvoice.query().where('business_id', R.prop($invoice, 'business_id')),
            'where',
            ['replaces_invoice_id', R.prop($invoice, 'id')]
          ),
          'exists',
          []
        )
      ) ||
      R.t(await R.call(R.call($invoice, 'debitNotes', []), 'exists', [])) ||
      R.t(
        await R.call(
          R.call(R.call($invoice, 'creditNotes', []), 'whereNotNull', ['revision_id']),
          'exists',
          []
        )
      )
    )
  }

  static async kind($invoice: any): Promise<any> {
    if (R.same(R.prop($invoice, 'status'), CustomerInvoice.DRAFT)) {
      return CustomerInvoiceRevision.DRAFT
    }
    return R.cmp(await R.call($invoice, 'paidTotal', []), 0) > 0
      ? CustomerInvoiceRevision.PAID
      : CustomerInvoiceRevision.ISSUED
  }

  static async mayOpen($user: any, $invoice: any): Promise<any> {
    return (
      $user != null &&
      !R.same(R.prop($invoice, 'status'), CustomerInvoice.CANCELLED) &&
      R.t(
        await R.call($user, 'may', [
          CustomerInvoiceEdits.actionFor(await CustomerInvoiceEdits.kind($invoice)),
        ])
      )
    )
  }

  static async on($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await AccountingPolicies.on($businessId, CustomerInvoiceEdits.POLICY)
  }

  static async state($invoice: any): Promise<any> {
    let $last: any
    $last = await R.call(
      R.call(
        R.call(
          CustomerInvoiceRevision.query().where('customer_invoice_id', R.prop($invoice, 'id')),
          'where',
          ['kind', '!=', CustomerInvoiceRevision.DRAFT]
        ),
        'orderByDesc',
        ['revision']
      ),
      'first',
      []
    )
    if (R.t($last) && R.at(R.prop($last, 'after'), 'lines') != null) {
      return R.m(
        ['lines', F.array_values(R.at(R.prop($last, 'after'), 'lines'))],
        ['subtotal', F.round(R.num(R.at(R.prop($last, 'after'), 'subtotal') ?? 0), 3)],
        ['discount_total', F.round(R.num(R.at(R.prop($last, 'after'), 'discount_total') ?? 0), 3)],
        ['tax_total', F.round(R.num(R.at(R.prop($last, 'after'), 'tax_total') ?? 0), 3)],
        ['total', F.round(R.num(R.at(R.prop($last, 'after'), 'total') ?? 0), 3)]
      )
    }
    await R.call($invoice, 'loadMissing', ['items'])
    return R.m(
      [
        'lines',
        R.call(
          R.call(
            R.call(await R.prop($invoice, 'items'), 'map', [
              ($i: any): any =>
                R.m(
                  ['key', 'i' + R.s(R.prop($i, 'id'))],
                  [
                    'parent_key',
                    R.prop($i, 'parent_item_id') != null
                      ? 'i' + R.s(R.prop($i, 'parent_item_id'))
                      : null,
                  ],
                  ['item_id', R.int(R.prop($i, 'id'))],
                  ['product_id', R.prop($i, 'product_id')],
                  ['addon_id', R.prop($i, 'addon_id')],
                  ['order_item_id', R.prop($i, 'order_item_id')],
                  ['description', R.s(R.prop($i, 'description'))],
                  ['quantity', F.round(R.num(R.prop($i, 'quantity')), 3)],
                  ['unit_price', F.round(R.num(R.prop($i, 'unit_price')), 3)],
                  ['discount', F.round(R.num(R.prop($i, 'discount')), 3)],
                  ['loyalty_discount', F.round(R.num(R.prop($i, 'loyalty_discount')), 3)],
                  ['tax_rate', F.round(R.num(R.prop($i, 'tax_rate')), 3)],
                  ['tax_amount', F.round(R.num(R.prop($i, 'tax_amount')), 3)],
                  ['line_total', F.round(R.num(R.prop($i, 'line_total')), 3)],
                  ['details', R.prop($i, 'details')]
                ),
            ]),
            'values',
            []
          ),
          'all',
          []
        ),
      ],
      ['subtotal', F.round(R.num(R.prop($invoice, 'subtotal')), 3)],
      ['discount_total', F.round(R.num(R.prop($invoice, 'discount_total')), 3)],
      ['tax_total', F.round(R.num(R.prop($invoice, 'tax_total')), 3)],
      ['total', F.round(R.num(R.prop($invoice, 'total')), 3)]
    )
  }
}
R.register(CustomerInvoiceEdits)

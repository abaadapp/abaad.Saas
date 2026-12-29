// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { CustomerInvoice } from './CustomerInvoice.js'
import { CustomerCreditNote } from './CustomerCreditNote.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { Receivables } from './Receivables.js'
import { R, F, DB } from '../../render/runtime.js'

export class InvoiceAfterDocuments {
  static fqcn = 'App\\Support\\InvoiceAfterDocuments'
  static get ISSUED(): any {
    return R.once(this, 'ISSUED', () => 'صادرة')
  }
  static get CANCELLED(): any {
    return R.once(this, 'CANCELLED', () => 'ملغاة')
  }
  static get PARTLY_CANCELLED(): any {
    return R.once(this, 'PARTLY_CANCELLED', () => 'ملغاة جزئيًّا')
  }

  static async for($invoice: any): Promise<any> {
    let $notes: any,
      $named: any,
      $cancelled: any,
      $scoped: any,
      $net: any,
      $refunded: any,
      $paid: any
    if (
      !R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED) ||
      !R.t(R.prop($invoice, 'exists'))
    ) {
      return null
    }
    $notes = await R.call(
      R.call(
        CustomerCreditNote.query().where('customer_invoice_id', R.prop($invoice, 'id')),
        'orderBy',
        ['id']
      ),
      'get',
      []
    )
    $named = R.call(
      await R.call(
        R.call(DB.table('customer_credit_note_orders'), 'whereIn', [
          'customer_credit_note_id',
          await R.call($notes, 'pluck', ['id']),
        ]),
        'pluck',
        ['customer_credit_note_id']
      ),
      'all',
      []
    )
    $cancelled = R.call($notes, 'contains', [
      ($n: any): any => R.same(R.prop($n, 'source'), CustomerInvoices.NOTE_ORDER_CANCELLED),
    ])
    $scoped = R.call($notes, 'contains', [
      ($n: any): any =>
        R.same(R.prop($n, 'source'), CustomerInvoices.NOTE_MANUAL) &&
        !R.same(R.prop($n, 'basis'), CustomerCreditNote.RETURN) &&
        F.in_array(R.prop($n, 'id'), $named, true),
    ])
    if (!R.t($cancelled) && !R.t($scoped)) {
      return null
    }
    $net = F.round(await R.call($invoice, 'effectiveTotal', []), 3)
    $refunded = 0
    $paid = F.round(await R.call($invoice, 'paidTotal', []), 3)
    return R.m(
      [
        'state',
        R.t($cancelled)
          ? R.cmp($net, 0.0005) <= 0
            ? InvoiceAfterDocuments.CANCELLED
            : InvoiceAfterDocuments.PARTLY_CANCELLED
          : InvoiceAfterDocuments.ISSUED,
      ],
      [
        'notes',
        R.call(
          R.call($notes, 'map', [
            ($n: any): any =>
              R.m(
                ['number', R.prop($n, 'number')],
                ['date', R.call(F.optional(R.prop($n, 'issued_at')), 'format', ['Y-m-d'])],
                ['amount', F.round(R.num(R.prop($n, 'amount')), 3)],
                [
                  'kind',
                  R.same(R.prop($n, 'source'), CustomerInvoices.NOTE_ORDER_CANCELLED)
                    ? F.__('إلغاء طلب')
                    : F.__(
                        R.at(CustomerCreditNote.BASIS_LABELS, R.prop($n, 'basis')) ??
                          R.s(R.prop($n, 'basis'))
                      ),
                ],
                ['reason', R.s(R.prop($n, 'reason'))]
              ),
          ]),
          'all',
          []
        ),
      ],
      ['total', F.round(R.num(R.prop($invoice, 'total')), 3)],
      ['credited', F.round(R.num(await R.call($notes, 'sum', ['amount'])), 3)],
      ['net', $net],
      ['paid', $paid],
      ['refunded', $refunded],
      ['outstanding', F.round(await R.call($invoice, 'outstanding', []), 3)],
      ['customer_credit', F.round(F.max(0, R.num($paid) - R.num($net) - R.num($refunded)), 3)],
      [
        'customer_credit_total',
        R.t(R.prop($invoice, 'customer_id'))
          ? F.round(
              await Receivables.customerCredit(
                R.int(R.prop($invoice, 'business_id')),
                R.int(R.prop($invoice, 'customer_id'))
              ),
              3
            )
          : 0,
      ],
      [
        'owed_elsewhere',
        R.t(R.prop($invoice, 'customer_id'))
          ? F.round(
              F.max(
                0,
                R.num(
                  await Receivables.customerOutstanding(
                    R.int(R.prop($invoice, 'business_id')),
                    R.int(R.prop($invoice, 'customer_id'))
                  )
                ) - R.num(await R.call($invoice, 'outstanding', []))
              ),
              3
            )
          : 0,
      ],
      ['as_of', R.call(F.now(), 'format', ['Y-m-d'])]
    )
  }
}
R.register(InvoiceAfterDocuments)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { DeliveryNoteItem } from './DeliveryNoteItem.js'
import { R, F } from '../../render/runtime.js'

export class InvoiceDeliveries {
  static fqcn = 'App\\Support\\InvoiceDeliveries'
  static get CANCELLED(): any {
    return R.once(this, 'CANCELLED', () => 'ملغى')
  }

  static async remaining($invoice: any): Promise<any> {
    let $delivered: any
    $delivered = await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(DeliveryNoteItem.query(), 'join', [
                'delivery_notes',
                'delivery_notes.id',
                '=',
                'delivery_note_items.delivery_note_id',
              ]),
              'where',
              ['delivery_notes.customer_invoice_id', R.prop($invoice, 'id')]
            ),
            'where',
            ['delivery_notes.status', '!=', InvoiceDeliveries.CANCELLED]
          ),
          'groupBy',
          ['delivery_note_items.customer_invoice_item_id']
        ),
        'selectRaw',
        [
          'delivery_note_items.customer_invoice_item_id as item_id, SUM(delivery_note_items.quantity) as qty',
        ]
      ),
      'pluck',
      ['qty', 'item_id']
    )
    return R.call(
      R.call(await R.prop($invoice, 'items'), 'mapWithKeys', [
        ($i: any): any =>
          R.m([
            R.int(R.prop($i, 'id')),
            F.round(
              F.max(
                0,
                R.num(R.prop($i, 'quantity')) - R.num(R.at($delivered, R.prop($i, 'id')) ?? 0)
              ),
              3
            ),
          ]),
      ]),
      'all',
      []
    )
  }
}
R.register(InvoiceDeliveries)

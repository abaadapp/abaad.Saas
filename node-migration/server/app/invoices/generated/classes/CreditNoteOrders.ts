// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { CustomerInvoice } from './CustomerInvoice.js'
import { BoutiqueAmountCap } from './BoutiqueAmountCap.js'
import { Order } from './Order.js'
import { R, F, DB } from '../../render/runtime.js'

export class CreditNoteOrders {
  static fqcn = 'App\\Support\\CreditNoteOrders'

  static async choices($invoice: any): Promise<any> {
    let $normal: any
    if (!R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED)) {
      return R.l()
    }
    $normal = await BoutiqueAmountCap.normalRooms($invoice)
    return R.call(
      R.call(
        R.call(
          R.call(
            await R.call(
              await R.call(
                R.call(
                  R.call(
                    R.call(R.call($invoice, 'orders', []), 'where', [
                      'orders.business_id',
                      R.prop($invoice, 'business_id'),
                    ]),
                    'where',
                    ['orders.status', '<>', Order.CANCELLED]
                  ),
                  'orderBy',
                  ['orders.id']
                ),
                'get',
                []
              ),
              'map',
              [async ($o: any) => R.m(['order', $o], ['room', await CreditNoteOrders.room($o)])]
            ),
            'filter',
            [($r: any): any => R.cmp(R.at(R.at($r, 'room'), 'amount'), 0) > 0]
          ),
          'map',
          [
            ($r: any): any =>
              R.add(
                R.m(
                  ['id', R.int(R.prop(R.at($r, 'order'), 'id'))],
                  ['number', R.s(R.prop(R.at($r, 'order'), 'number'))],
                  ['room', R.at(R.at($r, 'room'), 'amount')],
                  ['room_tax', R.at(R.at($r, 'room'), 'tax')]
                ),
                R.at($normal, R.int(R.prop(R.at($r, 'order'), 'id'))) != null
                  ? R.m(['normal_room', R.at($normal, R.int(R.prop(R.at($r, 'order'), 'id')))])
                  : R.l()
              ),
          ]
        ),
        'values',
        []
      ),
      'all',
      []
    )
  }

  static async room($order: any): Promise<any> {
    let $named: any
    $named = await R.call(
      R.call(
        R.call(
          R.call(DB.table('customer_credit_note_orders'), 'where', [
            'business_id',
            R.prop($order, 'business_id'),
          ]),
          'where',
          ['order_id', R.prop($order, 'id')]
        ),
        'selectRaw',
        ['COALESCE(SUM(amount), 0) AS amount, COALESCE(SUM(tax_amount), 0) AS tax']
      ),
      'first',
      []
    )
    return R.m(
      [
        'amount',
        F.max(0, F.round(R.num(R.prop($order, 'total')) - R.num(R.prop($named, 'amount')), 3)),
      ],
      ['tax', F.max(0, F.round(R.num(R.prop($order, 'tax')) - R.num(R.prop($named, 'tax')), 3))]
    )
  }
}
R.register(CreditNoteOrders)

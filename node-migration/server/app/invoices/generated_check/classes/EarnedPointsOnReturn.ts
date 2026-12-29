// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { CustomerCreditNote } from './CustomerCreditNote.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { InvoiceLoyalty } from './InvoiceLoyalty.js'
import { PointTransaction } from './PointTransaction.js'
import { Activity } from './Activity.js'
import { Customer } from './Customer.js'
import { R, F, Str } from '../../render/runtime.js'

export class EarnedPointsOnReturn {
  static fqcn = 'App\\Support\\EarnedPointsOnReturn'

  static async applies($invoice: any, $basis: any, $source: any, $revisionId: any): Promise<any> {
    if ($basis != null) $basis = R.s($basis)
    $source = R.s($source)
    if ($revisionId != null) $revisionId = R.int($revisionId)
    return (
      R.same($basis, CustomerCreditNote.RETURN) &&
      R.same($source, CustomerInvoices.NOTE_MANUAL) &&
      $revisionId == null &&
      R.int(R.prop($invoice, 'customer_id')) > 0 &&
      R.t(await InvoiceLoyalty.returnRulesOn(R.int(R.prop($invoice, 'business_id')))) &&
      R.cmp(await EarnedPointsOnReturn.earned($invoice), 0) > 0
    )
  }

  static async earned($invoice: any): Promise<any> {
    return R.int(await R.call(R.call($invoice, 'orders', []), 'sum', ['orders.points_earned']))
  }

  static fit($key: any, $room: any = 0): any {
    $key = R.s($key)
    $room = R.int($room)
    return R.cmp(R.add(F.strlen($key), $room), 64) <= 0 ? $key : 'ep:' + R.s(F.sha1($key))
  }

  static kept($earned: any, $totalB: any, $returnedB: any): any {
    $earned = R.int($earned)
    $totalB = R.int($totalB)
    $returnedB = R.int($returnedB)
    return F.intdiv(
      R.num($earned) * R.num(F.max(0, F.min($totalB, R.num($totalB) - R.num($returnedB)))),
      $totalB
    )
  }

  static key($invoice: any, $note: any, $orderId: any): any {
    $orderId = R.int($orderId)
    return EarnedPointsOnReturn.fit(
      'cinv:' +
        R.s(R.prop($invoice, 'id')) +
        ':earned:cn:' +
        R.s(R.prop($note, 'id')) +
        ':o' +
        R.s($orderId),
      6
    )
  }

  static async onShortfall(
    $customer: any,
    $businessId: any,
    $invoiceId: any,
    $orderId: any,
    $shortfall: any,
    $key: any,
    $what: any
  ): Promise<any> {
    $businessId = R.int($businessId)
    if ($invoiceId != null) $invoiceId = R.int($invoiceId)
    $orderId = R.int($orderId)
    $shortfall = R.int($shortfall)
    $key = R.s($key)
    $what = R.s($what)
    await PointTransaction.query().create(
      R.m(
        ['business_id', $businessId],
        ['customer_id', R.prop($customer, 'id')],
        ['customer_invoice_id', $invoiceId],
        ['order_id', $orderId],
        ['shortfall', $shortfall],
        ['type', 'redeem'],
        ['points', 0],
        ['balance_after', R.int(R.prop($customer, 'points'))],
        [
          'note',
          Str.limit(
            'لم يُسحب ' +
              R.s($shortfall) +
              ' نقطة مكتسبة بسبب ' +
              R.s($what) +
              ' لأن الرصيد لا يكفي — بانتظار قرار صاحب النشاط',
            250,
            ''
          ),
        ],
        ['source_key', $key]
      )
    )
    await Activity.log(
      'updated',
      Str.limit(
        'لم يُسحب ' +
          R.s($shortfall) +
          ' نقطة مكتسبة بسبب ' +
          R.s($what) +
          ': رصيد العميل لا يكفي. تمّ الإجراء كاملًا، والعجز بانتظار قرار صاحب النشاط.',
        250,
        ''
      ),
      R.m(
        ['subject_id', $invoiceId ?? $orderId],
        ['subject_type', R.t($invoiceId) ? 'customer_invoice' : 'order'],
        ['business_id', $businessId]
      )
    )
  }

  static async reverse($invoice: any, $note: any, $userId: any = null): Promise<any> {
    let $totalB: any,
      $orders: any,
      $prefix: any,
      $beforeB: any,
      $afterB: any,
      $customer: any,
      $order: any,
      $earned: any,
      $due: any,
      $key: any,
      $take: any
    if ($userId != null) $userId = R.int($userId)
    $totalB = R.int(F.round(R.num(R.prop($invoice, 'total')) * 1000))
    $orders = await R.call(
      R.call(
        R.call(R.call($invoice, 'orders', []), 'where', ['orders.points_earned', '>', 0]),
        'orderBy',
        ['orders.id']
      ),
      'get',
      [R.l('orders.id', 'orders.points_earned')]
    )
    if (
      R.t(R.call($orders, 'isEmpty', [])) ||
      R.cmp($totalB, 0) <= 0 ||
      !R.t(R.prop($invoice, 'customer_id'))
    ) {
      return null
    }
    $prefix = 'cinv:' + R.s(R.prop($invoice, 'id')) + ':earned:cn:' + R.s(R.prop($note, 'id')) + ':'
    if (
      R.t(
        await R.call(
          PointTransaction.query().where('source_key', 'like', R.s($prefix) + '%'),
          'exists',
          []
        )
      )
    ) {
      return null
    }
    $beforeB = R.int(
      F.round(
        R.num(
          await R.call(
            R.call(
              R.call(
                R.call(
                  R.call(
                    R.call(
                      CustomerCreditNote.query().where(
                        'business_id',
                        R.prop($invoice, 'business_id')
                      ),
                      'where',
                      ['customer_invoice_id', R.prop($invoice, 'id')]
                    ),
                    'where',
                    ['source', CustomerInvoices.NOTE_MANUAL]
                  ),
                  'where',
                  ['basis', CustomerCreditNote.RETURN]
                ),
                'whereNull',
                ['revision_id']
              ),
              'where',
              ['id', '<', R.prop($note, 'id')]
            ),
            'sum',
            ['amount']
          )
        ) * 1000
      )
    )
    $afterB = R.add($beforeB, R.int(F.round(R.num(R.prop($note, 'amount')) * 1000)))
    $customer = await R.call(
      R.call(
        R.call(
          R.call(Customer.query().withTrashed(), 'where', [
            'business_id',
            R.prop($invoice, 'business_id'),
          ]),
          'whereKey',
          [R.prop($invoice, 'customer_id')]
        ),
        'lockForUpdate',
        []
      ),
      'first',
      []
    )
    if (!R.t($customer)) {
      return null
    }
    L1: for (const [, v1] of R.each($orders)) {
      $order = v1
      $earned = R.int(R.prop($order, 'points_earned'))
      $due =
        R.num(EarnedPointsOnReturn.kept($earned, $totalB, $beforeB)) -
        R.num(EarnedPointsOnReturn.kept($earned, $totalB, $afterB))
      if (R.cmp($due, 0) <= 0) {
        continue L1
      }
      $key = EarnedPointsOnReturn.key($invoice, $note, R.int(R.prop($order, 'id')))
      $take = F.min($due, F.max(0, R.int(R.prop($customer, 'points'))))
      if (R.cmp($take, 0) > 0) {
        await R.call($customer, 'decrement', ['points', $take])
        await PointTransaction.query().create(
          R.m(
            ['business_id', R.prop($invoice, 'business_id')],
            ['customer_id', R.prop($customer, 'id')],
            ['customer_invoice_id', R.prop($invoice, 'id')],
            ['order_id', R.int(R.prop($order, 'id'))],
            ['type', 'redeem'],
            ['points', -R.num($take)],
            ['balance_after', R.int(R.prop($customer, 'points'))],
            [
              'note',
              Str.limit(
                'عكس نقاط مكتسبة عند البيع بقدر ما رُدّ من الفاتورة ' +
                  R.s(R.prop($invoice, 'number')) +
                  ' بإشعار الدائن ' +
                  R.s(R.prop($note, 'number')),
                250,
                ''
              ),
            ],
            ['source_key', $key]
          )
        )
      }
      if (R.cmp($due, $take) > 0) {
        await EarnedPointsOnReturn.onShortfall(
          $customer,
          R.int(R.prop($invoice, 'business_id')),
          R.int(R.prop($invoice, 'id')),
          R.int(R.prop($order, 'id')),
          R.num($due) - R.num($take),
          R.s($key) + ':short',
          'الفاتورة ' +
            R.s(R.prop($invoice, 'number')) +
            ' بإشعار الدائن ' +
            R.s(R.prop($note, 'number'))
        )
      }
    }
  }
}
R.register(EarnedPointsOnReturn)

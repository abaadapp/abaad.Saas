// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { BoutiqueReturn } from './BoutiqueReturn.js'
import { BoutiqueSheetHold } from './BoutiqueSheetHold.js'
import { BoutiqueInvoiceDues } from './BoutiqueInvoiceDues.js'
import { BoutiqueSettlement } from './BoutiqueSettlement.js'
import { Expense } from './Expense.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { Activity } from './Activity.js'
import { BoutiqueMoney } from './BoutiqueMoney.js'
import { Baisa } from './Baisa.js'
import { BoutiqueComponentDue } from './BoutiqueComponentDue.js'
import { BoutiqueInvoiceLine } from './BoutiqueInvoiceLine.js'
import { OrderItem } from './OrderItem.js'
import { Cheques } from './Cheques.js'
import { R, F, DB } from '../../render/runtime.js'

export class BoutiqueHolds {
  static fqcn = 'App\\Support\\BoutiqueHolds'
  static get DECIDED(): any {
    return R.once(this, 'DECIDED', () =>
      R.l(
        BoutiqueReturn.REDUCED,
        BoutiqueReturn.CLAIM,
        BoutiqueReturn.RECOVERED,
        BoutiqueReturn.SHOP
      )
    )
  }

  static async close($hold: any, $as: any, $note: any, $collected: any): Promise<any> {
    $as = R.s($as)
    if ($note != null) $note = R.s($note)
    $collected = R.t($collected)
    await R.call($hold, 'update', [
      R.m(
        ['closed_at', F.now()],
        ['closed_as', $as],
        ['closed_by', R.call(F.auth(), 'id', [])],
        ['note', $note],
        ['recollected_at', R.t($collected) ? F.now() : null],
        ['live_key', null]
      ),
    ])
  }

  static async covers($lineId: any, $amount: any, $orderItemId: any = null): Promise<any> {
    let $target: any, $hold: any
    if ($lineId != null) $lineId = R.int($lineId)
    $amount = R.num($amount)
    if ($orderItemId != null) $orderItemId = R.int($orderItemId)
    $target =
      $lineId != null
        ? R.m(['boutique_invoice_line_id', $lineId])
        : $orderItemId != null
          ? R.m(['order_item_id', $orderItemId])
          : null
    $hold =
      $target == null
        ? null
        : await R.call(
            R.call(
              R.call(
                R.call(BoutiqueSheetHold.query().where($target), 'whereNotNull', ['withheld_at']),
                'whereNull',
                ['paid_at']
              ),
              'latest',
              ['id']
            ),
            'first',
            []
          )
    return $hold != null && R.cmp(R.add(await BoutiqueHolds.owed($hold), 0.0005), $amount) >= 0
  }

  static async decided($lineId: any, $orderItemId: any = null): Promise<any> {
    let $key: any, $hold: any
    if ($lineId != null) $lineId = R.int($lineId)
    if ($orderItemId != null) $orderItemId = R.int($orderItemId)
    $key =
      $lineId != null
        ? 'line:' + R.s($lineId)
        : $orderItemId != null
          ? 'item:' + R.s($orderItemId)
          : null
    $hold =
      $key == null
        ? null
        : await R.call(
            R.call(BoutiqueSheetHold.query().where('live_key', $key), 'lockForUpdate', []),
            'first',
            []
          )
    if ($hold != null) {
      await BoutiqueHolds.settle(
        $hold,
        await BoutiqueInvoiceDues.collected(R.int(R.prop($hold, 'customer_invoice_id')))
      )
    }
  }

  static key($line: any): any {
    return 'line:' + R.s(R.prop($line, 'id'))
  }

  static async left($hold: any): Promise<any> {
    let $decided: any
    $decided =
      R.num(await BoutiqueHolds.sumOf(BoutiqueHolds.target($hold), BoutiqueHolds.DECIDED)) -
      R.num(R.prop($hold, 'decided_base'))
    return F.max(0, F.round(R.num(R.prop($hold, 'amount')) - R.num($decided), 3))
  }

  static async open($line: any, $payment: any): Promise<any> {
    let $amount: any, $sheet: any
    $amount = F.round(
      R.add(
        R.num(R.prop($line, 'net')) - R.num(R.prop($line, 'returned_net')),
        await BoutiqueHolds.pending(R.prop($line, 'id'))
      ),
      3
    )
    $sheet = await BoutiqueSettlement.query().find(R.prop($line, 'boutique_settlement_id'))
    if (R.cmp($amount, 0) <= 0 || $sheet == null) {
      return null
    }
    await BoutiqueSheetHold.query().create(
      R.m(
        ['business_id', R.prop($line, 'business_id')],
        ['boutique_id', R.prop($line, 'boutique_id')],
        ['boutique_settlement_id', R.prop($sheet, 'id')],
        ['boutique_invoice_line_id', R.prop($line, 'id')],
        ['customer_invoice_id', R.prop($line, 'customer_invoice_id')],
        ['customer_payment_id', R.prop($payment, 'id')],
        ['amount', $amount],
        [
          'decided_base',
          await BoutiqueHolds.sumOf(R.int(R.prop($line, 'id')), BoutiqueHolds.DECIDED),
        ],
        ['why', BoutiqueHolds.why($payment)],
        [
          'paid_before',
          R.prop($sheet, 'expense_id') != null &&
            R.call(
              await R.call(Expense.query().withTrashed(), 'find', [R.prop($sheet, 'expense_id')]),
              'isPaid',
              [],
              true
            ) === true,
        ],
        ['opened_at', F.now()],
        ['live_key', BoutiqueHolds.key($line)]
      )
    )
    await Activity.log(
      'updated',
      'علّق سداد جزءٍ من ورقة البوتيك ' +
        R.s(R.prop($sheet, 'number')) +
        ' — أُلغي تحصيل الفاتورة ' +
        R.s(
          await R.call(
            CustomerInvoice.query().whereKey(R.prop($line, 'customer_invoice_id')),
            'value',
            ['number']
          )
        ),
      R.m(
        ['business_id', R.prop($line, 'business_id')],
        ['subject_id', R.prop($sheet, 'id')],
        ['subject_type', 'boutique_settlement']
      )
    )
  }

  static async openFor(
    $row: any,
    $key: any,
    $target: any,
    $invoiceId: any,
    $payment: any
  ): Promise<any> {
    let $sheet: any, $amount: any, $components: any
    $key = R.s($key)
    $invoiceId = R.int($invoiceId)
    $sheet = await BoutiqueSettlement.query().find(R.prop($row, 'boutique_settlement_id'))
    $amount = R.isA($row, 'App\\Models\\OrderItem')
      ? F.round(
          R.num(
            R.add(
              Baisa.toMoney(R.at(BoutiqueMoney.item($row), 'net')),
              R.num(
                await R.call(
                  R.call(
                    BoutiqueReturn.query().where('order_item_id', R.prop($row, 'id')),
                    'where',
                    ['source', BoutiqueReturn.QUANTITY]
                  ),
                  'sum',
                  ['amount']
                )
              )
            )
          ) - R.num(await BoutiqueHolds.sumOf($target, BoutiqueHolds.DECIDED)),
          3
        )
      : F.round(
          R.num(R.prop($row, 'amount')) +
            R.num(
              await R.call(
                R.call(
                  BoutiqueComponentDue.query().where('reverses_id', R.prop($row, 'id')),
                  'where',
                  ['kind', BoutiqueComponentDue.CREDIT]
                ),
                'sum',
                ['amount']
              )
            ),
          3
        )
    if (R.cmp($amount, 0) <= 0 || $sheet == null) {
      return null
    }
    $components = R.isA($row, 'App\\Models\\BoutiqueComponentDue')
    await BoutiqueSheetHold.query().create(
      R.add(
        $target,
        R.m(
          ['business_id', R.prop($sheet, 'business_id')],
          ['boutique_id', R.prop($row, 'boutique_id')],
          ['boutique_settlement_id', R.prop($sheet, 'id')],
          ['customer_invoice_id', $invoiceId],
          ['customer_payment_id', R.prop($payment, 'id')],
          ['amount', $amount],
          ['decided_base', await BoutiqueHolds.sumOf($target, BoutiqueHolds.DECIDED)],
          ['why', BoutiqueHolds.why($payment)],
          [
            'paid_before',
            R.t($components)
              ? R.prop($sheet, 'components_paid_at') != null
              : R.prop($sheet, 'expense_id') != null &&
                R.call(
                  await R.call(Expense.query().withTrashed(), 'find', [
                    R.prop($sheet, 'expense_id'),
                  ]),
                  'isPaid',
                  [],
                  true
                ) === true,
          ],
          ['opened_at', F.now()],
          ['live_key', $key]
        )
      )
    )
    await Activity.log(
      'updated',
      'علّق سداد جزءٍ من ورقة البوتيك ' +
        R.s(R.prop($sheet, 'number')) +
        ' — أُلغي تحصيل الفاتورة ' +
        R.s(await R.call(CustomerInvoice.query().whereKey($invoiceId), 'value', ['number'])),
      R.m(
        ['business_id', R.prop($sheet, 'business_id')],
        ['subject_id', R.prop($sheet, 'id')],
        ['subject_type', 'boutique_settlement']
      )
    )
  }

  static async owed($hold: any): Promise<any> {
    let $reduced: any
    if (R.prop($hold, 'withheld_at') == null || R.prop($hold, 'paid_at') != null) {
      return 0
    }
    $reduced =
      R.num(await BoutiqueHolds.sumOf(BoutiqueHolds.target($hold), R.l(BoutiqueReturn.REDUCED))) -
      R.num(R.prop($hold, 'reduced_base'))
    return F.max(0, F.round(R.num(R.prop($hold, 'withheld_amount')) - R.num($reduced), 3))
  }

  static async pending($target: any): Promise<any> {
    return await BoutiqueHolds.sumOf($target, R.l(BoutiqueReturn.AWAITING, BoutiqueReturn.REVIEW))
  }

  static async settle($hold: any, $collected: any): Promise<any> {
    let $as: any
    $collected = R.t($collected)
    $as =
      R.cmp(await BoutiqueHolds.left($hold), 0.0005) <= 0
        ? BoutiqueSheetHold.RETURNED
        : R.t($collected) &&
            R.cmp(await BoutiqueHolds.pending(BoutiqueHolds.target($hold)), 0.0005) <= 0
          ? BoutiqueSheetHold.RECOLLECTED
          : null
    if ($as != null) {
      await BoutiqueHolds.close($hold, $as, null, $collected)
    }
  }

  static async sumOf($target: any, $statuses: any): Promise<any> {
    $target = R.t(F.is_int($target)) ? R.m(['boutique_invoice_line_id', $target]) : $target
    if (
      R.at($target, 'boutique_component_due_id') != null ||
      R.at($target, 'boutique_invoice_line_id') != null
    ) {
      return 0
    }
    return F.round(
      R.num(
        await R.call(
          R.call(BoutiqueReturn.query().where($target), 'whereIn', ['status', $statuses]),
          'sum',
          ['amount']
        )
      ),
      3
    )
  }

  static async sync($invoiceId: any, $collected: any, $payment: any = null): Promise<any> {
    let $lines: any, $line: any, $live: any, $last: any
    $invoiceId = R.int($invoiceId)
    $collected = R.t($collected)
    $lines = await R.call(
      R.call(
        R.call(
          BoutiqueInvoiceLine.query().where('customer_invoice_id', $invoiceId),
          'whereNotNull',
          ['boutique_settlement_id']
        ),
        'orderBy',
        ['id']
      ),
      'get',
      []
    )
    L1: for (const [, v1] of R.each($lines)) {
      $line = v1
      $live = await R.call(
        R.call(
          BoutiqueSheetHold.query().where('live_key', BoutiqueHolds.key($line)),
          'lockForUpdate',
          []
        ),
        'first',
        []
      )
      if ($live != null) {
        await BoutiqueHolds.settle($live, $collected)
        continue L1
      }
      $last = await R.call(
        R.call(
          BoutiqueSheetHold.query().where('boutique_invoice_line_id', R.prop($line, 'id')),
          'latest',
          ['id']
        ),
        'first',
        []
      )
      if (R.t($collected)) {
        if ($last != null && R.prop($last, 'recollected_at') == null) {
          await R.call($last, 'update', [R.m(['recollected_at', F.now()])])
        }
        continue L1
      }
      if ($last == null || R.prop($last, 'recollected_at') != null) {
        await BoutiqueHolds.open($line, $payment)
      }
    }
  }

  static async syncOrders($invoiceId: any, $collected: any, $payment: any = null): Promise<any> {
    let $orders: any,
      $items: any,
      $targets: any,
      $key: any,
      $target: any,
      $row: any,
      $live: any,
      $last: any
    $invoiceId = R.int($invoiceId)
    $collected = R.t($collected)
    $orders = await R.call(
      R.call(DB.table('customer_invoice_orders'), 'where', ['customer_invoice_id', $invoiceId]),
      'pluck',
      ['order_id']
    )
    if (R.t(R.call($orders, 'isEmpty', []))) {
      return null
    }
    $items = await R.call(
      R.call(
        R.call(
          R.call(OrderItem.query().whereIn('order_id', $orders), 'whereNotNull', [
            'boutique_policy',
          ]),
          'whereNotNull',
          ['boutique_settlement_id']
        ),
        'orderBy',
        ['id']
      ),
      'get',
      []
    )
    await BoutiqueMoney.preloadNetted(
      $items,
      R.int(await R.call(CustomerInvoice.query().whereKey($invoiceId), 'value', ['business_id']))
    )
    $targets = R.call(
      R.call($items, 'map', [
        ($i: any): any =>
          R.l('item:' + R.s(R.prop($i, 'id')), R.m(['order_item_id', R.prop($i, 'id')]), $i),
      ]),
      'concat',
      [
        R.call(
          await R.call(
            R.call(
              R.call(
                R.call(
                  R.call(BoutiqueComponentDue.query().whereIn('order_id', $orders), 'where', [
                    'waits',
                    true,
                  ]),
                  'where',
                  ['kind', BoutiqueComponentDue.DUE]
                ),
                'whereNotNull',
                ['boutique_settlement_id']
              ),
              'orderBy',
              ['id']
            ),
            'get',
            []
          ),
          'map',
          [
            ($d: any): any =>
              R.l(
                'due:' + R.s(R.prop($d, 'id')),
                R.m(['boutique_component_due_id', R.prop($d, 'id')]),
                $d
              ),
          ]
        ),
      ]
    )
    L2: for (const [, v2] of R.each($targets)) {
      $key = R.at(v2, 0)
      $target = R.at(v2, 1)
      $row = R.at(v2, 2)
      $live = await R.call(
        R.call(BoutiqueSheetHold.query().where('live_key', $key), 'lockForUpdate', []),
        'first',
        []
      )
      if ($live != null) {
        await BoutiqueHolds.settle($live, $collected)
        continue L2
      }
      $last = await R.call(
        R.call(BoutiqueSheetHold.query().where($target), 'latest', ['id']),
        'first',
        []
      )
      if (R.t($collected)) {
        if ($last != null && R.prop($last, 'recollected_at') == null) {
          await R.call($last, 'update', [R.m(['recollected_at', F.now()])])
        }
        continue L2
      }
      if ($last == null || R.prop($last, 'recollected_at') != null) {
        await BoutiqueHolds.openFor($row, $key, $target, $invoiceId, $payment)
      }
    }
  }

  static target($hold: any): any {
    return R.prop($hold, 'boutique_invoice_line_id') != null
      ? R.m(['boutique_invoice_line_id', R.prop($hold, 'boutique_invoice_line_id')])
      : R.prop($hold, 'order_item_id') != null
        ? R.m(['order_item_id', R.prop($hold, 'order_item_id')])
        : R.m(['boutique_component_due_id', R.prop($hold, 'boutique_component_due_id')])
  }

  static why($payment: any): any {
    return F.mb_substr(
      R.prop($payment, 'cancelled_at') != null
        ? F.__('أُلغي سند القبض :number', R.m(['number', R.prop($payment, 'number')]))
        : $payment != null &&
            R.t(Cheques.isCheque(R.s(R.prop($payment, 'method')))) &&
            R.same(R.prop($payment, 'cheque_status'), Cheques.PENDING)
          ? F.__('أُعيد الشيك :number إلى التحصيل', R.m(['number', R.prop($payment, 'number')]))
          : F.__('لم يعد تحصيل الفاتورة مكتملًا'),
      0,
      255
    )
  }
}
R.register(BoutiqueHolds)

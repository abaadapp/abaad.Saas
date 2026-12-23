// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { BilledOrderCancel } from './BilledOrderCancel.js'
import { Order } from './Order.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { CustomerInvoiceItem } from './CustomerInvoiceItem.js'
import { BoutiquePartialReturns } from './BoutiquePartialReturns.js'
import { BoutiqueInvoiceLine } from './BoutiqueInvoiceLine.js'
import { AccountingPolicies } from './AccountingPolicies.js'
import { OrderItem } from './OrderItem.js'
import { CustomerCreditNote } from './CustomerCreditNote.js'
import { R, F, DB } from '../../render/runtime.js'

export class BoutiqueAmountCap {
  static fqcn = 'App\\Support\\BoutiqueAmountCap'
  static get POLICY(): any {
    return R.once(this, 'POLICY', () => 'boutique_order_scoped_notes')
  }
  static get ROUNDING(): any {
    return R.once(this, 'ROUNDING', () => 0.0005)
  }

  static async cancels($orderIds: any): Promise<any> {
    return await R.call(
      await R.call(Order.query().whereIn('id', $orderIds), 'get', []),
      'contains',
      [async ($o: any) => (await BilledOrderCancel.refusal($o)) == null]
    )
  }

  static async held($invoice: any, $items: any = null): Promise<any> {
    let _t1: any, $held: any, $orders: any
    ;((_t1 = await BoutiqueAmountCap.heldParts($invoice, $items)),
      ($held = R.at(_t1, 0)),
      ($orders = R.at(_t1, 1)),
      _t1)
    return R.l($held, $orders)
  }

  static async heldParts($invoice: any, $items: any = null): Promise<any> {
    let $returned: any,
      $lineItems: any,
      $remaining: any,
      $held: any,
      $orders: any,
      $byOrder: any,
      $orderIds: any,
      $paidShare: any,
      $orderItem: any,
      $billed: any,
      $part: any,
      $i: any,
      $now: any,
      $row: any,
      $m: any,
      $l: any,
      $left: any
    $returned = await CustomerInvoices.returnedQuantities($invoice)
    $lineItems = R.call(
      await R.call(
        CustomerInvoiceItem.query().where('customer_invoice_id', R.prop($invoice, 'id')),
        'get',
        [R.l('id', 'quantity', 'unit_price', 'discount', 'line_total', 'order_item_id')]
      ),
      'keyBy',
      ['id']
    )
    $remaining = ($i: any, $left: any): any => {
      $left = R.num($left)
      return R.num(R.prop($i, 'quantity')) <= 0 || R.cmp($left, 0) <= 0
        ? 0
        : F.round(
            R.div(
              R.num(R.prop($i, 'line_total')) * R.num(F.min($left, R.num(R.prop($i, 'quantity')))),
              R.num(R.prop($i, 'quantity'))
            ),
            3
          )
    }
    $held = 0
    $orders = R.l()
    $byOrder = R.l()
    $orderIds = R.call(
      await R.call(
        R.call(DB.table('customer_invoice_orders'), 'where', [
          'customer_invoice_id',
          R.prop($invoice, 'id'),
        ]),
        'pluck',
        ['order_id']
      ),
      'all',
      []
    )
    if (!R.same($orderIds, R.l())) {
      $paidShare = await BoutiqueAmountCap.orderDiscountShares($lineItems)
      L1: for (const [, v1] of R.each(
        await BoutiquePartialReturns.pieceCarriers($invoice, $orderIds)
      )) {
        $orderItem = v1
        $orders = R.put($orders, [R.NEXT], R.int(R.prop($orderItem, 'order_id')))
        $billed = R.call($lineItems, 'filter', [
          (
            ($orderItem: any): any =>
            ($i: any): any =>
              R.same(R.int(R.prop($i, 'order_item_id')), R.int(R.prop($orderItem, 'id')))
          )($orderItem),
        ])
        if (R.t(R.call($billed, 'isEmpty', []))) {
          $part = F.round(
            R.num(R.prop($orderItem, 'total')) *
              R.num(R.at($paidShare, R.int(R.prop($orderItem, 'order_id'))) ?? 1),
            3
          )
          $held = R.add($held, $part)
          $byOrder = R.put(
            $byOrder,
            [R.int(R.prop($orderItem, 'order_id'))],
            R.cp(R.add(R.at($byOrder, R.int(R.prop($orderItem, 'order_id'))) ?? 0, $part))
          )
          continue L1
        }
        L2: for (const [, v2] of R.each($billed)) {
          $i = v2
          $part = F.round(
            R.num(
              $remaining(
                $i,
                F.round(
                  R.num(R.prop($i, 'quantity')) -
                    R.num(R.at($returned, 'i' + R.s(R.prop($i, 'id'))) ?? 0),
                  3
                )
              )
            ) * R.num(R.at($paidShare, R.int(R.prop($orderItem, 'order_id'))) ?? 1),
            3
          )
          $held = R.add($held, $part)
          $byOrder = R.put(
            $byOrder,
            [R.int(R.prop($orderItem, 'order_id'))],
            R.cp(R.add(R.at($byOrder, R.int(R.prop($orderItem, 'order_id'))) ?? 0, $part))
          )
        }
      }
    }
    $now = R.l()
    L3: for (const [, v3] of R.each($items ?? R.l())) {
      $row = v3
      if (
        R.t(F.preg_match('/^([ip])(\\d+)$/', R.s(R.at($row, 'key') ?? ''), (m: any) => ($m = m)))
      ) {
        $now = R.put(
          $now,
          [R.s(R.at($m, 1)) + R.s(R.at($m, 2))],
          R.cp(
            F.round(
              R.num(R.at($row, 'quantity_before') ?? 0) - R.num(R.at($row, 'quantity_after') ?? 0),
              3
            )
          )
        )
      }
    }
    L4: for (const [, v4] of R.each(
      await R.call(
        R.call(
          R.call(
            BoutiqueInvoiceLine.query().where('customer_invoice_id', R.prop($invoice, 'id')),
            'where',
            ['kind', BoutiqueInvoiceLine.LINE]
          ),
          'whereNull',
          ['voided_at']
        ),
        'get',
        []
      )
    )) {
      $l = v4
      $left = F.round(
        R.num(R.prop($l, 'quantity')) -
          R.num(R.prop($l, 'returned_quantity')) -
          R.num(R.at($now, 'i' + R.s(R.prop($l, 'customer_invoice_item_id'))) ?? 0),
        3
      )
      if (
        R.cmp($left, BoutiqueAmountCap.ROUNDING) > 0 &&
        ($i = await R.call($lineItems, 'get', [R.int(R.prop($l, 'customer_invoice_item_id'))])) !=
          null
      ) {
        $held = R.add($held, $remaining($i, $left))
      }
    }
    return R.l(
      F.round(R.cp($held), 3),
      F.array_values(F.array_unique(R.cp($orders))),
      R.cp($byOrder)
    )
  }

  static async normalRooms($invoice: any): Promise<any> {
    let _t1: any,
      $held: any,
      $orders: any,
      $byOrder: any,
      $invoiceRoom: any,
      $rooms: any,
      $order: any,
      $named: any
    if (
      !R.t(
        await AccountingPolicies.on(
          R.int(R.prop($invoice, 'business_id')),
          BoutiqueAmountCap.POLICY
        )
      )
    ) {
      return R.l()
    }
    ;((_t1 = await BoutiqueAmountCap.heldParts($invoice)),
      ($held = R.at(_t1, 0)),
      ($orders = R.at(_t1, 1)),
      ($byOrder = R.at(_t1, 2)),
      _t1)
    $invoiceRoom = F.round(
      F.max(0, R.num(await R.call($invoice, 'amountLeft', [])) - R.num($held)),
      3
    )
    $rooms = R.l()
    L5: for (const [, v5] of R.each(
      await R.call(
        R.call(
          R.call(Order.query().where('business_id', R.prop($invoice, 'business_id')), 'whereIn', [
            'id',
            $orders,
          ]),
          'where',
          ['status', '<>', Order.CANCELLED]
        ),
        'get',
        [R.l('id', 'total')]
      )
    )) {
      $order = v5
      $named = R.num(
        await R.call(
          R.call(DB.table('customer_credit_note_orders'), 'where', [
            'order_id',
            R.prop($order, 'id'),
          ]),
          'sum',
          ['amount']
        )
      )
      $rooms = R.put(
        $rooms,
        [R.int(R.prop($order, 'id'))],
        R.cp(
          F.round(
            F.min(
              $invoiceRoom,
              F.max(
                0,
                R.num(R.prop($order, 'total')) -
                  R.num(R.at($byOrder, R.int(R.prop($order, 'id'))) ?? 0) -
                  R.num($named)
              )
            ),
            3
          )
        )
      )
    }
    return $rooms
  }

  static async orderDiscountShares($lineItems: any): Promise<any> {
    let $byOrder: any, $lines: any, $shares: any, $order: any, $mine: any, $gross: any
    $byOrder = R.call(
      await R.call(
        OrderItem.query().whereIn(
          'id',
          R.call(
            R.call(await R.call($lineItems, 'pluck', ['order_item_id']), 'filter', []),
            'all',
            []
          )
        ),
        'pluck',
        ['order_id', 'id']
      ),
      'all',
      []
    )
    $lines = R.call(
      R.call($lineItems, 'filter', [
        ($i: any): any => R.at($byOrder, R.int(R.prop($i, 'order_item_id'))) != null,
      ]),
      'groupBy',
      [($i: any): any => R.int(R.at($byOrder, R.int(R.prop($i, 'order_item_id'))))]
    )
    $shares = R.l()
    L6: for (const [, v6] of R.each(
      await R.call(
        Order.query().whereIn('id', R.call(R.call($lines, 'keys', []), 'all', [])),
        'get',
        [R.l('id', 'discount')]
      )
    )) {
      $order = v6
      $mine = await R.call($lines, 'get', [R.int(R.prop($order, 'id'))])
      $gross = F.round(
        await R.call($mine, 'sum', [
          ($i: any): any => R.num(R.prop($i, 'unit_price')) * R.num(R.prop($i, 'quantity')),
        ]),
        3
      )
      if (
        R.num(R.prop($order, 'discount')) > 0 &&
        R.cmp($gross, 0) > 0 &&
        R.cmp(
          await R.call($mine, 'sum', [($i: any): any => R.num(R.prop($i, 'discount'))]),
          BoutiqueAmountCap.ROUNDING
        ) <= 0
      ) {
        $shares = R.put(
          $shares,
          [R.int(R.prop($order, 'id'))],
          R.cp(F.max(0, 1 - R.div(R.num(R.prop($order, 'discount')), R.num($gross))))
        )
      }
    }
    return $shares
  }

  static async refusal(
    $invoice: any,
    $items: any,
    $amount: any,
    $forOrderId: any,
    $basis: any = null,
    $tax: any = 0
  ): Promise<any> {
    let _t1: any,
      $held: any,
      $orders: any,
      $byOrder: any,
      $scoped: any,
      $byLines: any,
      $room: any,
      $order: any,
      $named: any,
      $orderRoom: any,
      $taxRoom: any,
      $path: any
    $amount = R.num($amount)
    if ($forOrderId != null) $forOrderId = R.int($forOrderId)
    if ($basis != null) $basis = R.s($basis)
    $tax = R.num($tax)
    ;((_t1 = await BoutiqueAmountCap.heldParts($invoice, $items)),
      ($held = R.at(_t1, 0)),
      ($orders = R.at(_t1, 1)),
      ($byOrder = R.at(_t1, 2)),
      _t1)
    if (R.cmp($held, 0) <= 0) {
      return null
    }
    $scoped = await BoutiqueAmountCap.scopesToNormalLines($invoice, $basis, $forOrderId, $orders)
    $byLines =
      !R.same($orders, R.l()) && R.t(await BoutiquePartialReturns.returnableByLines($invoice))
    if (
      R.t(
        await AccountingPolicies.on(
          R.int(R.prop($invoice, 'business_id')),
          BoutiqueAmountCap.POLICY
        )
      ) &&
      !R.t($scoped) &&
      !R.same($orders, R.l()) &&
      !R.t($byLines) &&
      ($forOrderId == null || F.in_array($forOrderId, $orders, true))
    ) {
      return F.__(
        'على هذه الفاتورة قطعة بوتيك من طلب لا تُرجَع بالبنود الآن، وإلغاء طلبها طريقُها الوحيد — وإشعارٌ بمبلغٍ وحده يغلقه. ألغِ الطلب أوّلًا فيُسأل عن كل قطعة، ثم بِع من جديد ما يبقى مع العميل؛ أو سمِّ في الإشعار طلبًا ليست فيه قطعة بوتيك.'
      )
    }
    $room = F.round(F.max(0, R.num(await R.call($invoice, 'amountLeft', [])) - R.num($held)), 3)
    if (R.t($scoped)) {
      $order = await R.call(
        R.call(Order.query().where('business_id', R.prop($invoice, 'business_id')), 'whereKey', [
          $forOrderId,
        ]),
        'first',
        []
      )
      if ($order != null) {
        $named = await R.call(
          R.call(DB.table('customer_credit_note_orders'), 'where', [
            'order_id',
            R.prop($order, 'id'),
          ]),
          'sum',
          ['amount']
        )
        $orderRoom = F.round(
          F.max(
            0,
            R.num(R.prop($order, 'total')) -
              R.num(R.at($byOrder, R.int(R.prop($order, 'id'))) ?? 0) -
              R.num($named)
          ),
          3
        )
        $taxRoom =
          R.num(R.prop($order, 'total')) > 0
            ? F.round(
                R.div(
                  R.num(R.prop($order, 'tax')) * R.num($orderRoom),
                  R.num(R.prop($order, 'total'))
                ),
                3
              )
            : 0
        if (
          R.cmp(F.round($amount, 3), R.add($orderRoom, BoutiqueAmountCap.ROUNDING)) > 0 ||
          R.cmp(F.round($tax, 3), R.add($taxRoom, BoutiqueAmountCap.ROUNDING)) > 0
        ) {
          return F.__(
            'بقي من بنود الطلب :order العاديّة :room (وضريبتها :tax) — لا يُسمّى عنه خصمٌ أو تصحيحٌ بأكثر، وإلّا مسّ ثمنَ قطعة بوتيك. وخصمٌ على ثمن القطعة نفسِها لا طريقَ له بعد: ينتظر قرار المحاسب في من يتحمّله.',
            R.m(
              ['order', R.prop($order, 'number')],
              ['room', F.number_format($orderRoom, 3)],
              ['tax', F.number_format($taxRoom, 3)]
            )
          )
        }
      }
    }
    if (R.cmp(F.round($amount, 3), R.add($room, BoutiqueAmountCap.ROUNDING)) <= 0) {
      return null
    }
    $path = R.same($orders, R.l())
      ? F.__('أصدر إشعار «إرجاع» وقل في «قطع البوتيك» كم عاد من كل قطعة')
      : R.t($byLines) && R.t(await BoutiqueAmountCap.cancels($orders))
        ? F.__('سمِّ البنود المُرجَعة وحال كل قطعة (الإرجاع بالبنود)، أو ألغِ طلبها')
        : R.t($byLines)
          ? F.__('سمِّ البنود المُرجَعة وحال كل قطعة (الإرجاع بالبنود)')
          : F.__('ألغِ طلب قطعة البوتيك فيُسأل عن كل قطعة')
    if (R.cmp($room, BoutiqueAmountCap.ROUNDING) <= 0) {
      return F.__(
        'ما بقي على هذه الفاتورة (:left) كلُّه ثمنُ قطع بوتيك لم تُرجَع — فلا يُصدَر عليها إشعارٌ بمبلغٍ وحده بأيّ سبب، وإلّا دُفع للبوتيك ثمنُ ما رُدّ للعميل. إن عادت قطعة: :path. وخصمٌ أو تصحيحٌ بمبلغٍ على ثمن قطعة البوتيك لا طريقَ له بعد: ينتظر قرار المحاسب في من يتحمّله.',
        R.m(['left', F.number_format(await R.call($invoice, 'amountLeft', []), 3)], ['path', $path])
      )
    }
    return F.__(
      'على هذه الفاتورة قطعة بوتيك لم تُرجَع قيمتها :held — لا يُصدَر إشعارٌ بمبلغٍ وحده بأكثر من :room، وهو ما بقي للبنود العاديّة. لما زاد: :path. وإلّا دُفع للبوتيك ثمنُ قطعةٍ رُدّت.',
      R.m(['held', F.number_format($held, 3)], ['room', F.number_format($room, 3)], ['path', $path])
    )
  }

  static async scopesToNormalLines(
    $invoice: any,
    $basis: any,
    $forOrderId: any,
    $orders: any = null
  ): Promise<any> {
    if ($basis != null) $basis = R.s($basis)
    if ($forOrderId != null) $forOrderId = R.int($forOrderId)
    if (
      $forOrderId == null ||
      $basis == null ||
      R.same($basis, CustomerCreditNote.RETURN) ||
      !R.t(
        await AccountingPolicies.on(
          R.int(R.prop($invoice, 'business_id')),
          BoutiqueAmountCap.POLICY
        )
      )
    ) {
      return false
    }
    return F.in_array($forOrderId, $orders ?? R.at(await BoutiqueAmountCap.held($invoice), 1), true)
  }
}
R.register(BoutiqueAmountCap)

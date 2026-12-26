// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'
import { PointTransaction as Base } from '../../../invoices/generated/classes/PointTransaction.js'
import { extend } from '../../render/extend.js'

export const PointTransaction: any = extend(
  Base,
  class extends (Base as any) {
    static async record(
      $customer: any,
      $type: any,
      $points: any,
      $balanceAfter: any,
      $orderId: any = null,
      $note: any = null
    ): Promise<any> {
      $type = R.s($type)
      $points = R.int($points)
      $balanceAfter = R.int($balanceAfter)
      if ($orderId != null) $orderId = R.int($orderId)
      if ($note != null) $note = R.s($note)
      return await PointTransaction.query().create(
        R.m(
          ['business_id', R.prop($customer, 'business_id')],
          ['customer_id', R.prop($customer, 'id')],
          ['order_id', $orderId],
          ['type', $type],
          ['points', $type === 'redeem' ? -F.abs($points) : F.abs($points)],
          ['balance_after', $balanceAfter],
          ['note', $note]
        )
      )
    }
  }
)

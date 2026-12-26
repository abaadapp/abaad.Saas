// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'
import { OrderStatus as Base } from '../../../invoices/generated/classes/OrderStatus.js'
import { extend } from '../../render/extend.js'

export const OrderStatus: any = extend(
  Base,
  class extends (Base as any) {
    static get ALL(): any {
      return R.once(this, 'ALL', () =>
        R.l(
          OrderStatus.PENDING,
          OrderStatus.CONFIRMED,
          OrderStatus.PREPARING,
          OrderStatus.READY,
          OrderStatus.OUT_FOR_DELIVERY,
          OrderStatus.DELIVERED,
          OrderStatus.PICKED_UP,
          OrderStatus.DELIVERY_FAILED,
          OrderStatus.COMPLETED,
          OrderStatus.CANCELLED
        )
      )
    }
    static get NEXT(): any {
      return R.once(this, 'NEXT', () =>
        R.m(
          [
            OrderStatus.PENDING,
            R.l(OrderStatus.CONFIRMED, OrderStatus.PREPARING, OrderStatus.CANCELLED),
          ],
          [
            OrderStatus.CONFIRMED,
            R.l(OrderStatus.PREPARING, OrderStatus.READY, OrderStatus.CANCELLED),
          ],
          [
            OrderStatus.PREPARING,
            R.l(OrderStatus.READY, OrderStatus.CONFIRMED, OrderStatus.CANCELLED),
          ],
          [
            OrderStatus.READY,
            R.l(
              OrderStatus.OUT_FOR_DELIVERY,
              OrderStatus.PICKED_UP,
              OrderStatus.COMPLETED,
              OrderStatus.PREPARING,
              OrderStatus.CANCELLED
            ),
          ],
          [
            OrderStatus.OUT_FOR_DELIVERY,
            R.l(OrderStatus.DELIVERED, OrderStatus.DELIVERY_FAILED, OrderStatus.CANCELLED),
          ],
          [
            OrderStatus.DELIVERY_FAILED,
            R.l(
              OrderStatus.OUT_FOR_DELIVERY,
              OrderStatus.READY,
              OrderStatus.PICKED_UP,
              OrderStatus.CANCELLED
            ),
          ],
          [OrderStatus.DELIVERED, R.l(OrderStatus.COMPLETED)],
          [OrderStatus.PICKED_UP, R.l(OrderStatus.COMPLETED)],
          [OrderStatus.COMPLETED, R.l()],
          [OrderStatus.CANCELLED, R.l()]
        )
      )
    }
    static get LEFT_SHOP(): any {
      return R.once(this, 'LEFT_SHOP', () =>
        R.l(
          OrderStatus.OUT_FOR_DELIVERY,
          OrderStatus.DELIVERY_FAILED,
          OrderStatus.DELIVERED,
          OrderStatus.PICKED_UP,
          OrderStatus.COMPLETED
        )
      )
    }

    static canMove($from: any, $to: any): any {
      if ($from != null) $from = R.s($from)
      $to = R.s($to)
      if (!F.in_array($to, OrderStatus.ALL, true)) {
        return false
      }
      if (R.same($from, $to)) {
        return true
      }
      if ($from == null || !(R.at(OrderStatus.NEXT, $from) != null)) {
        return true
      }
      return F.in_array($to, R.at(OrderStatus.NEXT, $from), true)
    }

    static leftShop($status: any): any {
      if ($status != null) $status = R.s($status)
      return $status != null && F.in_array($status, OrderStatus.LEFT_SHOP, true)
    }

    static nextFrom($from: any): any {
      if ($from != null) $from = R.s($from)
      return R.at(OrderStatus.NEXT, $from) ?? OrderStatus.ALL
    }
  }
)

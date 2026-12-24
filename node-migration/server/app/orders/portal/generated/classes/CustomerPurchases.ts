// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R, F, Carbon } from '../../runtime.js'
import { CustomerPurchases as Base } from '../../../../website/front/generated/classes/CustomerPurchases.js'
import { extend } from '../../../render/extend.js'

export const CustomerPurchases: any = extend(
  Base,
  class extends (Base as any) {
    static count($c: any): any {
      return R.int(R.prop($c, 'purchases_count') ?? 0)
    }

    static last($c: any): any {
      let $order: any, $invoice: any, $last: any
      $order =
        R.prop($c, 'last_order_id') != null
          ? R.m(
              ['kind', 'order'],
              ['id', R.int(R.prop($c, 'last_order_id'))],
              ['number', R.prop($c, 'last_order_number')],
              ['amount', F.round(R.num(R.prop($c, 'last_order_total')), 3)],
              ['at', Carbon.parse(R.prop($c, 'last_order_at'))]
            )
          : null
      $invoice =
        R.prop($c, 'last_invoice_id') != null
          ? R.m(
              ['kind', 'invoice'],
              ['id', R.int(R.prop($c, 'last_invoice_id'))],
              ['number', R.prop($c, 'last_invoice_number')],
              ['amount', F.round(R.num(R.prop($c, 'last_invoice_amount')), 3)],
              ['at', R.call(Carbon.parse(R.prop($c, 'last_invoice_on')), 'startOfDay', [])]
            )
          : null
      $last = R.cp(
        $order == null
          ? $invoice
          : $invoice == null
            ? $order
            : R.t(R.call(R.at($invoice, 'at'), 'gte', [R.at($order, 'at')]))
              ? $invoice
              : $order
      )
      if ($last == null) {
        return null
      }
      $last = R.put($last, ['date'], R.cp(R.call(R.at($last, 'at'), 'format', ['Y-m-d'])))
      R.unset($last, ['at'])
      return $last
    }

    static total($c: any): any {
      return F.round(R.num(R.prop($c, 'purchases_total') ?? 0), 3)
    }
  }
)

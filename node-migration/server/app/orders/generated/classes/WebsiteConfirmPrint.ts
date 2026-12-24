// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { SalesChannel } from '../../../invoices/generated/classes/SalesChannel.js'
import { OrderStatus } from './OrderStatus.js'
import { R } from '../../render/runtime.js'

export class WebsiteConfirmPrint {
  static fqcn = 'App\\Support\\WebsiteConfirmPrint'
  static get FLASH(): any {
    return R.once(this, 'FLASH', () => 'website_confirmed')
  }

  static confirmed($order: any, $from: any, $to: any): any {
    if ($from != null) $from = R.s($from)
    $to = R.s($to)
    return (
      R.same(R.prop($order, 'channel'), SalesChannel.WEBSITE) &&
      R.same($from, OrderStatus.PENDING) &&
      R.same($to, OrderStatus.CONFIRMED)
    )
  }

  static flash($order: any, $from: any, $to: any): any {
    if ($from != null) $from = R.s($from)
    $to = R.s($to)
    return R.t(WebsiteConfirmPrint.confirmed($order, $from, $to))
      ? R.m([WebsiteConfirmPrint.FLASH, R.prop($order, 'number')])
      : R.l()
  }
}
R.register(WebsiteConfirmPrint)

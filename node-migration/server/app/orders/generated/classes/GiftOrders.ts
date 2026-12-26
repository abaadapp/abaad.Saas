// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'
import { GiftOrders as Base } from '../../../invoices/generated/classes/GiftOrders.js'
import { extend } from '../../render/extend.js'

export const GiftOrders: any = extend(
  Base,
  class extends (Base as any) {
    static async buyerPhone($order: any, $viewer: any): Promise<any> {
      let _t1: any
      if (
        !R.t(R.prop($order, 'is_gift')) ||
        !R.t(await R.call($viewer, 'allows', ['customers'], true))
      ) {
        return null
      }
      return R.t((_t1 = R.prop(await R.prop($order, 'customer'), 'phone'))) ? _t1 : null
    }
  }
)

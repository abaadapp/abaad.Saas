// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R, DB } from '../../render/runtime.js'

export class CouponLimits {
  static fqcn = 'App\\Support\\CouponLimits'

  static async release($order: any): Promise<any> {
    await R.call(
      R.call(DB.table('coupon_redemptions'), 'where', ['order_id', R.prop($order, 'id')]),
      'delete',
      []
    )
  }
}
R.register(CouponLimits)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { OrderStatus } from './OrderStatus.js'
import { R } from '../../render/runtime.js'
import { Order as Base } from '../../../invoices/generated/classes/Order.js'
import { extend } from '../../render/extend.js'

export const Order: any = extend(
  Base,
  class extends (Base as any) {
    hasLeftShop(): any {
      return (
        R.t(OrderStatus.leftShop(R.prop(this, 'status'))) || R.prop(this, 'left_shop_at') != null
      )
    }
  }
)

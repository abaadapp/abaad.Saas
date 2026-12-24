// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'
import { OrderItemAddon as Base } from '../../../invoices/generated/classes/OrderItemAddon.js'
import { extend } from '../../render/extend.js'

export const OrderItemAddon: any = extend(
  Base,
  class extends (Base as any) {
    orderItem(): any {
      return R.call(this, 'belongsTo', ['App\\Models\\OrderItem'])
    }
  }
)

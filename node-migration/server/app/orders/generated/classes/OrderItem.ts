// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'
import { OrderItem as Base } from '../../../invoices/generated/classes/OrderItem.js'
import { extend } from '../../render/extend.js'

export const OrderItem: any = extend(
  Base,
  class extends (Base as any) {
    lineTotal(): any {
      return F.round(R.num(R.prop(this, 'total')) + R.num(R.prop(this, 'addons_total')), 3)
    }
  }
)

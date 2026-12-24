// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'
import { OrderItemComponent as Base } from '../../../invoices/generated/classes/OrderItemComponent.js'
import { extend } from '../../render/extend.js'

export const OrderItemComponent: any = extend(
  Base,
  class extends (Base as any) {
    static get KINDS(): any {
      return R.once(this, 'KINDS', () =>
        R.l(OrderItemComponent.FLOWER, OrderItemComponent.PACKAGING)
      )
    }
    static get PACKAGING(): any {
      return R.once(this, 'PACKAGING', () => 'packaging')
    }
    static get FLOWER(): any {
      return R.once(this, 'FLOWER', () => 'flower')
    }
  }
)

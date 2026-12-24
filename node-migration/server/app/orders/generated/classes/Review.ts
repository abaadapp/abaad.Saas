// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'
import { Review as Base } from '../../../invoices/generated/classes/Review.js'
import { extend } from '../../render/extend.js'

export const Review: any = extend(
  Base,
  class extends (Base as any) {
    orderItem(): any {
      return R.call(this, 'belongsTo', ['App\\Models\\OrderItem'])
    }
  }
)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Business } from '../../../invoices/generated/classes/Business.js'
import { R, RuntimeException } from '../../render/runtime.js'
import { BilledOrderCancel as Base } from '../../../invoices/generated/classes/BilledOrderCancel.js'
import { extend } from '../../render/extend.js'

export const BilledOrderCancel: any = extend(
  Base,
  class extends (Base as any) {
    static async assertUnderLock($order: any): Promise<any> {
      let $why: any
      await R.call(
        R.call(Business.query().whereKey(R.prop($order, 'business_id')), 'lockForUpdate', []),
        'first',
        []
      )
      if (R.t(($why = await BilledOrderCancel.refusal($order)))) {
        R.raise(new RuntimeException($why))
      }
    }
  }
)

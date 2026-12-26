// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'
import { Transaction as Base } from '../../../invoices/generated/classes/Transaction.js'
import { extend } from '../../render/extend.js'

export const Transaction: any = extend(
  Base,
  class extends (Base as any) {
    static get SETTLEMENT_KINDS(): any {
      return R.once(this, 'SETTLEMENT_KINDS', () =>
        R.l(Transaction.ORDER_BALANCE, Transaction.ORDER_REFUND)
      )
    }
  }
)

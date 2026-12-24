// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'
import { BoutiqueSwitches as Base } from '../../../invoices/generated/classes/BoutiqueSwitches.js'
import { extend } from '../../render/extend.js'

export const BoutiqueSwitches: any = extend(
  Base,
  class extends (Base as any) {
    static get CASH_ROWS(): any {
      return R.once(this, 'CASH_ROWS', () => 'boutique_cash_rows')
    }
    static get SALE_ACCRUAL(): any {
      return R.once(this, 'SALE_ACCRUAL', () => 'boutique_sale_accrual')
    }
  }
)

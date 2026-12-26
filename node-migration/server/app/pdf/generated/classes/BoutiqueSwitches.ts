// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { AccountingPolicies } from './AccountingPolicies.js'
import { R } from '../../runtime/index.js'

export class BoutiqueSwitches {
  static fqcn = 'App\\Support\\BoutiqueSwitches'
  static get LINE_ROUNDING(): any {
    return R.once(this, 'LINE_ROUNDING', () => 'boutique_line_rounding')
  }
  static get INVOICE_DUES(): any {
    return R.once(this, 'INVOICE_DUES', () => 'boutique_invoice_dues')
  }

  static async on($businessId: any, $key: any): Promise<any> {
    $businessId = R.int($businessId)
    $key = R.s($key)
    return await AccountingPolicies.on($businessId, $key)
  }
}
R.register(BoutiqueSwitches)

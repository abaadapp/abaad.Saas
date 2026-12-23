// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { AccountingPolicies } from './AccountingPolicies.js'
import { R } from '../../render/runtime.js'

export class BoutiqueSwitches {
  static fqcn = 'App\\Support\\BoutiqueSwitches'
  static get INVOICE_DUES(): any {
    return R.once(this, 'INVOICE_DUES', () => 'boutique_invoice_dues')
  }
  static get INVOICE_PIECES(): any {
    return R.once(this, 'INVOICE_PIECES', () => 'boutique_invoice_pieces')
  }
  static get LINE_ROUNDING(): any {
    return R.once(this, 'LINE_ROUNDING', () => 'boutique_line_rounding')
  }
  static get COMMISSION_BEFORE_VAT(): any {
    return R.once(this, 'COMMISSION_BEFORE_VAT', () => 'boutique_commission_before_vat')
  }
  static get AGREED_PRICE(): any {
    return R.once(this, 'AGREED_PRICE', () => 'boutique_agreed_price')
  }

  static async on($businessId: any, $key: any): Promise<any> {
    $businessId = R.int($businessId)
    $key = R.s($key)
    return await AccountingPolicies.on($businessId, $key)
  }
}
R.register(BoutiqueSwitches)

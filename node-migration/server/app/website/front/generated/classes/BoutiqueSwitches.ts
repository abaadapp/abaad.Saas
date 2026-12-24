// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class BoutiqueSwitches {
  static fqcn = "App\\Support\\BoutiqueSwitches"
  static get COMMISSION_BEFORE_VAT(): any { return R.once(this, 'COMMISSION_BEFORE_VAT', () => "boutique_commission_before_vat") }
  static get AGREED_PRICE(): any { return R.once(this, 'AGREED_PRICE', () => "boutique_agreed_price") }
  static get SALE_ACCRUAL(): any { return R.once(this, 'SALE_ACCRUAL', () => "boutique_sale_accrual") }
}
R.register(BoutiqueSwitches)

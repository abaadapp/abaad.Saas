// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { BoutiqueSwitches } from './BoutiqueSwitches.js'
import { AccountingPolicies } from './AccountingPolicies.js'
import { Vat } from './Vat.js'
import { R, F } from '../../runtime/index.js'

export class BoutiqueMoney {
  static fqcn = "App\\Support\\BoutiqueMoney"
  static get BEFORE_VAT(): any { return R.once(this, 'BEFORE_VAT', () => "before_vat") }
  static get AS_RECORDED(): any { return R.once(this, 'AS_RECORDED', () => "as_recorded") }

  static async rule($businessId: any, $at: any = null): Promise<any> {
let $since: any; $businessId = R.int($businessId); 
$since = (await AccountingPolicies.since($businessId, BoutiqueSwitches.COMMISSION_BEFORE_VAT));
return ((($since != null) && R.t(R.call($since, "lte", [($at ?? F.now())]))) ? BoutiqueMoney.BEFORE_VAT : BoutiqueMoney.AS_RECORDED);
  }

  static async vatInside($businessId: any, $product: any, $rule: any): Promise<any> {
let $rate: any; $businessId = R.int($businessId); $rule = R.s($rule); 
if ((!R.same($rule, BoutiqueMoney.BEFORE_VAT) || !R.t((await Vat.inclusive($businessId))))) {
return null;
}
$rate = (await Vat.rateFor($product, $businessId));
return ((R.cmp($rate, 0) > 0) ? F.round($rate, 2) : null);
  }
}
R.register(BoutiqueMoney)

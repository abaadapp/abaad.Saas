// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class Amount {
  static fqcn = "App\\Support\\Paymob\\Amount"
  static get THREE(): any { return R.once(this, 'THREE', () => R.l("OMR", "KWD", "BHD", "JOD", "TND", "LYD", "IQD")) }
  static get ZERO(): any { return R.once(this, 'ZERO', () => R.l("JPY", "KRW", "VND", "CLP", "ISK", "UGX", "XAF", "XOF")) }

  static decimals($currency: any): any {
let $code: any; $currency = R.s($currency); 
$code = F.strtoupper(F.trim($currency));
return ((F.in_array($code, Amount.THREE, true)) ? 3 : (F.in_array($code, Amount.ZERO, true)) ? 0 : 2);
  }

  static fromMinor($minor: any, $currency: any): any {
let $decimals: any; $minor = R.int($minor); $currency = R.s($currency); 
$decimals = Amount.decimals($currency);
return F.round(R.div(R.num($minor), R.num((10 ** R.num($decimals)))), $decimals);
  }

  static toMinor($amount: any, $currency: any): any {
let $factor: any; $currency = R.s($currency); 
$factor = (10 ** R.num(Amount.decimals($currency)));
return R.int(F.round((F.round(R.num($amount), Amount.decimals($currency)) * R.num($factor))));
  }
}
R.register(Amount)

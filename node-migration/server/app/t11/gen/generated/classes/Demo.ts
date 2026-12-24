// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { Setting } from './Setting.js'
import { Currency } from './Currency.js'
import { R, F } from '../../runtime/index.js'

export class Demo {
  static fqcn = "App\\Support\\Demo"
  static get SYMBOLS(): any { return R.once(this, 'SYMBOLS', () => R.m(["OMR", "ر.ع"], ["AED", "د.إ"], ["SAR", "ر.س"], ["KWD", "د.ك"], ["BHD", "د.ب"], ["QAR", "ر.ق"], ["JOD", "د.أ"], ["EGP", "ج.م"], ["USD", "$"], ["EUR", "€"], ["GBP", "£"])) }

  static async bid(): Promise<any> {
let $u: any; 
$u = R.call(F.auth(), "user", []);
if ((R.t($u) && R.t(R.prop($u, "business_id")))) {
return R.int(R.prop($u, "business_id"));
}
if ((R.t(R.call(F.app(), "runningInConsole", [])) && !R.t(R.call(F.app(), "runningUnitTests", [])))) {
return R.int(((await Business.query().min("id")) ?? 0));
}
return 0;
  }

  static async currencyFor($businessId: any): Promise<any> {
let $settings: any, $row: any, _t1: any, $cur: any, $code: any; $businessId = R.int($businessId); 
$settings = R.call((await R.call(Setting.query().where("business_id", $businessId), "pluck", ["value", "key"])), "all", []);
$row = (await R.call(R.call(Currency.query().where("business_id", $businessId), "where", ["is_base", true]), "first", []));
if (R.t($row)) {
$cur = R.m(["code", R.prop($row, "code")], ["symbol", (R.t(_t1 = R.prop($row, "symbol")) ? _t1 : R.prop($row, "code"))], ["rate", R.num(R.prop($row, "rate"))], ["is_base", true]);
} else {
$code = F.strtoupper(F.trim(R.s((R.at($settings, "currency") ?? ""))));
$code = (R.t(F.preg_match("/^[A-Z]{3}$/", $code)) ? $code : "OMR");
$cur = R.m(["code", $code], ["symbol", (R.at(Demo.SYMBOLS, $code) ?? $code)], ["rate", 1], ["is_base", true]);
}
return Demo.withFormat($cur, $settings);
  }

  static ln($ar: any, $en: any): any {
if ($ar != null) $ar = R.s($ar); if ($en != null) $en = R.s($en); 
return (((R.call(F.app(), "getLocale", []) === "en") && F.filled($en)) ? $en : R.s($ar));
  }

  static withFormat($cur: any, $settings: any): any {
let $fallback: any, $set: any; 
$fallback = (F.in_array(R.at($cur, "code"), R.l("OMR", "KWD", "BHD"), true) ? 3 : 2);
$set = (R.at($settings, "decimals") ?? null);
return R.add($cur, R.m(["decimals", ((($set == null) || ($set === "")) ? $fallback : F.max(0, F.min(4, R.int($set))))], ["before", ((R.at($settings, "symbol_pos") ?? "after") === "before")]));
  }
}
R.register(Demo)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { Setting } from './Setting.js'
import { Currency } from './Currency.js'
import { Vat } from './Vat.js'
import { R, F, Carbon } from '../../runtime/index.js'

export class Demo {
  static fqcn = "App\\Support\\Demo"
  static get SYMBOLS(): any { return R.once(this, 'SYMBOLS', () => R.m(["OMR", "ر.ع"], ["AED", "د.إ"], ["SAR", "ر.س"], ["KWD", "د.ك"], ["BHD", "د.ب"], ["QAR", "ر.ق"], ["JOD", "د.أ"], ["EGP", "ج.م"], ["USD", "$"], ["EUR", "€"], ["GBP", "£"])) }
  static get WEEK_START(): any { return R.once(this, 'WEEK_START', () => Carbon.SUNDAY) }
  static get RANGES(): any { return R.once(this, 'RANGES', () => R.l("today", "week", "month", "year", "all")) }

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

  static async business($id: any): Promise<any> {
let $business: any; 
$business = (F.is_numeric($id) ? (await R.call(Business.query().with("plan"), "find", [R.int($id)])) : null);
return (R.t($business) ? (await Demo.businessRow($business)) : R.l());
  }

  static async businessRow($b: any): Promise<any> {

return R.m(["id", R.prop($b, "id")], ["name", R.prop($b, "name")], ["name_en", R.prop($b, "name_en")], ["type", R.prop($b, "type")], ["owner", R.prop($b, "owner_name")], ["phone", R.prop($b, "phone")], ["email", R.prop($b, "email")], ["plan", (R.prop((await R.prop($b, "plan")), "name") ?? "—")], ["status", R.prop($b, "status")], ["registered", (R.call(F.optional(R.prop($b, "starts_at")), "format", ["Y-m-d"]) ?? "—")], ["branches", R.prop($b, "branches_count")], ["logo", R.prop($b, "logo")], ["city", R.prop($b, "city")], ["country", R.prop($b, "country")]);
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

  static range($range: any, $fallback: any = "month"): any {
if ($range != null) $range = R.s($range); $fallback = R.s($fallback); 
return (F.in_array($range, Demo.RANGES, true) ? $range : $fallback);
  }

  static rangeLabel($range: any): any {
let _t1: any, _t2: any, $name: any, $start: any; if ($range != null) $range = R.s($range); 
(_t1 = (_t2 = Demo.range($range), (_t2 === "today") ? R.l(F.__("اليوم"), R.call(F.now(), "startOfDay", [])) : (_t2 === "week") ? R.l(F.__("هذا الأسبوع"), R.call(F.now(), "startOfWeek", [Demo.WEEK_START])) : (_t2 === "year") ? R.l(F.__("هذه السنة"), R.call(F.now(), "startOfYear", [])) : (_t2 === "all") ? R.l(F.__("كل الفترات"), null) : R.l(F.__("هذا الشهر"), R.call(F.now(), "startOfMonth", []))), $name = R.at(_t1, 0), $start = R.at(_t1, 1), _t1);
return (R.t($start) ? (((((R.s($name) + " (") + R.s(R.call($start, "format", ["Y-m-d"]))) + " — ") + R.s(R.call(F.now(), "format", ["Y-m-d"]))) + ")") : $name);
  }

  static async vatSettings($businessId: any = null): Promise<any> {
let $bid: any, $get: any; if ($businessId != null) $businessId = R.int($businessId); 
$bid = ($businessId ?? (await Demo.bid()));
$get = (async ($k: any, $d: any) => ((await R.call(R.call(Setting.query().where("business_id", $bid), "where", ["key", $k]), "value", ["value"])) ?? $d));
if (!R.t((await Vat.enabled($bid)))) {
return R.m(["rate", 0], ["number", ""]);
}
return R.m(["rate", R.num((await $get("vat_rate", 5)))], ["number", (await $get("vat_number", ""))]);
  }

  static withFormat($cur: any, $settings: any): any {
let $fallback: any, $set: any; 
$fallback = (F.in_array(R.at($cur, "code"), R.l("OMR", "KWD", "BHD"), true) ? 3 : 2);
$set = (R.at($settings, "decimals") ?? null);
return R.add($cur, R.m(["decimals", ((($set == null) || ($set === "")) ? $fallback : F.max(0, F.min(4, R.int($set))))], ["before", ((R.at($settings, "symbol_pos") ?? "after") === "before")]));
  }
}
R.register(Demo)

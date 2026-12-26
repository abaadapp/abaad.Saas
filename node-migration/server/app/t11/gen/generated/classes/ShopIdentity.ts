// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class ShopIdentity {
  static fqcn = "App\\Support\\ShopIdentity"
  static get PLACEHOLDERS(): any { return R.once(this, 'PLACEHOLDERS', () => R.l("متجري", "My store", "نظام Abad POS", "Abad POS system")) }

  static confirmed($business: any): any {
let $name: any; 
if (($business == null)) {
return false;
}
if ((R.prop($business, "identity_confirmed_at") != null)) {
return true;
}
$name = F.trim(R.s(R.prop($business, "name")));
return (($name !== "") && !F.in_array($name, ShopIdentity.PLACEHOLDERS, true));
  }

  static async context($business: any): Promise<any> {
let $steps: any; 
if ((($business == null) || R.t(ShopIdentity.confirmed($business)))) {
return null;
}
$steps = (await ShopIdentity.steps($business));
return R.m(["done", F.count(F.array_filter($steps, (($s: any): any => R.at($s, "done"))))], ["total", F.count($steps)], ["missing", F.array_values(F.array_map((($s: any): any => R.at($s, "label")), F.array_filter($steps, (($s: any): any => !R.t(R.at($s, "done"))))))]);
  }

  static async steps($business: any): Promise<any> {
let $bid: any, $settings: any, $name: any, $vatAnswered: any; 
$bid = R.int(R.prop($business, "id"));
$settings = (await R.call(R.call(Setting.query().where("business_id", $bid), "whereIn", ["key", R.l("vat_number", "vat_enabled")]), "pluck", ["value", "key"]));
$name = F.trim(R.s(R.prop($business, "name")));
$vatAnswered = ((F.trim(R.s((R.at($settings, "vat_number") ?? ""))) !== "") || (R.s((R.at($settings, "vat_enabled") ?? "1")) === "0"));
return R.l(R.m(["key", "name"], ["label", F.__("اسم المتجر")], ["done", (($name !== "") && !F.in_array($name, ShopIdentity.PLACEHOLDERS, true))], ["required", true]), R.m(["key", "vat"], ["label", F.__("الرقم الضريبي")], ["done", $vatAnswered], ["required", false]), R.m(["key", "phone"], ["label", F.__("رقم الهاتف")], ["done", (F.trim(R.s(R.prop($business, "phone"))) !== "")], ["required", false]), R.m(["key", "address"], ["label", F.__("العنوان")], ["done", (F.trim(R.s(R.prop($business, "address"))) !== "")], ["required", false]), R.m(["key", "logo"], ["label", F.__("الشعار")], ["done", (F.trim(R.s(R.prop($business, "logo"))) !== "")], ["required", false]));
  }
}
R.register(ShopIdentity)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { FlowerOrder } from './FlowerOrder.js'
import { Business } from './Business.js'
import { PricingPolicy } from './PricingPolicy.js'
import { Catalog } from './Catalog.js'
import { Entitlements } from './Entitlements.js'
import { R, F, Rule } from '../../runtime/index.js'

export class GiftOrders {
  static fqcn = "App\\Support\\Store\\GiftOrders"

  static async after($v: any, $businessId: any, $payload: any): Promise<any> {
$businessId = R.int($businessId); 
if (!R.t((await GiftOrders.wanted($businessId, $payload)))) {
return null;
}
if ((GiftOrders.text((R.at($payload, "recipient_name") ?? "")) === "")) {
R.call(R.call($v, "errors", []), "add", ["recipient_name", F.__("اكتب اسم المستلم.")]);
}
if ((GiftOrders.text((R.at($payload, "recipient_phone") ?? "")) === "")) {
R.call(R.call($v, "errors", []), "add", ["recipient_phone", F.__("اكتب رقم المستلم.")]);
}
  }

  static async columns($businessId: any, $form: any): Promise<any> {
let $occasion: any, $custom: any; $businessId = R.int($businessId); 
if (!R.t((await GiftOrders.wanted($businessId, $form)))) {
return R.l();
}
$occasion = GiftOrders.text((R.at($form, "occasion") ?? ""));
$custom = GiftOrders.text((R.at($form, "occasion_text") ?? ""));
return R.m(["is_gift", true], ["hide_sender", F.filter_var((R.at($form, "hide_sender") ?? false), 258)], ["occasion_type", (($occasion !== "") ? $occasion : null)], ["occasion_text", ((($occasion === "other") && ($custom !== "")) ? $custom : null)], ["recipient_location_mode", null]);
  }

  static occasionLabel($order: any): any {

if (((R.prop($order, "occasion_type") === "other") && F.filled(R.prop($order, "occasion_text")))) {
return ((R.s(F.__("أخرى")) + ": ") + R.s(R.prop($order, "occasion_text")));
}
return FlowerOrder.occasionLabel(R.prop($order, "occasion_type"));
  }

  static occasionOptions(): any {

return F.array_map((($k: any): any => R.m(["value", $k], ["label", F.__(R.at(FlowerOrder.OCCASION_LABELS, $k))])), FlowerOrder.OCCASIONS);
  }

  static async on($businessId: any): Promise<any> {
let $business: any; $businessId = R.int($businessId); 
$business = (await Business.query().find($businessId));
if (($business == null)) {
return false;
}
if (R.t(PricingPolicy.isAddons($business))) {
return (await Entitlements.has($business, Catalog.GIFT_ORDERS));
}
return (R.t(R.prop($business, "gift_orders_enabled")) || R.t((await Entitlements.has($business, Catalog.GIFT_ORDERS))));
  }

  static async rules($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
if (!R.t((await GiftOrders.on($businessId)))) {
return R.l();
}
return R.m(["is_gift", R.l("nullable", "boolean")], ["occasion", R.l("nullable", Rule.in(FlowerOrder.OCCASIONS))], ["occasion_text", R.l("nullable", "string", ("max:" + R.s(FlowerOrder.CUSTOM_LABEL_MAX)))], ["hide_sender", R.l("nullable", "boolean")]);
  }

  static text($value: any): any {

return (R.t(F.is_scalar($value)) ? F.trim(R.s($value)) : "");
  }

  static async wanted($businessId: any, $payload: any): Promise<any> {
$businessId = R.int($businessId); 
return (R.t((await GiftOrders.on($businessId))) && R.t(F.filter_var((R.at($payload, "is_gift") ?? false), 258)));
  }
}
R.register(GiftOrders)

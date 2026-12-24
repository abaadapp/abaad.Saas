// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { MarketingSettings } from './MarketingSettings.js'
import { FlowerOrder } from './FlowerOrder.js'
import { DeliverySchedule } from './DeliverySchedule.js'
import { R, F } from '../../runtime/index.js'

export class CheckoutFields {
  static fqcn = "App\\Support\\Store\\CheckoutFields"
  static get FIELDS(): any { return R.once(this, 'FIELDS', () => R.l("area", "address", "date", "slot", "recipient", "promo")) }
  static get DEFAULT_MAX_DAYS(): any { return R.once(this, 'DEFAULT_MAX_DAYS', () => 60) }
  static get OFF(): any { return R.once(this, 'OFF', () => "off") }
  static get REQUIRED(): any { return R.once(this, 'REQUIRED', () => "required") }
  static get STATES(): any { return R.once(this, 'STATES', () => R.l(CheckoutFields.OFF, CheckoutFields.OPTIONAL, CheckoutFields.REQUIRED)) }
  static get OPTIONAL(): any { return R.once(this, 'OPTIONAL', () => "optional") }

  static async all($businessId: any, $schedule: any = true): Promise<any> {
let $out: any, $field: any; $businessId = R.int($businessId); $schedule = R.t($schedule); 
$out = R.l();
L1: for (const [, v1] of R.each(CheckoutFields.FIELDS)) {
$field = v1;
$out = R.put($out, [$field], R.cp((await CheckoutFields.state($businessId, $field, $schedule))));
}
return $out;
  }

  static async fulfilments($businessId: any): Promise<any> {
let $raw: any, $picked: any, _t1: any; $businessId = R.int($businessId); 
$raw = R.s((R.at((await MarketingSettings.group($businessId, "website")), "store_fulfil") ?? ""));
$picked = F.array_values(F.array_intersect(FlowerOrder.FULFILLMENT, F.array_map("trim", F.explode(",", $raw))));
return (R.t(_t1 = $picked) ? _t1 : FlowerOrder.FULFILLMENT);
  }

  static async legacy($businessId: any, $field: any, $site: any): Promise<any> {
$businessId = R.int($businessId); $field = R.s($field); 
if (($field === "area")) {
return ((F.trim(R.s((R.at($site, "store_delivery_areas") ?? ""))) === "") ? CheckoutFields.OPTIONAL : CheckoutFields.REQUIRED);
}
return ((await F.in_array($field, R.l("address", "date"), true)) ? CheckoutFields.REQUIRED : CheckoutFields.OPTIONAL);
  }

  static async maxDays($businessId: any): Promise<any> {
let $raw: any; $businessId = R.int($businessId); 
$raw = F.trim(R.s((R.at((await MarketingSettings.group($businessId, "website")), "store_max_days") ?? "")));
if ((($raw === "") || !F.is_numeric($raw))) {
return CheckoutFields.DEFAULT_MAX_DAYS;
}
return F.max(0, F.min(365, R.int($raw)));
  }

  static async requires($businessId: any, $field: any): Promise<any> {
$businessId = R.int($businessId); $field = R.s($field); 
return R.same((await CheckoutFields.state($businessId, $field)), CheckoutFields.REQUIRED);
  }

  static async shows($businessId: any, $field: any): Promise<any> {
$businessId = R.int($businessId); $field = R.s($field); 
return !R.same((await CheckoutFields.state($businessId, $field)), CheckoutFields.OFF);
  }

  static async state($businessId: any, $field: any, $schedule: any = true): Promise<any> {
let $site: any, $raw: any; $businessId = R.int($businessId); $field = R.s($field); $schedule = R.t($schedule); 
$site = (await MarketingSettings.group($businessId, "website"));
if (((R.t($schedule) && (await F.in_array($field, R.l("date", "slot"), true))) && ((R.at($site, DeliverySchedule.ON) ?? "0") === "1"))) {
return CheckoutFields.REQUIRED;
}
$raw = F.trim(R.s((R.at($site, ("store_field_" + R.s($field))) ?? "")));
if (F.in_array($raw, CheckoutFields.STATES, true)) {
return $raw;
}
return (await CheckoutFields.legacy($businessId, $field, $site));
  }
}
R.register(CheckoutFields)

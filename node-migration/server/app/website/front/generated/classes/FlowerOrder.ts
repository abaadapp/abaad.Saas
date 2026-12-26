// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class FlowerOrder {
  static fqcn = "App\\Support\\FlowerOrder"
  static get DELIVERY(): any { return R.once(this, 'DELIVERY', () => "delivery") }
  static get CUSTOM_LABEL_MAX(): any { return R.once(this, 'CUSTOM_LABEL_MAX', () => 40) }
  static get PICKUP(): any { return R.once(this, 'PICKUP', () => "pickup") }
  static get FIELDS(): any { return R.once(this, 'FIELDS', () => R.l("fulfillment_type", "recipient_name", "recipient_phone", "scheduled_for", "occasion_type", "card_message", "sender_name", "hide_sender", "delivery_address", "delivery_notes", "internal_notes")) }
  static get FULFILLMENT(): any { return R.once(this, 'FULFILLMENT', () => R.l(FlowerOrder.PICKUP, FlowerOrder.DELIVERY)) }
  static get CARD_MAX(): any { return R.once(this, 'CARD_MAX', () => 500) }
  static get OCCASION_LABELS(): any { return R.once(this, 'OCCASION_LABELS', () => R.m(["birthday", "عيد ميلاد"], ["anniversary", "ذكرى سنوية"], ["graduation", "تخرّج"], ["wedding", "زواج"], ["newborn", "مولود جديد"], ["congratulations", "تهنئة"], ["apology", "اعتذار"], ["thank_you", "شكر"], ["love", "حبّ"], ["other", "أخرى"])) }
  static get OCCASIONS(): any { return R.once(this, 'OCCASIONS', () => R.l("birthday", "anniversary", "graduation", "wedding", "newborn", "congratulations", "apology", "thank_you", "love", "other")) }
  static get PHONE_RULE(): any { return R.once(this, 'PHONE_RULE', () => R.l("nullable", "string", "max:32", "regex:/^[0-9+()\\-\\s]{8,}$/")) }

  static async attributes($data: any): Promise<any> {
let $out: any, $field: any, $f: any; 
$out = R.l();
L1: for (const [, v1] of R.each(FlowerOrder.FIELDS)) {
$field = v1;
if (!(await F.array_key_exists($field, $data))) {
continue L1;
}
$out = R.put($out, [$field], R.cp(R.at($data, $field)));
}
if (F.array_key_exists("hide_sender", $data)) {
$out = R.put($out, ["hide_sender"], R.t(R.at($data, "hide_sender")));
}
L2: for (const [, v2] of R.each(R.l("recipient_name", "recipient_phone", "delivery_address", "card_message", "sender_name", "delivery_notes", "internal_notes", "occasion_type", "fulfillment_type"))) {
$f = v2;
if (((F.array_key_exists($f, R.cp($out)) && (R.at($out, $f) != null)) && (F.trim(R.s(R.at($out, $f))) === ""))) {
$out = R.put($out, [$f], null);
}
}
return $out;
  }

  static occasionLabel($value: any): any {
if ($value != null) $value = R.s($value); 
if (F.blank($value)) {
return null;
}
return ((R.at(FlowerOrder.OCCASION_LABELS, $value) != null) ? F.__(R.at(FlowerOrder.OCCASION_LABELS, $value)) : $value);
  }
}
R.register(FlowerOrder)

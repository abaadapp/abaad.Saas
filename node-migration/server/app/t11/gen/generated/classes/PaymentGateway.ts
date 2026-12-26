// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class PaymentGateway extends R.Model {
  static fqcn = "App\\Models\\PaymentGateway"
  static meta = {"table":"payment_gateways","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","secret_key":"encrypted","hmac_secret":"encrypted","api_key":"encrypted","active":"boolean"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\PaymentGateway","foreign":"payment_gateway_id","fillable":[],"with":[],"appends":[],"events":false}
  static get PAYMOB(): any { return R.once(this, 'PAYMOB', () => "paymob") }
  static get LIVE(): any { return R.once(this, 'LIVE', () => "live") }
  static get MODES(): any { return R.once(this, 'MODES', () => R.l(PaymentGateway.TEST, PaymentGateway.LIVE)) }
  static get TEST(): any { return R.once(this, 'TEST', () => "test") }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  isLive(): any {

return R.same(R.prop(this, "mode"), PaymentGateway.LIVE);
  }

  linkMethodIds(): any {
let $apple: any; 
$apple = F.trim(R.s(R.prop(this, "apple_pay_integration_id")));
return F.array_values(F.array_filter(R.call(this, "paymentMethodIds", []), (($id: any): any => { $id = R.int($id); return ((R.t(R.call(this, "isLive", [])) || ($apple === "")) || !R.same($id, R.int($apple))) })));
  }

  linksReady(): any {

return ((R.t(R.call(this, "ready", [])) && F.filled(R.prop(this, "api_key"))) && F.in_array(R.prop(this, "mode"), PaymentGateway.MODES, true));
  }

  paymentMethodIds(): any {
let $ids: any, $raw: any; 
$ids = R.l();
L1: for (const [, v1] of R.each(R.l(R.prop(this, "card_integration_id"), R.prop(this, "omannet_integration_id"), R.prop(this, "apple_pay_integration_id")))) {
$raw = v1;
$raw = F.trim(R.s($raw));
if (((($raw !== "") && R.t(F.ctype_digit($raw))) && (R.int($raw) > 0))) {
$ids = R.put($ids, [R.NEXT], R.int($raw));
}
}
return F.array_values(F.array_unique(R.cp($ids)));
  }

  ready(): any {

return ((((R.t(R.prop(this, "active")) && F.filled(R.prop(this, "public_key"))) && F.filled(R.prop(this, "secret_key"))) && F.filled(R.prop(this, "hmac_secret"))) && F.filled(R.prop(this, "card_integration_id")));
  }
}
R.register(PaymentGateway)

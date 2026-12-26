// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Coupon } from './Coupon.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { Paymob } from './Paymob.js'
import { R, F, DB } from '../../runtime/index.js'

export class CouponLimits {
  static fqcn = "App\\Support\\CouponLimits"
  static get BY_PHONE(): any { return R.once(this, 'BY_PHONE', () => "phone:") }
  static get BY_CARD(): any { return R.once(this, 'BY_CARD', () => "customer:") }

  static async countFor($coupon: any, $key: any, $customerId: any, $except: any = null): Promise<any> {
if ($key != null) $key = R.s($key); if ($customerId != null) $customerId = R.int($customerId); 
if ((($key == null) && ($customerId == null))) {
return 0;
}
return (await R.call((await R.call(R.call((await R.call(R.call(R.call(R.call(DB.table("coupon_redemptions"), "where", ["business_id", R.prop($coupon, "business_id")]), "where", ["coupon_id", R.prop($coupon, "id")]), "where", [(($q: any): any => { if (($key != null)) {
R.call($q, "orWhere", ["customer_key", $key]);
}
if (($customerId != null)) {
R.call($q, "orWhere", ["customer_id", $customerId]);
} })]), "when", [R.prop($coupon, "per_customer_since"), (($q: any): any => R.call($q, "where", [(($w: any): any => R.call(R.call($w, "where", ["redeemed_at", ">=", R.prop($coupon, "per_customer_since")]), "orWhereNotNull", ["reserved_until"]))]))])), "where", [(($q: any): any => R.call(R.call($q, "whereNotNull", ["order_id"]), "orWhere", ["reserved_until", ">", F.now()]))]), "when", [$except, (($q: any): any => R.call($q, "where", [(($w: any): any => R.call(R.call($w, "whereNull", ["store_payment_intent_id"]), "orWhere", ["store_payment_intent_id", "!=", R.prop($except, "id")]))]))])), "count", []));
  }

  static async hold($coupon: any, $intent: any, $key: any, $customerId: any): Promise<any> {
if ($key != null) $key = R.s($key); if ($customerId != null) $customerId = R.int($customerId); 
return (await DB.transaction((async () => { let $locked: any, $why: any; $locked = (await R.call(R.call(Coupon.query().whereKey(R.prop($coupon, "id")), "lockForUpdate", []), "first", []));
if (($locked == null)) {
return F.__("كود الخصم غير صحيح");
}
if (!R.t(CouponLimits.limited($locked))) {
return null;
}
if (R.t(($why = (await CouponLimits.refusal($locked, $key, $customerId))))) {
return $why;
}
if ((($key == null) && ($customerId == null))) {
return F.__("هذا الكوبون محدود المرات — اكتب رقم هاتفٍ صحيحًا ليُحجز لك.");
}
if (!R.t((await CouponLimits.reserve($locked, $intent, $key, $customerId)))) {
return F.__("تعذّر حجز الكوبون — أعد المحاولة.");
}
return null; })));
  }

  static identity($customer: any, $rawPhone: any = null): any {
let _t1: any, $phone: any; if ($rawPhone != null) $rawPhone = R.s($rawPhone); 
$phone = WhatsAppPhone.normalize((R.t(_t1 = R.prop($customer, "phone")) ? _t1 : $rawPhone));
if (($phone != null)) {
return (R.s(CouponLimits.BY_PHONE) + R.s($phone));
}
return (R.t($customer) ? (R.s(CouponLimits.BY_CARD) + R.s(R.prop($customer, "id"))) : null);
  }

  static limited($coupon: any): any {

return (R.t(R.call($coupon, "isPerCustomerLimited", [])) || (R.prop($coupon, "max_uses") != null));
  }

  static async record($coupon: any, $order: any, $key: any, $customerId: any, $intent: any = null): Promise<any> {
let $turned: any; if ($key != null) $key = R.s($key); if ($customerId != null) $customerId = R.int($customerId); 
if ((($coupon == null) || (($key == null) && ($customerId == null)))) {
return null;
}
if (($intent != null)) {
$turned = (await R.call(R.call(R.call(DB.table("coupon_redemptions"), "where", ["store_payment_intent_id", R.prop($intent, "id")]), "whereNull", ["order_id"]), "update", [R.m(["order_id", R.int(R.prop($order, "id"))], ["reserved_until", null], ["redeemed_at", F.now()], ["updated_at", F.now()])]));
if ((R.cmp($turned, 0) > 0)) {
return null;
}
}
(await R.call(DB.table("coupon_redemptions"), "insertOrIgnore", [R.m(["business_id", R.int(R.prop($coupon, "business_id"))], ["coupon_id", R.int(R.prop($coupon, "id"))], ["order_id", R.int(R.prop($order, "id"))], ["store_payment_intent_id", R.prop($intent, "id")], ["customer_id", $customerId], ["customer_key", ($key ?? (R.s(CouponLimits.BY_CARD) + R.s($customerId)))], ["reserved_until", null], ["redeemed_at", F.now()], ["created_at", F.now()], ["updated_at", F.now()])]));
  }

  static async refusal($coupon: any, $key: any, $customerId: any, $except: any = null): Promise<any> {
let $why: any, $limit: any; if ($key != null) $key = R.s($key); if ($customerId != null) $customerId = R.int($customerId); 
if (($coupon == null)) {
return null;
}
if (R.t(($why = (await CouponLimits.totalRefusal($coupon, $except))))) {
return $why;
}
if ((R.prop($coupon, "per_customer_limit") == null)) {
return null;
}
$limit = R.int(R.prop($coupon, "per_customer_limit"));
if ((($key == null) && ($customerId == null))) {
return F.__("هذا الكوبون محدودٌ لكلّ زبون — أضف رقم هاتف الزبون ليُحسب له.");
}
if ((R.cmp((await CouponLimits.countFor($coupon, $key, $customerId, $except)), $limit) >= 0)) {
return F.__("حدُّ هذا الكوبون :n استخدام لكل زبون، وقد بلغه هذا الزبون.", R.m(["n", $limit]));
}
return null;
  }

  static async releaseReservation($intent: any): Promise<any> {

(await R.call(R.call(R.call(DB.table("coupon_redemptions"), "where", ["store_payment_intent_id", R.prop($intent, "id")]), "whereNull", ["order_id"]), "delete", []));
  }

  static async reserve($coupon: any, $intent: any, $key: any, $customerId: any): Promise<any> {
if ($key != null) $key = R.s($key); if ($customerId != null) $customerId = R.int($customerId); 
if ((($coupon == null) || (($key == null) && ($customerId == null)))) {
return false;
}
if (!R.t(CouponLimits.limited($coupon))) {
return false;
}
(await R.call(R.call(R.call(R.call(R.call(DB.table("coupon_redemptions"), "where", ["business_id", R.prop($coupon, "business_id")]), "where", ["coupon_id", R.prop($coupon, "id")]), "whereNull", ["order_id"]), "where", ["reserved_until", "<", F.now()]), "delete", []));
return (R.cmp((await R.call(DB.table("coupon_redemptions"), "insertOrIgnore", [R.m(["business_id", R.int(R.prop($coupon, "business_id"))], ["coupon_id", R.int(R.prop($coupon, "id"))], ["order_id", null], ["store_payment_intent_id", R.int(R.prop($intent, "id"))], ["customer_id", $customerId], ["customer_key", ($key ?? (R.s(CouponLimits.BY_CARD) + R.s($customerId)))], ["reserved_until", (R.prop($intent, "expires_at") ?? R.call(F.now(), "addSeconds", [Paymob.EXPIRES]))], ["redeemed_at", F.now()], ["created_at", F.now()], ["updated_at", F.now()])])), 0) > 0);
  }

  static async reservedFor($coupon: any, $except: any = null): Promise<any> {

return (await R.call((await R.call(R.call(R.call(R.call(R.call(DB.table("coupon_redemptions"), "where", ["business_id", R.prop($coupon, "business_id")]), "where", ["coupon_id", R.prop($coupon, "id")]), "whereNull", ["order_id"]), "where", ["reserved_until", ">", F.now()]), "when", [$except, (($q: any): any => R.call($q, "where", ["store_payment_intent_id", "!=", R.prop($except, "id")]))])), "count", []));
  }

  static async totalRefusal($coupon: any, $except: any = null): Promise<any> {

if ((($coupon == null) || (R.prop($coupon, "max_uses") == null))) {
return null;
}
if ((R.cmp(R.add(R.int(R.prop($coupon, "used_count")), (await CouponLimits.reservedFor($coupon, $except))), R.int(R.prop($coupon, "max_uses"))) >= 0)) {
return F.__("انتهت مرات استخدام الكوبون");
}
return null;
  }
}
R.register(CouponLimits)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class Coupon extends R.Model {
  static fqcn = "App\\Models\\Coupon"
  static meta = {"table":"coupons","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","value":"decimal:3","min_order":"decimal:3","expires_at":"datetime","active":"boolean","per_customer_since":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\Coupon","foreign":"coupon_id","fillable":[],"with":[],"appends":[],"events":false}

  discountFor($subtotal: any): any {
let $d: any; $subtotal = R.num($subtotal); 
if ((R.cmp($subtotal, R.num(R.prop(this, "min_order"))) < 0)) {
return 0;
}
$d = ((R.prop(this, "type") === "نسبة") ? R.div((R.num($subtotal) * R.num(R.prop(this, "value"))), 100) : R.num(R.prop(this, "value")));
return F.round(F.min($d, $subtotal), 3);
  }

  endsAt(): any {

return R.call(R.call(R.prop(this, "expires_at"), "copy", [], true), "endOfDay", [], true);
  }

  isExpired(): any {

return (R.call(R.call(this, "endsAt", []), "isPast", [], true) ?? false);
  }

  scopeUsable($query: any): any {

return R.call(R.call(R.call($query, "where", ["active", true]), "where", [(($q: any): any => R.call(R.call($q, "whereNull", ["expires_at"]), "orWhere", ["expires_at", ">=", R.call(F.now(), "startOfDay", [])]))]), "whereRaw", ["(max_uses IS NULL OR used_count < max_uses)"]);
  }
}
R.register(Coupon)

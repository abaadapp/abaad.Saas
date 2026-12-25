// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { StorePaymentIntent } from './StorePaymentIntent.js'
import { Order } from './Order.js'
import { IntentRefunds } from './IntentRefunds.js'
import { CouponLimits } from './CouponLimits.js'
import { Business } from './Business.js'
import { WebCheckout } from './WebCheckout.js'
import { Paymob } from './Paymob.js'
import { R, F, DB, Log, Str } from '../../runtime/index.js'

export class PaidIntents {
  static fqcn = "App\\Support\\Store\\PaidIntents"
  static get RETRY_MINUTES(): any { return R.once(this, 'RETRY_MINUTES', () => 30) }

  static async fulfil($intent: any): Promise<any> {
let $e: any; 
try {
return (await DB.transaction((async () => { let $locked: any, $business: any, $order: any; $locked = (await R.call(R.call(StorePaymentIntent.query().whereKey(R.prop($intent, "id")), "lockForUpdate", []), "first", []));
if ((($locked == null) || (R.prop($locked, "order_id") != null))) {
return (R.t(R.prop($locked, "order_id")) ? (await Order.query().find(R.prop($locked, "order_id"))) : null);
}
if ((!R.same(R.prop($locked, "status"), StorePaymentIntent.PAID) || (R.prop($locked, "refund_status") != null))) {
return null;
}
if (R.t(IntentRefunds.wholeBack($locked))) {
IntentRefunds.stamp($locked);
(await R.call($locked, "save", []));
(await CouponLimits.releaseReservation($locked));
return null;
}
$business = (await Business.query().find(R.prop($locked, "business_id")));
if (($business == null)) {
return null;
}
$order = (await WebCheckout.place($business, R.arr(R.prop($locked, "payload")), R.s(R.prop($locked, "lang")), true, $locked));
R.call($locked, "fill", [R.m(["order_id", R.prop($order, "id")], ["error", null])]);
IntentRefunds.stamp($locked);
(await R.call($locked, "save", []));
return $order; })));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "App\\Support\\Store\\PriceMovedAfterPayment")) {
$e = err;
Log.warning("paymob: تبدّل المبلغ بعد الدفع — يُردّ المال", R.m(["intent", R.prop($intent, "id")], ["charged", R.prop($e, "charged")], ["now", R.prop($e, "now")]));
(await R.call(StorePaymentIntent.query().whereKey(R.prop($intent, "id")), "update", [R.m(["error", Str.limit(R.call($e, "getMessage", []), 500)], ["updated_at", F.now()])]));
(await Paymob.refund((await R.call($intent, "refresh", [])), "تبدّل مبلغُ الطلب بعد الدفع"));
return null;
} else {
$e = err;
Log.error("paymob: دُفع ولم يُنشأ طلب", R.m(["intent", R.prop($intent, "id")], ["why", R.call($e, "getMessage", [])]));
(await R.call(StorePaymentIntent.query().whereKey(R.prop($intent, "id")), "update", [R.m(["error", Str.limit(R.call($e, "getMessage", []), 500)], ["updated_at", F.now()])]));
return null;
}
}
  }

  static async isRetryable($intent: any): Promise<any> {

return (await R.call(R.call(PaidIntents.retryable(), "whereKey", [R.prop($intent, "id")]), "exists", []));
  }

  static retryable(): any {

return R.call(R.call(R.call(R.call(R.call(R.call(StorePaymentIntent.query(), "where", ["status", StorePaymentIntent.PAID]), "whereNotNull", ["provider_transaction_id"]), "whereNull", ["order_id"]), "whereNull", ["refund_status"]), "where", ["paid_at", ">=", R.call(F.now(), "subMinutes", [PaidIntents.RETRY_MINUTES])]), "where", [(($q: any): any => R.call(R.call($q, "whereNull", ["error"]), "orWhere", ["error", "like", "SQLSTATE[%"]))]);
  }
}
R.register(PaidIntents)

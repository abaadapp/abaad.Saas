// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { StorePaymentIntent } from './StorePaymentIntent.js'
import { CouponLimits } from './CouponLimits.js'
import { Activity } from './Activity.js'
import { R, F, DB, Carbon } from '../../runtime/index.js'

export class IntentRefunds {
  static fqcn = "App\\Support\\Store\\IntentRefunds"
  static get PAYMENT(): any { return R.once(this, 'PAYMENT', () => "payment") }
  static get REFUNDED(): any { return R.once(this, 'REFUNDED', () => "refunded") }
  static get VOIDED(): any { return R.once(this, 'VOIDED', () => "voided") }
  static get CHILD(): any { return R.once(this, 'CHILD', () => "child") }
  static get PART(): any { return R.once(this, 'PART', () => "استُرجع جزءٌ من الدفعة عبر البوّابة") }
  static get WHOLE(): any { return R.once(this, 'WHOLE', () => "استُرجعت الدفعةُ عبر البوّابة") }
  static get EARLIER(): any { return R.once(this, 'EARLIER', () => "earlier") }

  static async before($intent: any, $paidAt: any): Promise<any> {
let $locked: any, $kept: any; $paidAt = R.s($paidAt); 
$locked = (await R.call(R.call(StorePaymentIntent.query().whereKey(R.prop($intent, "id")), "lockForUpdate", []), "firstOrFail", []));
if ((R.prop($locked, "provider_transaction_id") != null)) {
return null;
}
$kept = R.add(R.m([IntentRefunds.PAYMENT, R.m(["kind", IntentRefunds.PAYMENT], ["at", $paidAt])]), R.arr((R.prop($locked, "gateway_returns") ?? R.l())));
(await R.call(R.call($locked, "forceFill", [R.m(["gateway_returns", F.array_map((($e: any): any => IntentRefunds.placed($e, $paidAt)), $kept)])]), "save", []));
  }

  static cents($intent: any): any {

return R.int(F.round((R.num(R.prop($intent, "amount")) * 1000)));
  }

  static async closed($locked: any): Promise<any> {
let _t1: any, $part: any, $own: any; 
(_t1 = IntentRefunds.verdict($locked), $part = R.at(_t1, 0), $own = R.at(_t1, 1), _t1);
if ((($part !== false) || !R.t($own))) {
return false;
}
IntentRefunds.stamp($locked);
(await R.call($locked, "save", []));
(await CouponLimits.releaseReservation($locked));
(await Activity.log("warning", (("دفعةُ موقعٍ أبلغت Paymob بردِّها كلِّها قبل أن يُنشأ طلبُها (" + R.s(R.prop($locked, "reference"))) + ") — لم يُنشأ طلب"), R.m(["subject_id", R.prop($locked, "id")], ["subject_type", "store_payment_intent"], ["business_id", R.int(R.prop($locked, "business_id"))])));
return true;
  }

  static async keep($intent: any, $id: any, $entry: any): Promise<any> {
$id = R.s($id); 
(await DB.transaction((($entry$0: any): any => (async () => { let $locked: any, $kept: any, $known: any; let $entry: any = R.cp($entry$0); $locked = (await R.call(R.call(StorePaymentIntent.query().whereKey(R.prop($intent, "id")), "lockForUpdate", []), "firstOrFail", []));
$kept = R.arr((R.prop($locked, "gateway_returns") ?? R.l()));
$known = (R.at(R.at($kept, $id), "kind") ?? null);
if ((R.same($known, R.at($entry, "kind")) || R.same($known, IntentRefunds.EARLIER))) {
return null;
}
$entry = IntentRefunds.placed($entry, R.s((R.at(R.at($kept, IntentRefunds.PAYMENT), "at") ?? "")));
R.setProp($locked, "gateway_returns", R.add(R.m([$id, $entry]), $kept));
if ((!R.same(R.prop($locked, "status"), StorePaymentIntent.PAID) && R.same(R.at($entry, "kind"), IntentRefunds.CHILD))) {
R.setProp($locked, "error", "أبلغت Paymob بردّ دفعةٍ لم تُسجَّل هنا — لم يُنشأ طلب. راجعها في Paymob.");
(await Activity.log("warning", (((((("أبلغت Paymob بردّ " + F.number_format(R.div(R.num(R.at($entry, "cents")), 1000), 3)) + " ") + R.s(R.prop($locked, "currency"))) + " على دفعة موقعٍ لم تُسجَّل (") + R.s(R.prop($locked, "reference"))) + ") — لم يُنشأ طلب"), R.m(["subject_id", R.prop($locked, "id")], ["subject_type", "store_payment_intent"], ["business_id", R.int(R.prop($locked, "business_id"))])));
}
IntentRefunds.stamp($locked);
(await R.call($locked, "save", []));
if ((!R.same(R.at($entry, "kind"), IntentRefunds.EARLIER) && (!R.same(R.at($entry, "kind"), IntentRefunds.CHILD) || (R.cmp(R.at($entry, "cents"), IntentRefunds.cents($locked)) >= 0)))) {
(await CouponLimits.releaseReservation($locked));
} }))(R.cp($entry))));
  }

  static async mark($intent: any, $obj: any, $refunded: any): Promise<any> {
let $id: any; $refunded = R.t($refunded); 
$id = F.trim(R.s(F.data_get($obj, "id", "")));
if (($id !== "")) {
(await IntentRefunds.keep($intent, $id, R.m(["kind", (R.t($refunded) ? IntentRefunds.REFUNDED : IntentRefunds.VOIDED)], ["cents", R.int(F.data_get($obj, "amount_cents", 0))])));
}
  }

  static placed($entry: any, $paidAt: any): any {
$paidAt = R.s($paidAt); 
return ((R.same(R.at($entry, "kind"), IntentRefunds.CHILD) && R.t(IntentRefunds.precedes(R.s((R.at($entry, "at") ?? "")), $paidAt))) ? R.add(R.m(["kind", IntentRefunds.EARLIER]), $entry) : $entry);
  }

  static precedes($refund: any, $payment: any): any {
$refund = R.s($refund); $payment = R.s($payment); 
try {
return ((($refund !== "") && ($payment !== "")) && R.t(R.call(Carbon.parse($refund), "lt", [Carbon.parse($payment)])));
} catch (err: any) {
R.fatal(err);
{
return false;
}
}
  }

  static async record($intent: any, $obj: any, $flag: any): Promise<any> {
let $id: any, $cents: any; 
$id = F.trim(R.s(F.data_get($obj, "id", "")));
$cents = R.int(F.data_get($obj, "amount_cents", 0));
if (((((!R.t((await R.fn($flag)("success"))) || R.t((await R.fn($flag)("pending")))) || ($id === "")) || (R.cmp($cents, 0) <= 0)) || !R.same(F.mb_strtoupper(F.trim(R.s(F.data_get($obj, "currency", "")))), F.mb_strtoupper(R.s(R.prop($intent, "currency")))))) {
return null;
}
(await IntentRefunds.keep($intent, $id, R.m(["kind", IntentRefunds.CHILD], ["cents", $cents], ["at", R.s(F.data_get($obj, "created_at", ""))])));
  }

  static stamp($locked: any): any {
let _t1: any, $part: any, $own: any; 
(_t1 = IntentRefunds.verdict($locked), $part = R.at(_t1, 0), $own = R.at(_t1, 1), _t1);
if ((($part == null) || !R.same(R.prop($locked, "status"), StorePaymentIntent.PAID))) {
return null;
}
if (((R.prop($locked, "order_id") == null) && (R.t($part) || !R.t($own)))) {
if ((R.t($own) && R.same(R.prop($locked, "refund_status"), StorePaymentIntent.REFUND_SENT))) {
R.setProp($locked, "refund_status", null);
}
return null;
}
if ((!R.same(R.prop($locked, "refund_status"), StorePaymentIntent.REFUND_SENT) || F.in_array(R.prop($locked, "refund_error"), R.l(IntentRefunds.PART, IntentRefunds.WHOLE), true))) {
R.call($locked, "forceFill", [R.m(["refund_status", StorePaymentIntent.REFUND_SENT], ["refunded_at", (R.prop($locked, "refunded_at") ?? F.now())], ["refund_error", (R.t($part) ? IntentRefunds.PART : IntentRefunds.WHOLE)])]);
}
  }

  static verdict($locked: any): any {
let $kept: any, $whole: any, $back: any, $mine: any, $entry: any; 
$kept = R.arr((R.prop($locked, "gateway_returns") ?? R.l()));
$whole = IntentRefunds.cents($locked);
$back = F.array_sum(F.array_map((($e: any): any => (R.same(R.at($e, "kind"), IntentRefunds.CHILD) ? R.int(R.at($e, "cents")) : 0)), $kept));
if ((R.cmp($back, 0) > 0)) {
return R.l((R.cmp($back, $whole) < 0), true);
}
$mine = (R.at($kept, R.s(R.prop($locked, "provider_transaction_id"))) ?? null);
if (($mine != null)) {
return R.l(((R.same(R.at($mine, "kind"), IntentRefunds.REFUNDED) && (R.cmp(R.at($mine, "cents"), 0) > 0)) && (R.cmp(R.at($mine, "cents"), $whole) < 0)), true);
}
L1: for (const [, v1] of R.each($kept)) {
$entry = v1;
if (R.same(R.at($entry, "kind"), IntentRefunds.REFUNDED)) {
return R.l(((R.cmp(R.at($entry, "cents"), 0) > 0) && (R.cmp(R.at($entry, "cents"), $whole) < 0)), false);
}
}
return R.l(null, false);
  }
}
R.register(IntentRefunds)

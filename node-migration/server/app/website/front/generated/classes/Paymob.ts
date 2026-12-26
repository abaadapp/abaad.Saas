// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Commerce } from './Commerce.js'
import { PaymentGateway } from './PaymentGateway.js'
import { Storefront } from './Storefront.js'
import { StorePaymentIntent } from './StorePaymentIntent.js'
import { R, F, RuntimeException, Str, Http } from '../../runtime/index.js'

export class Paymob {
  static fqcn = "App\\Support\\Store\\Paymob"
  static get EXPIRES(): any { return R.once(this, 'EXPIRES', () => 3600) }
  static get BASE(): any { return R.once(this, 'BASE', () => "https://oman.paymob.com") }
  static get NO_EMAIL(): any { return R.once(this, 'NO_EMAIL', () => "no-email@example.com") }

  static billing($payload: any): any {
let $name: any, _t1: any, $parts: any, _t2: any, _t3: any, _t4: any, _t5: any; 
$name = F.trim(R.s((R.at($payload, "name") ?? "")));
$parts = (R.t(_t1 = F.preg_split("/\\s+/u", $name, 2)) ? _t1 : R.l());
return R.m(["first_name", (R.at($parts, 0) ?? "NA")], ["last_name", (R.at($parts, 1) ?? "NA")], ["phone_number", F.trim(R.s((R.at($payload, "phone") ?? "")))], ["email", (R.t(_t2 = F.filter_var(F.trim(R.s((R.at($payload, "email") ?? ""))), 274)) ? _t2 : Paymob.NO_EMAIL)], ["street", (R.t(_t3 = F.trim(R.s((R.at($payload, "address") ?? "")))) ? _t3 : "NA")], ["building", "NA"], ["floor", "NA"], ["apartment", "NA"], ["city", (R.t(_t4 = F.trim(R.s((R.at($payload, "area") ?? "")))) ? _t4 : "NA")], ["state", (R.t(_t5 = F.trim(R.s((R.at($payload, "area") ?? "")))) ? _t5 : "NA")], ["country", "OMN"]);
  }

  static async checkoutGateway($bid: any): Promise<any> {
let $gateway: any; $bid = R.int($bid); 
$gateway = (R.t((await Commerce.checkout($bid))) ? (await Paymob.gateway($bid)) : null);
if (($gateway == null)) {
R.raise(new RuntimeException("بوّابةُ الدفع غير مكتملة"));
}
return $gateway;
  }

  static async enabled($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (R.t((await Commerce.checkout($businessId))) && ((await Paymob.gateway($businessId)) != null));
  }

  static async gateway($businessId: any): Promise<any> {
let $row: any; $businessId = R.int($businessId); 
$row = (await R.call(R.call(PaymentGateway.query().where("business_id", $businessId), "where", ["provider", PaymentGateway.PAYMOB]), "first", []));
return ((R.call($row, "ready", [], true) === true) ? $row : null);
  }

  static items($quote: any): any {
let $out: any, $l: any, $name: any; 
$out = R.l();
L1: for (const [, v1] of R.each((R.at($quote, "lines") ?? R.l()))) {
$l = v1;
$name = F.trim(R.s((R.at($l, "name") ?? "")));
$out = R.put($out, [R.NEXT], R.m(["name", (($name !== "") ? $name : "صنف")], ["amount", R.int(F.round((R.num((R.at($l, "line") ?? 0)) * 1000)))], ["quantity", F.max(1, R.int((R.at($l, "qty") ?? 1)))]));
}
return $out;
  }

  static async prepare($business: any, $payload: any, $quote: any, $lang: any = "ar"): Promise<any> {
let $bid: any, $currency: any, $total: any; $lang = R.s($lang); 
$bid = R.int(R.prop($business, "id"));
(await Paymob.checkoutGateway($bid));
$currency = (await Storefront.currency($business));
$total = F.round(R.num((R.at($quote, "total") ?? 0)), 3);
return (await StorePaymentIntent.query().create(R.m(["business_id", $bid], ["reference", ((("web-" + R.s($bid)) + "-") + R.s(Str.lower(Str.random(18))))], ["payload", $payload], ["lang", $lang], ["amount", $total], ["currency", (R.at($currency, "code") ?? "OMR")], ["status", StorePaymentIntent.PENDING], ["expires_at", R.call(F.now(), "addSeconds", [Paymob.EXPIRES])])));
  }

  static async refund($intent: any, $why: any): Promise<any> {
let $transaction: any, $gateway: any, $claimed: any, $cents: any, $response: any, $e: any, _t1: any; $why = R.s($why); 
$transaction = F.trim(R.s(R.prop($intent, "provider_transaction_id")));
if (($transaction === "")) {
return false;
}
if (!R.t(F.config("storefront.paymob_auto_refund"))) {
(await R.call(R.call(StorePaymentIntent.query().whereKey(R.prop($intent, "id")), "whereNull", ["refund_status"]), "update", [R.m(["refund_status", StorePaymentIntent.REFUND_PENDING], ["refund_error", Str.limit((R.s($why) + " — يلزم ردٌّ يدويّ من لوحة Paymob"), 500)], ["updated_at", F.now()])]));
return false;
}
$gateway = (await Paymob.gateway(R.int(R.prop($intent, "business_id"))));
if (($gateway == null)) {
(await R.call(R.call($intent, "forceFill", [R.m(["refund_status", StorePaymentIntent.REFUND_FAILED], ["refund_error", "لا بوّابةَ يُردّ منها"])]), "save", []));
return false;
}
$claimed = (await R.call(R.call(StorePaymentIntent.query().whereKey(R.prop($intent, "id")), "where", [(($q: any): any => R.call(R.call($q, "whereNull", ["refund_status"]), "orWhere", ["refund_status", StorePaymentIntent.REFUND_FAILED]))]), "update", [R.m(["refund_status", StorePaymentIntent.REFUND_PENDING], ["refund_error", $why], ["updated_at", F.now()])]));
if (($claimed === 0)) {
return false;
}
$cents = R.int(F.round((R.num(R.prop($intent, "amount")) * 1000)));
try {
$response = (await R.call(R.call(R.call(Http.withHeaders(R.m(["Authorization", ("Token " + R.s(R.prop($gateway, "secret_key")))])), "acceptJson", []), "timeout", [20]), "post", [(R.s(Paymob.BASE) + "/api/acceptance/void_refund/refund"), R.m(["transaction_id", R.int($transaction)], ["amount_cents", $cents])]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
(await R.call(R.call($intent, "forceFill", [R.m(["refund_status", StorePaymentIntent.REFUND_FAILED], ["refund_error", Str.limit(((R.s($why) + " — تعذّر الاتّصال: ") + R.s(R.call($e, "getMessage", []))), 500)])]), "save", []));
return false;
}
}
if (!R.t(R.call($response, "successful", []))) {
(await R.call(R.call($intent, "forceFill", [R.m(["refund_status", StorePaymentIntent.REFUND_FAILED], ["refund_error", Str.limit(((R.s($why) + " — ردّت البوّابة: ") + R.s(R.call($response, "body", []))), 500)])]), "save", []));
return false;
}
(await R.call(R.call($intent, "forceFill", [R.m(["refund_status", StorePaymentIntent.REFUND_SENT], ["provider_refund_id", (R.t(_t1 = R.s((R.call($response, "json", ["id"]) ?? ""))) ? _t1 : null)], ["refunded_at", F.now()], ["refund_error", $why])]), "save", []));
return true;
  }

  static async start($business: any, $intent: any, $payload: any, $quote: any): Promise<any> {
let $bid: any, $gateway: any, $e: any, $total: any, $store: any, $hook: any, $response: any, $secret: any; 
$bid = R.int(R.prop($business, "id"));
try {
$gateway = (await Paymob.checkoutGateway($bid));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "RuntimeException")) {
$e = err;
(await R.call($intent, "update", [R.m(["status", StorePaymentIntent.FAILED], ["error", R.call($e, "getMessage", [])])]));
R.raise($e);
} else throw err
}
$total = F.round(R.num((R.at($quote, "total") ?? 0)), 3);
$store = F.rtrim(R.s((await Storefront.canonical(R.prop($business, "site_slug"), $bid))), "/");
$hook = (F.rtrim(F.config("app.url"), "/") + "/webhooks/paymob");
try {
$response = (await R.call(R.call(R.call(Http.withHeaders(R.m(["Authorization", ("Token " + R.s(R.prop($gateway, "secret_key")))])), "acceptJson", []), "timeout", [20]), "post", [(R.s(Paymob.BASE) + "/v1/intention/"), R.m(["amount", R.int(F.round((R.num($total) * 1000)))], ["currency", R.prop($intent, "currency")], ["payment_methods", R.call($gateway, "paymentMethodIds", [])], ["items", Paymob.items($quote)], ["billing_data", Paymob.billing($payload)], ["special_reference", R.prop($intent, "reference")], ["expiration", Paymob.EXPIRES], ["notification_url", $hook], ["redirection_url", ((R.s($store) + "/paying/") + R.s(R.prop($intent, "reference")))])]));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Http\\Client\\ConnectionException")) {
$e = err;
(await R.call($intent, "update", [R.m(["status", StorePaymentIntent.FAILED], ["error", Str.limit(R.call($e, "getMessage", []), 500)])]));
R.raise(new RuntimeException("تعذّر فتحُ صفحة الدفع", 0, $e));
} else throw err
}
$secret = R.s(R.call($response, "json", ["client_secret", ""]));
if ((!R.t(R.call($response, "successful", [])) || ($secret === ""))) {
(await R.call($intent, "update", [R.m(["status", StorePaymentIntent.FAILED], ["error", Str.limit(R.s(R.call($response, "body", [])), 500)])]));
R.raise(new RuntimeException("تعذّر فتحُ صفحة الدفع"));
}
(await R.call($intent, "update", [R.m(["provider_order_id", R.s(R.call($response, "json", ["intention_order_id", ""]))])]));
return R.m(["url", ((((R.s(Paymob.BASE) + "/unifiedcheckout/?publicKey=") + R.s(F.urlencode(R.s(R.prop($gateway, "public_key"))))) + "&clientSecret=") + R.s(F.urlencode($secret)))], ["intent", (await R.call($intent, "refresh", []))]);
  }
}
R.register(Paymob)

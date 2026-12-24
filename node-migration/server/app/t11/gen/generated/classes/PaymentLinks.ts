// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { CustomerInvoice } from './CustomerInvoice.js'
import { Money } from './Money.js'
import { Amount } from './Amount.js'
import { PaymobSettings } from './PaymobSettings.js'
import { QuickLink } from './QuickLink.js'
import { CustomerPaymentLink } from './CustomerPaymentLink.js'
import { Activity } from './Activity.js'
import { Customer } from './Customer.js'
import { UncertainPaymentLink } from './UncertainPaymentLink.js'
import { R, F, RuntimeException, Str, Carbon, Cache } from '../../runtime/index.js'

export class PaymentLinks {
  static fqcn = "App\\Support\\PaymentLinks"
  static get MAX_DAYS(): any { return R.once(this, 'MAX_DAYS', () => 30) }
  static get DAYS(): any { return R.once(this, 'DAYS', () => 7) }

  static async create($businessId: any, $customer: any, $invoice: any, $amount: any, $description: any = null, $userId: any = null, $days: any = null): Promise<any> {
let $outstanding: any, $gateway: any, _t1: any, $currency: any, $expires: any, $reference: any, $base: any, _t2: any, $made: any, $e: any, $link: any; $businessId = R.int($businessId); if ($amount != null) $amount = R.num($amount); if ($description != null) $description = R.s($description); if ($userId != null) $userId = R.int($userId); if ($days != null) $days = R.int($days); 
if (!R.same(R.int(R.prop($customer, "business_id")), $businessId)) {
R.raise(new RuntimeException(F.__("هذا العميل ليس من عملاء متجرك.")));
}
if (($invoice != null)) {
if (!R.same(R.int(R.prop($invoice, "business_id")), $businessId)) {
R.raise(new RuntimeException(F.__("هذه الفاتورة ليست من فواتير متجرك.")));
}
if (!R.same(R.int(R.prop($invoice, "customer_id")), R.int(R.prop($customer, "id")))) {
R.raise(new RuntimeException(F.__("الفاتورة :n ليست على هذا العميل.", R.m(["n", R.prop($invoice, "number")]))));
}
if (!R.same(R.prop($invoice, "status"), CustomerInvoice.ISSUED)) {
R.raise(new RuntimeException(F.__("لا يُطلب دفعُ فاتورةٍ غير صادرة.")));
}
$outstanding = (await R.call($invoice, "outstanding", []));
if ((R.cmp($outstanding, 0) <= 0)) {
R.raise(new RuntimeException(F.__("هذه الفاتورة مسدَّدة — لا باقيَ يُطلب.")));
}
$amount ??= $outstanding;
if ((F.round($amount, 3) > F.round($outstanding, 3))) {
R.raise(new RuntimeException(F.__("المبلغ أكبر من باقي الفاتورة (:n).", R.m(["n", F.number_format($outstanding, 3)]))));
}
}
$amount = F.round(R.num($amount), 3);
if ((R.cmp($amount, 0) <= 0)) {
R.raise(new RuntimeException(F.__("مبلغ الرابط يجب أن يكون أكبر من صفر.")));
}
$gateway = (await PaymentLinks.gateway($businessId));
if (($gateway == null)) {
R.raise(new RuntimeException(F.__("أكمل إعداد Paymob أولًا.")));
}
$currency = F.strtoupper(R.s((R.t(_t1 = R.prop($invoice, "currency")) ? _t1 : (R.at((await Money.of($businessId)), "code") ?? "OMR"))));
$days = F.max(1, F.min(PaymentLinks.MAX_DAYS, ($days ?? PaymentLinks.DAYS)));
$expires = R.call(R.call(R.call(F.now(), "addDays", [$days]), "endOfDay", []), "startOfMinute", []);
$reference = ("pay-" + R.s(Str.lower(Str.random(32))));
$description = (F.filled($description) ? Str.limit(F.trim(R.s($description)), 250, "") : null);
$base = R.m(["business_id", $businessId], ["customer_id", R.prop($customer, "id")], ["customer_invoice_id", R.prop($invoice, "id")], ["reference", $reference], ["amount", $amount], ["currency", $currency], ["description", $description], ["is_live", R.call($gateway, "isLive", [])], ["created_by", $userId]);
try {
$made = (await QuickLink.create($gateway, R.m(["amount_cents", Amount.toMinor($amount, $currency)], ["currency", $currency], ["reference_id", $reference], ["expires_at", R.call($expires, "format", ["Y-m-d\\TH:i:s"])], ["notification_url", PaymobSettings.webhook()], ["full_name", Str.limit(F.trim(R.s(R.prop($customer, "name"))), 100, "")], ["email", (R.t(_t2 = F.filter_var(F.trim(R.s(R.prop($customer, "email"))), 274)) ? _t2 : null)], ["phone_number", PaymentLinks.phone(R.s(R.prop($customer, "phone")))], ["description", ($description ?? (R.t($invoice) ? F.__("فاتورة :n", R.m(["n", R.prop($invoice, "number")])) : null))])));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "App\\Support\\Paymob\\QuickLinkFailed")) {
$e = err;
(await CustomerPaymentLink.query().create(R.add($base, R.m(["status", CustomerPaymentLink.FAILED], ["error", Str.limit(R.call($e, "getMessage", []), 500)], ["expires_at", $expires], ["meta", (R.t(R.prop($e, "uncertain")) ? R.m(["uncertain", true]) : null)]))));
R.raise(new RuntimeException((((R.s(F.__("تعذّر إنشاء الرابط")) + " — ") + R.s(R.call($e, "getMessage", []))) + R.s((R.t(R.prop($e, "uncertain")) ? (" " + R.s(F.__("وقد يكون أُنشئ عند Paymob دون أن يصلنا جوابُها."))) : ""))), 0, $e));
} else throw err
}
$link = (await CustomerPaymentLink.query().create(R.add($base, R.m(["status", CustomerPaymentLink.PENDING], ["provider_link_id", R.at($made, "id")], ["provider_order_id", R.at($made, "order")], ["short_url", R.at($made, "short_url")], ["expires_at", (PaymentLinks.expiry(R.at($made, "expires_at")) ?? $expires)], ["meta", R.m(["state", R.at($made, "state")])]))));
(await Activity.log("created", (((((("أنشأ رابط دفع بمبلغ " + F.number_format($amount, 3)) + " ") + R.s($currency)) + " لـ") + R.s(R.prop($customer, "name"))) + R.s((R.t($invoice) ? (" على الفاتورة " + R.s(R.prop($invoice, "number"))) : ""))), R.m(["subject_id", R.prop($link, "id")], ["subject_type", "customer_payment_link"], ["business_id", $businessId])));
return $link;
  }

  static async doubt($invoice: any): Promise<any> {
let $failed: any; 
$failed = (await PaymentLinks.lastFailure($invoice));
if (((!R.t($failed) || !R.t((R.at((R.prop($failed, "meta") ?? R.l()), "uncertain") ?? false))) || (R.at((R.prop($failed, "meta") ?? R.l()), "replaced_by") != null))) {
return null;
}
return (((R.prop($failed, "expires_at") == null) || R.t(R.call(R.prop($failed, "expires_at"), "isFuture", []))) ? $failed : null);
  }

  static async expireDue($businessId: any = null): Promise<any> {
if ($businessId != null) $businessId = R.int($businessId); 
return (await R.call(R.call(R.call(R.call(CustomerPaymentLink.query().where("status", CustomerPaymentLink.PENDING), "whereNotNull", ["expires_at"]), "where", ["expires_at", "<", F.now()]), "when", [($businessId != null), (($q: any): any => R.call($q, "where", ["business_id", $businessId]))]), "update", [R.m(["status", CustomerPaymentLink.EXPIRED], ["updated_at", F.now()])]));
  }

  static expiry($raw: any): any {

if ((!F.is_string($raw) || (F.trim($raw) === ""))) {
return null;
}
try {
return Carbon.parse($raw);
} catch (err: any) {
R.fatal(err);
{
return null;
}
}
  }

  static async forInvoice($invoice: any, $userId: any = null, $amount: any = null, $description: any = null, $replaceUncertain: any = false, $days: any = null): Promise<any> {
let $lock: any, $bid: any, $customer: any, $wanted: any, $open: any, $same: any, $doubt: any, $link: any; if ($userId != null) $userId = R.int($userId); if ($amount != null) $amount = R.num($amount); if ($description != null) $description = R.s($description); $replaceUncertain = R.t($replaceUncertain); if ($days != null) $days = R.int($days); 
$lock = Cache.lock(("payment-link:invoice:" + R.s(R.prop($invoice, "id"))), 90);
if (!R.t((await R.call($lock, "get", [])))) {
R.raise(new RuntimeException(F.__("يُنشأ رابطُ دفعٍ لهذه الفاتورة الآن — انتظر لحظة ثمّ حدّث الصفحة.")));
}
try {
$bid = R.int(R.prop($invoice, "business_id"));
(await PaymentLinks.expireDue($bid));
$invoice = (await R.call(CustomerInvoice.query().where("business_id", $bid), "findOrFail", [R.prop($invoice, "id")]));
$customer = (await R.call(R.call(Customer.query().withTrashed(), "where", ["business_id", $bid]), "findOrFail", [R.prop($invoice, "customer_id")]));
$wanted = F.round(R.num(($amount ?? (await R.call($invoice, "outstanding", [])))), 3);
$open = (await R.call(R.call(R.call(R.call(R.call(CustomerPaymentLink.query().where("business_id", $bid), "where", ["customer_invoice_id", R.prop($invoice, "id")]), "where", ["status", CustomerPaymentLink.PENDING]), "where", [(($q: any): any => R.call(R.call($q, "whereNull", ["expires_at"]), "orWhere", ["expires_at", ">", F.now()]))]), "latest", ["id"]), "get", []));
$same = (await R.call($open, "first", [(($l: any): any => (F.abs((R.num(R.prop($l, "amount")) - R.num($wanted))) < 0.0005))]));
if (R.t($same)) {
return R.l($same, true);
}
if (R.t(R.call($open, "isNotEmpty", []))) {
R.raise(new RuntimeException(F.__("على الفاتورة رابطُ دفعٍ قائم بمبلغ :n لم يُدفع بعد — ألغه أوّلًا من «المالية ← روابط الدفع» قبل طلب مبلغٍ آخر، فلا يُطلب المالُ مرّتين.", R.m(["n", F.number_format(R.num(R.prop((await R.call($open, "first", [])), "amount")), 3)]))));
}
$doubt = (await PaymentLinks.doubt($invoice));
if ((R.t($doubt) && !R.t($replaceUncertain))) {
R.raise(new UncertainPaymentLink(F.__("لم تُعرف نتيجةُ المحاولة السابقة: انقطع الاتصال بـ Paymob، فقد يكون الرابطُ أُنشئ هناك دون أن يصلنا. لا يُعاد الطلبُ وحده — إن طلبت رابطًا جديدًا فأرسل الجديدَ وحده للعميل.")));
}
$link = (await PaymentLinks.create($bid, $customer, $invoice, $amount, $description, $userId, $days));
if (R.t($doubt)) {
(await R.call(R.call($doubt, "forceFill", [R.m(["meta", F.array_merge(R.arr(R.prop($doubt, "meta")), R.m(["replaced_by", R.prop($link, "id")]))])]), "save", []));
(await Activity.log("updated", (("طُلب رابطُ دفعٍ جديد للفاتورة " + R.s(R.prop($invoice, "number"))) + " بعد محاولةٍ لم تُعرف نتيجتُها — بقرار من طلبه"), R.m(["subject_id", R.prop($link, "id")], ["subject_type", "customer_payment_link"], ["business_id", $bid])));
}
return R.l($link, false);
} finally {
(await R.call($lock, "release", []));
}
  }

  static async gateway($businessId: any): Promise<any> {
let $row: any; $businessId = R.int($businessId); 
$row = (await PaymobSettings.row($businessId));
return ((R.call($row, "linksReady", [], true) === true) ? $row : null);
  }

  static async lastFailure($invoice: any): Promise<any> {
let $last: any; 
$last = (await R.call(R.call(R.call(CustomerPaymentLink.query().where("business_id", R.prop($invoice, "business_id")), "where", ["customer_invoice_id", R.prop($invoice, "id")]), "latest", ["id"]), "first", []));
return ((R.t($last) && R.same(R.prop($last, "status"), CustomerPaymentLink.FAILED)) ? $last : null);
  }

  static phone($raw: any): any {
let $digits: any; $raw = R.s($raw); 
$digits = (F.preg_replace("/\\D+/", "", $raw) ?? "");
return ((($digits === "")) ? null : ((F.str_starts_with($digits, "968") && (F.strlen($digits) === 11))) ? ("+" + R.s($digits)) : ((F.strlen($digits) === 8)) ? ("+968" + R.s($digits)) : ("+" + F.ltrim($digits, "0")));
  }

  static async ready($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return ((await PaymentLinks.gateway($businessId)) != null);
  }
}
R.register(PaymentLinks)

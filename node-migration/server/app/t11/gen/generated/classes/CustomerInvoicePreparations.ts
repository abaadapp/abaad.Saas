// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { OrderStatus } from './OrderStatus.js'
import { FlowerOrder } from './FlowerOrder.js'
import { CustomerInvoicePreparation } from './CustomerInvoicePreparation.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { PrintJobs } from './PrintJobs.js'
import { Activity } from './Activity.js'
import { WhatsAppOrders } from './WhatsAppOrders.js'
import { WhatsAppAutomation } from './WhatsAppAutomation.js'
import { CustomerPayment } from './CustomerPayment.js'
import { CustomerPayments } from './CustomerPayments.js'
import { CustomerPaymentAllocation } from './CustomerPaymentAllocation.js'
import { Customer } from './Customer.js'
import { CardIdentity } from './CardIdentity.js'
import { Business } from './Business.js'
import { Cheques } from './Cheques.js'
import { PrintJob } from './PrintJob.js'
import { R, F, DB, Carbon, ValidationException, Log, Rule } from '../../runtime/index.js'

export class CustomerInvoicePreparations {
  static fqcn = "App\\Support\\CustomerInvoicePreparations"
  static get CLOSED(): any { return R.once(this, 'CLOSED', () => R.l(OrderStatus.DELIVERED, OrderStatus.PICKED_UP)) }
  static get NOT_FOR(): any { return R.once(this, 'NOT_FOR', () => R.m([FlowerOrder.PICKUP, R.l(OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED, OrderStatus.DELIVERY_FAILED)], [FlowerOrder.DELIVERY, R.l(OrderStatus.PICKED_UP)])) }
  static get LABELS(): any { return R.once(this, 'LABELS', () => R.m(["branch_id", "الفرع"], ["fulfillment_type", "نوع التسليم"], ["scheduled_for", "الموعد"], ["recipient_name", "المستلم"], ["recipient_phone", "هاتف المستلم"], ["delivery_address", "العنوان"], ["delivery_notes", "تعليمات التوصيل"], ["internal_notes", "ملاحظات التجهيز"], ["is_gift", "الهدية"], ["occasion_type", "المناسبة"], ["occasion_text", "المناسبة"], ["card_message", "رسالة البطاقة"], ["sender_name", "اسم المرسل"], ["hide_sender", "إخفاء اسم المرسل"])) }
  static get FIELDS(): any { return R.once(this, 'FIELDS', () => R.l("branch_id", "fulfillment_type", "scheduled_for", "recipient_name", "recipient_phone", "delivery_address", "delivery_notes", "internal_notes", "is_gift", "occasion_type", "occasion_text", "card_message", "sender_name", "hide_sender")) }
  static get FROM_PAYMENT(): any { return R.once(this, 'FROM_PAYMENT', () => "payment") }
  static get FIRST(): any { return R.once(this, 'FIRST', () => OrderStatus.CONFIRMED) }

  static async activate($invoiceId: any, $source: any, $paymentId: any = null, $userId: any = null, $quiet: any = false): Promise<any> {
$invoiceId = R.int($invoiceId); $source = R.s($source); if ($paymentId != null) $paymentId = R.int($paymentId); if ($userId != null) $userId = R.int($userId); $quiet = R.t($quiet); 
return (await DB.transaction((async () => { let $prep: any, $invoice: any, $why: any, $preparationId: any, $businessId: any; $prep = (await R.call(R.call(CustomerInvoicePreparation.query().where("customer_invoice_id", $invoiceId), "lockForUpdate", []), "first", []));
if (!R.t($prep)) {
return R.l(null, F.__("لم يُطلب تجهيزٌ لهذه الفاتورة."));
}
if (R.t(R.call($prep, "isActive", []))) {
return R.l(null, null);
}
$invoice = (await R.call(R.call(CustomerInvoice.query().whereKey($invoiceId), "lockForUpdate", []), "firstOrFail", []));
if (R.t(($why = (await CustomerInvoicePreparations.blocker($prep, $invoice))))) {
return R.l(null, $why);
}
(await R.call(R.call($prep, "forceFill", [R.m(["activated_at", F.now()], ["activation_source", $source], ["activation_payment_id", $paymentId], ["activated_by", $userId], ["activation_error", null], ["status", CustomerInvoicePreparations.FIRST], ["status_changed_at", F.now()])]), "save", []));
if (!R.t($quiet)) {
(await PrintJobs.queueInvoiceInternal($prep));
}
(await Activity.log("created", (("وصلت الفاتورة " + R.s(R.prop($invoice, "number"))) + " إلى لوحة التجهيز بعد سدادها"), R.m(["subject_id", R.prop($prep, "id")], ["subject_type", "customer_invoice_preparation"], ["business_id", R.int(R.prop($prep, "business_id"))])));
if (R.t($quiet)) {
return R.l($prep, null);
}
(await DB.afterCommit((async () => (await WhatsAppOrders.prepared($invoiceId)))));
$preparationId = R.int(R.prop($prep, "id"));
$businessId = R.int(R.prop($prep, "business_id"));
(await DB.afterCommit((async () => (await WhatsAppAutomation.handlePreparation($businessId, $preparationId, null, CustomerInvoicePreparations.FIRST)))));
return R.l($prep, null); })));
  }

  static async afterIssuedPaid($invoiceId: any, $userId: any = null): Promise<any> {
$invoiceId = R.int($invoiceId); if ($userId != null) $userId = R.int($userId); 
(await CustomerInvoicePreparations.settled($invoiceId, null, $userId));
  }

  static async afterPayment($paymentId: any): Promise<any> {
let $payment: any, $waiting: any, $e: any, $invoiceId: any; $paymentId = R.int($paymentId); 
try {
$payment = (await CustomerPayment.query().find($paymentId));
if (((!R.t($payment) || R.same(R.prop($payment, "method"), CustomerPayments.PAYMOB)) || !R.t((await CustomerInvoicePreparations.paymentCounts($payment))))) {
return null;
}
$waiting = (await R.call(R.call(R.call(R.call(CustomerInvoicePreparation.query().where("business_id", R.prop($payment, "business_id")), "whereNull", ["activated_at"]), "whereIn", ["customer_invoice_id", R.call(CustomerPaymentAllocation.query().where("customer_payment_id", R.prop($payment, "id")), "select", ["customer_invoice_id"])]), "orderBy", ["id"]), "pluck", ["customer_invoice_id"]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
return null;
}
}
L1: for (const [, v1] of R.each($waiting)) {
$invoiceId = v1;
(await CustomerInvoicePreparations.settled(R.int($invoiceId), R.int(R.prop($payment, "id")), (R.t(R.prop($payment, "created_by")) ? R.int(R.prop($payment, "created_by")) : null)));
}
  }

  static attributes($prefix: any = "preparation."): any {
$prefix = R.s($prefix); 
return R.m([(R.s($prefix) + "fulfillment_type"), F.__("نوع التسليم")], [(R.s($prefix) + "branch_id"), F.__("فرع التجهيز")], [(R.s($prefix) + "scheduled_for"), F.__("موعد التسليم")], [(R.s($prefix) + "recipient_name"), F.__("اسم المستلم")], [(R.s($prefix) + "recipient_phone"), F.__("هاتف المستلم")], [(R.s($prefix) + "delivery_address"), F.__("عنوان التوصيل")], [(R.s($prefix) + "delivery_notes"), F.__("تعليمات التوصيل")], [(R.s($prefix) + "internal_notes"), F.__("ملاحظات التجهيز")], [(R.s($prefix) + "occasion_type"), F.__("المناسبة")], [(R.s($prefix) + "occasion_text"), F.__("المناسبة")], [(R.s($prefix) + "card_message"), F.__("رسالة البطاقة")], [(R.s($prefix) + "sender_name"), F.__("اسم المرسل")]);
  }

  static async blocker($prep: any, $invoice: any): Promise<any> {

return ((!R.same(R.int(R.prop($invoice, "business_id")), R.int(R.prop($prep, "business_id")))) ? F.__("الفاتورة لا تخصّ هذا النشاط.") : (!R.t((await CustomerInvoicePreparations.on(R.int(R.prop($prep, "business_id")))))) ? F.__("التجهيز بعد السداد غير مفعّل لهذا النشاط.") : (!R.same(R.prop($invoice, "status"), CustomerInvoice.ISSUED)) ? F.__("الفاتورة غير صادرة.") : ((R.cmp((await R.call($invoice, "outstanding", [])), 0.0005) > 0)) ? F.__("الفاتورة لم تُسدَّد بالكامل بعد.") : (R.t((await R.call($invoice, "coversOrders", [])))) ? F.__("هذه الفاتورة تغطّي طلبات تُجهَّز من لوحة التجهيز أصلًا.") : null);
  }

  static comparable($prep: any): any {
let $out: any, $field: any, $value: any; 
$out = R.l();
L2: for (const [, v2] of R.each(CustomerInvoicePreparations.FIELDS)) {
$field = v2;
$value = R.call($prep, "getAttribute", [$field]);
$out = R.put($out, [$field], R.cp(((R.isA($value, "DateTimeInterface")) ? R.call($value, "format", ["Y-m-d H:i"]) : (R.t(F.is_bool($value))) ? (R.t($value) ? "1" : "0") : F.trim(R.s($value)))));
}
return $out;
  }

  static async normalize($input: any, $invoice: any): Promise<any> {
let $text: any, $type: any, $hide: any, $data: any, $confirmed: any, $customer: any, $names: any, $reveals: any, $name: any; 
$text = (($k: any): any => { $k = R.s($k); return (F.filled((R.at($input, $k) ?? null)) ? F.trim(R.s(R.at($input, $k))) : null) });
$type = R.s((R.at($input, "fulfillment_type") ?? ""));
$hide = F.filter_var((R.at($input, "hide_sender") ?? false), 258);
$data = R.m(["branch_id", R.int(R.at($input, "branch_id"))], ["fulfillment_type", $type], ["scheduled_for", Carbon.parse(R.s(R.at($input, "scheduled_for")))], ["recipient_name", $text("recipient_name")], ["recipient_phone", $text("recipient_phone")], ["delivery_address", (R.same($type, FlowerOrder.DELIVERY) ? $text("delivery_address") : null)], ["delivery_notes", $text("delivery_notes")], ["internal_notes", $text("internal_notes")], ["is_gift", F.filter_var((R.at($input, "is_gift") ?? false), 258)], ["occasion_type", $text("occasion_type")], ["occasion_text", (((R.at($input, "occasion_type") ?? null) === "other") ? $text("occasion_text") : null)], ["card_message", $text("card_message")], ["sender_name", $text("sender_name")], ["hide_sender", $hide]);
$confirmed = null;
if ((R.t($hide) && F.filled(R.at($data, "card_message")))) {
$customer = (await R.call(Customer.query().withTrashed(), "find", [R.prop($invoice, "customer_id")]));
$names = F.array_filter(R.l(R.at($data, "sender_name"), R.prop($invoice, "customer_name"), R.prop($customer, "name")));
$reveals = false;
L3: for (const [, v3] of R.each($names)) {
$name = v3;
$reveals = (R.t($reveals) || R.t(CardIdentity.reveals(R.s(R.at($data, "card_message")), R.s($name), R.s((R.prop($customer, "phone") ?? "")), R.s(R.at($data, "recipient_name")))));
}
$reveals = (R.t($reveals) || R.t(CardIdentity.reveals(R.s(R.at($data, "card_message")), "", R.s((R.prop($customer, "phone") ?? "")))));
if (R.t($reveals)) {
if (!R.t(F.filter_var((R.at($input, "card_identity_confirmed") ?? false), 258))) {
R.raise(ValidationException.withMessages(R.m(["preparation.card_message", F.__("رسالة البطاقة قد تحتوي على اسم المرسل أو رقمه مع أنه اختار إخفاء اسمه — عدّلها أو أكّد طباعتها كما هي.")])));
}
$confirmed = F.now();
}
}
$data = R.put($data, ["card_identity_confirmed_at"], R.cp($confirmed));
return $data;
  }

  static async on($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return R.t((await R.call(Business.query().whereKey($businessId), "value", ["customer_invoice_preparation_enabled"])));
  }

  static async paymentCounts($payment: any): Promise<any> {

return (((R.prop($payment, "cancelled_at") == null) && !R.same(R.prop($payment, "cheque_status"), Cheques.BOUNCED)) && R.t((await CustomerInvoicePreparations.sinceOpened(R.int(R.prop($payment, "business_id")), R.prop($payment, "created_at")))));
  }

  static async remember($invoiceId: any, $e: any): Promise<any> {
let $inner: any; void $e; if ($invoiceId != null) $invoiceId = R.int($invoiceId); 
if (!R.t($invoiceId)) {
return null;
}
try {
(await R.call(R.call(CustomerInvoicePreparation.query().where("customer_invoice_id", $invoiceId), "whereNull", ["activated_at"]), "update", [R.m(["activation_error", F.mb_substr(F.__("تعذّر إرسال المهمّة إلى لوحة التجهيز — ستُعاد المحاولة."), 0, 500)], ["updated_at", F.now()])]));
} catch (err: any) {
R.fatal(err);
{
$inner = err;
Log.error("customer invoice preparation: لم يُكتب سببُ السقوط", R.m(["invoice", $invoiceId], ["error", R.call($inner, "getMessage", [])]));
}
}
  }

  static async rules($businessId: any, $prefix: any = "preparation."): Promise<any> {
let $p: any, $wanted: any, $delivery: any; $businessId = R.int($businessId); $prefix = R.s($prefix); 
$p = $prefix;
$wanted = (("required_if_accepted:" + R.s($p)) + "enabled");
$delivery = (($rule: any): any => { $rule = R.s($rule); return ((((R.s($rule) + ":") + R.s($p)) + "fulfillment_type,") + R.s(FlowerOrder.DELIVERY)) });
return R.m([(R.s($p) + "enabled"), R.l("nullable", "boolean")], [(R.s($p) + "fulfillment_type"), R.l("nullable", $wanted, Rule.in(FlowerOrder.FULFILLMENT))], [(R.s($p) + "branch_id"), R.l("nullable", $wanted, "integer", R.call(Rule.exists("branches", "id"), "where", ["business_id", $businessId]))], [(R.s($p) + "scheduled_for"), R.l("nullable", $wanted, "date")], [(R.s($p) + "recipient_name"), R.l("nullable", $wanted, "string", "max:120")], [(R.s($p) + "recipient_phone"), F.array_merge(R.l("nullable", $wanted), F.array_values(F.array_diff(FlowerOrder.PHONE_RULE, R.l("nullable"))))], [(R.s($p) + "delivery_address"), R.l("nullable", $delivery("required_if"), "string", "max:500")], [(R.s($p) + "delivery_notes"), R.l("nullable", "string", "max:1000")], [(R.s($p) + "internal_notes"), R.l("nullable", "string", "max:2000")], [(R.s($p) + "is_gift"), R.l("nullable", "boolean")], [(R.s($p) + "occasion_type"), R.l("nullable", Rule.in((await FlowerOrder.allOccasions($businessId))))], [(R.s($p) + "occasion_text"), R.l("nullable", "string", "max:40")], [(R.s($p) + "card_message"), R.l("nullable", "string", ("max:" + R.s(FlowerOrder.CARD_MAX)))], [(R.s($p) + "sender_name"), R.l("nullable", "string", "max:120")], [(R.s($p) + "hide_sender"), R.l("nullable", "boolean")], [(R.s($p) + "card_identity_confirmed"), R.l("nullable", "boolean")]);
  }

  static async save($invoice: any, $input: any, $userId: any = null, $effect: any = null): Promise<any> {
let $bid: any, $data: any; if ($userId != null) $userId = R.int($userId); 
$effect = R.m(["changed", R.l()], ["reprinted", false], ["retargeted", false]);
$bid = R.int(R.prop($invoice, "business_id"));
if (!R.t((await CustomerInvoicePreparations.on($bid)))) {
R.raise(ValidationException.withMessages(R.m(["preparation", F.__("التجهيز بعد السداد غير مفعّل لهذا النشاط.")])));
}
if (R.same(R.prop($invoice, "status"), CustomerInvoice.CANCELLED)) {
R.raise(ValidationException.withMessages(R.m(["preparation", F.__("الفاتورة ملغاة — لا تُرسل إلى التجهيز.")])));
}
if (R.t((await R.call($invoice, "coversOrders", [])))) {
R.raise(ValidationException.withMessages(R.m(["preparation", F.__("هذه الفاتورة تغطّي طلبات تُجهَّز من لوحة التجهيز أصلًا.")])));
}
$data = (await CustomerInvoicePreparations.normalize($input, $invoice));
return (await DB.transaction((async () => { let $current: any, $before: any, $oldBranch: any, $changed: any, $labels: any, $job: any, _t1c1: any, $prep: any, _t2c1: any; $current = (await R.call(R.call(CustomerInvoicePreparation.query().where("customer_invoice_id", R.prop($invoice, "id")), "lockForUpdate", []), "first", []));
if ((R.t($current) && F.in_array(R.prop($current, "status"), CustomerInvoicePreparations.CLOSED, true))) {
R.raise(ValidationException.withMessages(R.m(["preparation", F.__("سُلّمت هذه المهمّة — لا تُعدَّل بعد التسليم.")])));
}
if (R.t($current)) {
if ((R.t(R.call($current, "isActive", [])) && F.in_array(R.s(R.prop($current, "status")), (R.at(CustomerInvoicePreparations.NOT_FOR, R.at($data, "fulfillment_type")) ?? R.l()), true))) {
R.raise(ValidationException.withMessages(R.m(["preparation.fulfillment_type", F.__("المهمّة «:status» — لا يتغيّر نوع التسليم تحت هذه الحال. انقلها إلى حالٍ تصلح للنوع الجديد أولًا.", R.m(["status", F.__(R.s(R.prop($current, "status")))]))])));
}
$before = CustomerInvoicePreparations.comparable($current);
$oldBranch = ((R.prop($current, "branch_id") != null) ? R.int(R.prop($current, "branch_id")) : null);
(await R.call(R.call($current, "forceFill", [$data]), "save", []));
$changed = F.array_keys(F.array_diff_assoc(CustomerInvoicePreparations.comparable($current), $before));
if (R.same($changed, R.l())) {
return $current;
}
$labels = F.array_values(F.array_unique(F.array_map((($f: any): any => R.at(CustomerInvoicePreparations.LABELS, $f)), $changed)));
$effect = R.put($effect, ["changed"], R.cp(F.array_map((($l: any): any => F.__($l)), $labels)));
if (R.t(R.call($current, "isActive", []))) {
$job = (await PrintJobs.forPreparation($current));
if ((R.t($job) && F.in_array(R.prop($job, "status"), R.l(PrintJob.PRINTED, PrintJob.REQUESTED, PrintJob.CLAIMED), true))) {
(await PrintJobs.reissueInvoiceInternal($current));
$effect = R.put($effect, ["reprinted"], true);
} else if (((R.t($job) && F.in_array(R.prop($job, "status"), PrintJobs.FOLLOWS, true)) && !R.same($oldBranch, R.int(R.prop($current, "branch_id"))))) {
$effect = R.put($effect, ["retargeted"], R.cp((await PrintJobs.followBranch($job, R.int(R.prop($current, "branch_id"))))));
}
}
(await Activity.log("updated", ((("عدّل تجهيز الفاتورة " + R.s((R.t(_t1c1 = R.prop($invoice, "number")) ? _t1c1 : ("#" + R.s(R.prop($invoice, "id")))))) + ": ") + F.implode("، ", $labels)), R.m(["subject_id", R.prop($current, "id")], ["subject_type", "customer_invoice_preparation"], ["business_id", $bid])));
return $current;
}
$prep = (await CustomerInvoicePreparation.query().create(R.add($data, R.m(["business_id", $bid], ["customer_invoice_id", R.prop($invoice, "id")], ["created_by", $userId]))));
(await Activity.log("created", (("طلب تجهيز الفاتورة " + R.s((R.t(_t2c1 = R.prop($invoice, "number")) ? _t2c1 : ("#" + R.s(R.prop($invoice, "id")))))) + " بعد سدادها"), R.m(["subject_id", R.prop($prep, "id")], ["subject_type", "customer_invoice_preparation"], ["business_id", $bid])));
return $prep; })));
  }

  static async settled($invoiceId: any, $paymentId: any, $userId: any): Promise<any> {
let $e: any; $invoiceId = R.int($invoiceId); if ($paymentId != null) $paymentId = R.int($paymentId); if ($userId != null) $userId = R.int($userId); 
try {
(await CustomerInvoicePreparations.activate($invoiceId, CustomerInvoicePreparations.FROM_PAYMENT, $paymentId, $userId));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
(await CustomerInvoicePreparations.remember($invoiceId, $e));
}
}
  }

  static async sinceOpened($businessId: any, $at: any): Promise<any> {
let $since: any; $businessId = R.int($businessId); 
$since = (await R.call(Business.query().whereKey($businessId), "value", ["customer_invoice_preparation_enabled_at"]));
return (($since == null) || (($at != null) && !R.t(R.call(Carbon.instance($at), "lessThan", [Carbon.parse($since)]))));
  }
}
R.register(CustomerInvoicePreparations)

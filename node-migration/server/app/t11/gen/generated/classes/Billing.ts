// حُرّر بيد منذ 2027-01-01 (closeTrial): لا يُشغَّل المولّدُ فوقه
// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Invoice } from './Invoice.js'
import { UnifiedAgreement } from './UnifiedAgreement.js'
import { Subscription } from './Subscription.js'
import { WhatsAppPacks } from './WhatsAppPacks.js'
import { AddonOrders } from './AddonOrders.js'
import { Activity } from './Activity.js'
import { SubscriptionFile } from './SubscriptionFile.js'
import { Business } from './Business.js'
import { Agreement } from './Agreement.js'
import { PricingPolicy } from './PricingPolicy.js'
import { PlatformInvoiceDesign } from './PlatformInvoiceDesign.js'
import { PlatformPaper } from './PlatformPaper.js'
import { Entitlements } from './Entitlements.js'
import { closeTrial } from '../../../../settings/open_trial.js'
import { ctx } from '../../runtime/ctx.js'
import { R, F, DB, DomainException, InvalidArgumentException } from '../../runtime/index.js'

export class Billing {
  static fqcn = "App\\Support\\Billing"
  static get SUB_PENDING(): any { return R.once(this, 'SUB_PENDING', () => "بانتظار السداد") }
  static get SUB_CANCELLED(): any { return R.once(this, 'SUB_CANCELLED', () => "ملغى") }
  static get UNPAID(): any { return R.once(this, 'UNPAID', () => "غير مدفوعة") }
  static get KIND_SUBSCRIPTION(): any { return R.once(this, 'KIND_SUBSCRIPTION', () => "اشتراك") }
  static get PAID(): any { return R.once(this, 'PAID', () => "مدفوعة") }
  static get KIND_MESSAGES(): any { return R.once(this, 'KIND_MESSAGES', () => "رسائل") }
  static get CANCELLED(): any { return R.once(this, 'CANCELLED', () => "ملغاة") }
  static get CYCLES(): any { return R.once(this, 'CYCLES', () => R.l("monthly", "semiannual", "yearly")) }
  static get KIND_ADDON(): any { return R.once(this, 'KIND_ADDON', () => "إضافة") }
  static get SUB_ACTIVE(): any { return R.once(this, 'SUB_ACTIVE', () => "نشط") }

  static extend($from: any, $cycle: any): any {
let _t1: any; if ($cycle != null) $cycle = R.s($cycle); 
return (_t1 = $cycle, (_t1 === "yearly") ? R.call(R.call($from, "copy", []), "addYearsNoOverflow", [1]) : (_t1 === "semiannual") ? R.call(R.call($from, "copy", []), "addMonthsNoOverflow", [6]) : R.call(R.call($from, "copy", []), "addMonthsNoOverflow", [1]));
  }

  static async hasPaidSubscription($business: any): Promise<any> {

return (await R.call(R.call(R.call(Invoice.query().where("business_id", R.prop($business, "id")), "where", ["status", Billing.PAID]), "where", ["kind", Billing.KIND_SUBSCRIPTION]), "exists", []));
  }

  static async issue($business: any, $amount: any, $plan: any = null): Promise<any> {
$amount = R.num($amount); 
$plan ??= (await R.prop($business, "plan"));
return (await DB.transaction((async () => (await Invoice.query().create(R.m(["number", (await Billing.nextNumber(R.int(R.prop($business, "id"))))], ["business_id", R.prop($business, "id")], ["plan_id", (R.prop($plan, "id") ?? R.prop($business, "plan_id"))], ["amount", $amount], ["issued_at", F.now()], ["status", Billing.UNPAID], ["kind", Billing.KIND_SUBSCRIPTION], ["note", R.prop($plan, "name")]))))));
  }

  static async markPaid($invoice: any): Promise<any> {

(await DB.transaction((($invoice$0: any): any => (async () => { let $renewal: any; let $invoice: any = R.cp($invoice$0); $invoice = (await R.call(R.call(Invoice.query().whereKey(R.prop($invoice, "id")), "lockForUpdate", []), "first", []));
if ((!R.t($invoice) || R.same(R.prop($invoice, "status"), Billing.PAID))) {
return null;
}
if (R.same(R.prop($invoice, "status"), Billing.CANCELLED)) {
R.raise(new DomainException(F.__("الفاتورة :n ملغاة، فلا يُسجَّل سدادها.", R.m(["n", R.prop($invoice, "number")]))));
}
(await UnifiedAgreement.assertInvoiceSigned($invoice));
if (R.same((R.prop($invoice, "kind") ?? Billing.KIND_SUBSCRIPTION), Billing.KIND_SUBSCRIPTION)) {
$renewal = (await R.call(R.call(Subscription.query().where("invoice_id", R.prop($invoice, "id")), "lockForUpdate", []), "first", []));
(R.t($renewal) ? (await Billing.start($invoice, $renewal)) : (await Billing.settleLegacy($invoice)));
}
(await R.call($invoice, "update", [R.m(["status", Billing.PAID])]));
// بيد (2027-01-01): أوّلُ اشتراكٍ مدفوعٍ يُغلق ما فتحته التجربة — settings/open_trial.ts
if (R.same((R.prop($invoice, "kind") ?? Billing.KIND_SUBSCRIPTION), Billing.KIND_SUBSCRIPTION)) await closeTrial(ctx().db as any, Number(R.prop($invoice, "business_id")));
(await WhatsAppPacks.settle($invoice));
(await AddonOrders.settle($invoice));
(await Activity.log("created", ("سجّل سداد الفاتورة: " + R.s(R.prop($invoice, "number"))), R.m(["business_id", null], ["subject_id", R.prop($invoice, "id")]))); }))(R.cp($invoice))));
$invoice = (await R.call($invoice, "fresh", []));
if (R.same(R.prop($invoice, "status"), Billing.PAID)) {
(await DB.afterCommit((($invoice: any): any => (async () => (await SubscriptionFile.archiveInvoice($invoice))))($invoice)));
}
return $invoice;
  }

  static async nextNumber($businessId: any = null): Promise<any> {
let $last: any, $n: any; if ($businessId != null) $businessId = R.int($businessId); 
if (($businessId != null)) {
(await R.call(R.call(Business.query().whereKey($businessId), "lockForUpdate", []), "value", ["id"]));
}
if ((R.call(DB.connection(), "getDriverName", []) === "pgsql")) {
(await DB.select("select pg_advisory_xact_lock(hashtext('platform-invoice-number'))"));
}
$last = (await R.call(R.call(Invoice.query().where("number", "like", "INV-P-%"), "orderByRaw", ["LENGTH(number) DESC, number DESC"]), "value", ["number"]));
$n = (R.t($last) ? (R.int(F.substr($last, 6)) + 1) : 1);
return ("INV-P-" + R.s(F.str_pad(R.s($n), 4, "0", 0)));
  }

  static async pendingRenewal($business: any): Promise<any> {

return (await R.call(R.call(R.call(R.call(Subscription.query().with("invoice"), "where", ["business_id", R.prop($business, "id")]), "where", ["status", Billing.SUB_PENDING]), "latest", ["id"]), "first", []));
  }

  static async price($business: any, $cycle: any): Promise<any> {
let $agreement: any; $cycle = R.s($cycle); 
$agreement = (await Agreement.of($business));
if ((((($agreement != null) && (R.prop($agreement, "renewal_price") != null)) && R.same(R.prop($agreement, "cycle"), $cycle)) && R.same(R.int(R.prop($agreement, "reference_plan_id")), R.int(R.prop($business, "plan_id"))))) {
return R.num(R.prop($agreement, "renewal_price"));
}
return (await PricingPolicy.planPrice($business, $cycle));
  }

  static async renew($business: any, $cycle: any = "monthly"): Promise<any> {
$cycle = R.s($cycle); 
if (!F.in_array($cycle, Billing.CYCLES, true)) {
R.raise(new InvalidArgumentException(("Unknown billing cycle: " + R.s($cycle))));
}
return (await DB.transaction((($business$0: any): any => (async () => { let $open: any, $amount: any, $invoice: any, $subscription: any; let $business: any = R.cp($business$0); $business = (await R.call(R.call(Business.query().whereKey(R.prop($business, "id")), "lockForUpdate", []), "firstOrFail", []));
if (R.t(($open = (await Billing.pendingRenewal($business))))) {
R.raise(new DomainException(F.__("للمتجر فاتورةُ تجديد :n بانتظار السداد. سجّل سدادها أو ألغِها قبل إصدار غيرها.", R.m(["n", (R.prop((await R.prop($open, "invoice")), "number") ?? "—")]))));
}
$amount = (await Billing.price($business, $cycle));
$invoice = (await Billing.issue($business, $amount));
(await PlatformPaper.freeze($invoice, "renewal", R.l(R.m(["type", "plan"], ["code", ("plan:" + R.s(R.prop($business, "plan_id")))], ["unit", $amount], ["name", (await PlatformPaper.worded("تجديد اشتراك — :p", R.m(["p", (R.call((await R.prop($business, "plan")), "nameIn", [(await PlatformInvoiceDesign.language())], true) ?? "—")])))])), $cycle));
$subscription = (await Subscription.query().create(R.m(["business_id", R.prop($business, "id")], ["plan_id", R.prop($business, "plan_id")], ["starts_at", null], ["ends_at", null], ["amount", $amount], ["payment_status", "غير مدفوع"], ["status", Billing.SUB_PENDING], ["invoice_id", R.prop($invoice, "id")], ["cycle", $cycle])));
(await Activity.log("created", (((("أصدر فاتورة تجديد " + R.s(R.prop($invoice, "number"))) + " لـ") + R.s(R.prop($business, "name"))) + " — بانتظار السداد"), R.m(["business_id", null], ["subject_id", R.prop($business, "id")])));
return R.m(["subscription", $subscription], ["invoice", $invoice]); }))(R.cp($business))));
  }

  static async settleLegacy($invoice: any): Promise<any> {
let $candidates: any; 
if (!R.t(R.prop($invoice, "created_at"))) {
return null;
}
$candidates = (await R.call(R.call(R.call(R.call(R.call(R.call(R.call(Subscription.query().where("business_id", R.prop($invoice, "business_id")), "whereNull", ["invoice_id"]), "where", ["payment_status", "غير مدفوع"]), "where", ["amount", R.prop($invoice, "amount")]), "whereBetween", ["created_at", R.l(R.call(R.call(R.prop($invoice, "created_at"), "copy", []), "subSeconds", [5]), R.call(R.call(R.prop($invoice, "created_at"), "copy", []), "addSeconds", [5]))]), "lockForUpdate", []), "limit", [2]), "get", []));
if (((await R.call($candidates, "count", [])) === 1)) {
(await R.call((await R.call($candidates, "first", [])), "update", [R.m(["payment_status", "مدفوع"])]));
}
  }

  static async start($invoice: any, $renewal: any): Promise<any> {
let $business: any, $upgrade: any, $expected: any, $from: any, $ends: any; 
if (!R.same(R.int(R.prop($renewal, "business_id")), R.int(R.prop($invoice, "business_id")))) {
R.raise(new DomainException(F.__("تجديد هذه الفاتورة لمتجرٍ آخر، فلم يُسجَّل السداد.")));
}
if (!R.same(R.prop($renewal, "status"), Billing.SUB_PENDING)) {
R.raise(new DomainException(F.__("تجديد الفاتورة :n ليس بانتظار السداد، فلم يُسجَّل السداد.", R.m(["n", R.prop($invoice, "number")]))));
}
$business = (await R.call(R.call(Business.query().whereKey(R.prop($invoice, "business_id")), "lockForUpdate", []), "firstOrFail", []));
$upgrade = (R.prop($renewal, "from_plan_id") != null);
$expected = (R.t($upgrade) ? R.prop($renewal, "from_plan_id") : R.prop($renewal, "plan_id"));
if ((R.t($expected) && !R.same(R.int($expected), R.int(R.prop($business, "plan_id"))))) {
R.raise(new DomainException(F.__("تغيّرت باقة المتجر بعد إصدار الفاتورة :n. ألغِها وأصدر فاتورة تجديد بالباقة الحالية.", R.m(["n", R.prop($invoice, "number")]))));
}
$from = (((!R.t($upgrade) && R.t(R.prop($business, "ends_at"))) && R.t(R.call(R.prop($business, "ends_at"), "isFuture", []))) ? R.call(R.prop($business, "ends_at"), "copy", []) : R.call(F.now(), "startOfDay", []));
$ends = Billing.extend($from, R.prop($renewal, "cycle"));
(await R.call($renewal, "update", [R.m(["starts_at", $from], ["ends_at", $ends], ["payment_status", "مدفوع"], ["status", Billing.SUB_ACTIVE])]));
(await R.call($business, "update", [R.add(R.m(["starts_at", (R.prop($business, "starts_at") ?? R.call(F.now(), "startOfDay", []))], ["ends_at", $ends], ["status", "نشط"]), (R.t($upgrade) ? R.m(["plan_id", R.prop($renewal, "plan_id")]) : R.l()))]));
if (R.t($upgrade)) {
Entitlements.flush();
}
(await Activity.log("updated", ((((("فُعّل تجديد " + R.s(R.prop($business, "name"))) + " حتى ") + R.s(R.call($ends, "format", ["Y-m-d"]))) + " بسداد ") + R.s(R.prop($invoice, "number"))), R.m(["business_id", null], ["subject_id", R.prop($business, "id")])));
  }
}
R.register(Billing)

// حُرّر بيد منذ 2027-01-01 (closeTrial): لا يُشغَّل المولّدُ فوقه
// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SignupRequest } from './SignupRequest.js'
import { Activity } from './Activity.js'
import { UnifiedAgreement } from './UnifiedAgreement.js'
import { Billing } from './Billing.js'
import { NewMerchantSubscription } from './NewMerchantSubscription.js'
import { Business } from './Business.js'
import { Plan } from './Plan.js'
import { Sectors } from './Sectors.js'
import { PlanLimits } from './PlanLimits.js'
import { Agreement } from './Agreement.js'
import { Catalog } from './Catalog.js'
import { PricingPolicy } from './PricingPolicy.js'
import { Entitlements } from './Entitlements.js'
import { AddonOrders } from './AddonOrders.js'
import { AddonOrder } from './AddonOrder.js'
import { CrmLead } from './CrmLead.js'
import { Crm } from './Crm.js'
import { CrmLeads } from './CrmLeads.js'
import { Contention } from './Contention.js'
import { SubscriptionFile } from './SubscriptionFile.js'
import { MerchantAccount } from './MerchantAccount.js'
import { SignupQuote } from './SignupQuote.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { BusinessTypes } from './BusinessTypes.js'
import { PlatformAttachment } from './PlatformAttachment.js'
import { PlatformDocument } from './PlatformDocument.js'
import { Invoice } from './Invoice.js'
import { Subscription } from './Subscription.js'
import { SubscriptionAddon } from './SubscriptionAddon.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { Demo } from './Demo.js'
import { Currency } from './Currency.js'
import { SubscriptionAgreement } from './SubscriptionAgreement.js'
import { AgreementEditor } from './AgreementEditor.js'
import { closeTrial } from '../../../../settings/open_trial.js'
import { ctx } from '../../runtime/ctx.js'
import { R, F, DomainException, DB, ValidationException, Validator, Str, Storage, Rule } from '../../runtime/index.js'

export class SignupRequests {
  static fqcn = "App\\Support\\Signup\\SignupRequests"
  static get COMPLETED(): any { return R.once(this, 'COMPLETED', () => "completed") }
  static get CANCELLED(): any { return R.once(this, 'CANCELLED', () => "cancelled") }
  static get STATUSES(): any { return R.once(this, 'STATUSES', () => R.l(SignupRequests.DRAFT, SignupRequests.AWAITING_APPROVAL, SignupRequests.AWAITING_PAYMENT, SignupRequests.READY, SignupRequests.COMPLETED, SignupRequests.CANCELLED)) }
  static get LOGO(): any { return R.once(this, 'LOGO', () => "signup_logo") }
  static get SOURCE_CRM(): any { return R.once(this, 'SOURCE_CRM', () => "crm") }
  static get SOURCE_PLATFORM(): any { return R.once(this, 'SOURCE_PLATFORM', () => "platform") }
  static get DRAFT(): any { return R.once(this, 'DRAFT', () => "draft") }
  static get AWAITING_APPROVAL(): any { return R.once(this, 'AWAITING_APPROVAL', () => "awaiting_approval") }
  static get AWAITING_PAYMENT(): any { return R.once(this, 'AWAITING_PAYMENT', () => "awaiting_payment") }
  static get READY(): any { return R.once(this, 'READY', () => "ready") }
  static get EDITABLE(): any { return R.once(this, 'EDITABLE', () => R.l(SignupRequests.DRAFT, SignupRequests.AWAITING_APPROVAL, SignupRequests.AWAITING_PAYMENT)) }
  static get SOURCE_CONVERSION(): any { return R.once(this, 'SOURCE_CONVERSION', () => "conversion") }

  /** بيد (2027-01-01): المتجرُ داخلَ حدود ما اتُّفق عليه. يُسأل قبل الاعتماد والسداد، لا بعد أن يُقبض المالُ فتُرفض الترقية */
  static async assertRoom($business: any, $doc: any): Promise<void> {
const $quote: any = R.arr(R.at(R.prop($doc, "snapshot"), "quote")), $terms: any = R.arr(R.at(R.prop($doc, "snapshot"), "terms"));
let $key: any, $limit: any, $used: any;
L2: for (const [k2, v2] of R.each(R.at($terms, "limits"))) {
$key = k2;
$limit = v2;
$used = (await PlanLimits.used(R.int(R.prop($business, "id")), $key));
if ((R.same((R.at($limit, "mode") ?? null), Agreement.CUSTOM) && (R.cmp($used, R.add(R.int(R.at($limit, "value")), (($key === "branches") ? F.array_sum(F.array_map((($l: any): any => (R.same((R.at($l, "capability") ?? null), Catalog.BRANCHES) ? R.int(R.at($l, "quantity")) : 0)), R.at($quote, "lines"))) : 0))) > 0))) {
R.raise(new DomainException(F.__("في المتجر :u من «:l» والحدُّ المتَّفق :c — ارفع الحدّ في الطلب قبل الترقية.", R.m(["u", $used], ["l", F.__((R.at(R.m(["branches", "الفروع"], ["employees", "المستخدمون"], ["products", "المنتجات"]), $key) ?? $key))], ["c", R.at($limit, "value")]))));
}
}
  }
  private static async assertRoomFor($request: any, $doc: any): Promise<void> {
if (!R.t(R.prop($request, "converts_business_id")) || $doc == null) return;
const $business: any = (await R.call(Business.query().whereKey(R.prop($request, "converts_business_id")), "first", []));
if ($business) await SignupRequests.assertRoom($business, $doc);
  }

  static async approve($request: any, $by: any): Promise<any> {

return (await DB.transaction((($request$0: any): any => (async () => { let $doc: any, $needsPayment: any; let $request: any = R.cp($request$0); $request = (await R.call(R.call(SignupRequest.query().whereKey(R.prop($request, "id")), "lockForUpdate", []), "firstOrFail", []));
if ((R.prop($request, "approval_status") === "approved")) {
return $request;
}
$doc = null;
if (R.t(SignupRequests.noPaper($request))) {
if (!F.in_array(R.prop($request, "status"), R.l(SignupRequests.DRAFT, SignupRequests.AWAITING_APPROVAL), true)) {
R.raise(new DomainException(F.__("لا يُعتمد طلبٌ مغلق.")));
}
} else {
if (!R.same(R.prop($request, "status"), SignupRequests.AWAITING_APPROVAL)) {
R.raise(new DomainException(F.__("لا يُعتمد طلبٌ لم تُصدَر وثيقتُه.")));
}
$doc = (await R.call($request, "currentDocument", []));
if (!R.t((await SignupRequests.documentMatches($request, $doc)))) {
R.raise(new DomainException(F.__("تغيّر الاتفاق بعد إصدار الوثيقة — أصدر نسخةً محدَّثةً واعتمدها.")));
}
}
await SignupRequests.assertRoomFor($request, $doc);
$needsPayment = (($doc != null) && (R.num(R.prop($doc, "total")) > 0));
(await R.call($request, "update", [R.m(["approval_status", "approved"], ["approved_at", F.now()], ["approved_by", R.prop($by, "id")], ["approved_document_id", R.prop($doc, "id")], ["status", (R.t($needsPayment) ? SignupRequests.AWAITING_PAYMENT : SignupRequests.READY)], ["payment_status", ((($doc != null) && !R.t($needsPayment)) ? "waived" : R.prop($request, "payment_status"))])]));
(await Activity.log("updated", (("اعتُمد طلب التسجيل: " + R.s(R.prop($request, "company_name"))) + R.s((R.t($doc) ? ((((" — الوثيقة " + R.s(R.prop($doc, "number"))) + " (مراجعة ") + R.s((await R.prop($doc, "revision")))) + ")") : ""))), R.m(["business_id", null], ["subject_id", R.prop($request, "id")], ["subject_type", "signup_request"])));
return (await R.call($request, "fresh", [])); }))(R.cp($request))));
  }

  static async cancel($request: any, $reason: any, $by: any): Promise<any> {
void $by; $reason = R.s($reason); 
return (await DB.transaction((($request$0: any): any => (async () => { let $paid: any; let $request: any = R.cp($request$0); $request = (await R.call(R.call(SignupRequest.query().whereKey(R.prop($request, "id")), "lockForUpdate", []), "firstOrFail", []));
if (R.same(R.prop($request, "status"), SignupRequests.COMPLETED)) {
R.raise(new DomainException(F.__("أُنشئت الشركةُ من هذا الطلب — لا يُلغى.")));
}
if (R.same(R.prop($request, "status"), SignupRequests.CANCELLED)) {
return $request;
}
if ((F.mb_strlen(F.trim($reason)) < 3)) {
R.raise(ValidationException.withMessages(R.m(["reason", F.__("اكتب سبب الإلغاء.")])));
}
$paid = ((R.prop($request, "payment_status") === "paid") ? R.num(R.prop($request, "paid_amount")) : 0);
(await R.call($request, "update", [R.m(["status", SignupRequests.CANCELLED], ["cancelled_at", F.now()], ["cancel_reason", F.mb_substr(F.trim($reason), 0, 255)], ["document_status", ((R.prop($request, "document_status") === "none") ? "none" : "cancelled")], ["settlement_status", ((R.cmp($paid, 0) > 0) ? "refund_due" : R.prop($request, "settlement_status"))], ["settlement_amount", ((R.cmp($paid, 0) > 0) ? F.round($paid, 3) : R.prop($request, "settlement_amount"))])]));
(await R.call(R.call(R.call($request, "documents", []), "where", ["status", "issued"]), "update", [R.m(["token_revoked_at", F.now()])]));
(await UnifiedAgreement.supersede($request));
(await Activity.log("deleted", (((("أُلغي طلب التسجيل: " + R.s(R.prop($request, "company_name"))) + " — ") + R.s($reason)) + R.s(((R.cmp($paid, 0) > 0) ? ((" — المدفوع " + F.number_format($paid, 3)) + " مستحقُّ الردّ") : ""))), R.m(["business_id", null], ["subject_id", R.prop($request, "id")], ["subject_type", "signup_request"])));
return (await R.call($request, "fresh", [])); }))(R.cp($request))));
  }

  static async clean($input: any): Promise<any> {
let $validator: any, $data: any, $payload: any, $strip: any; 
$validator = Validator.make($input, SignupRequests.rules());
$data = (await R.call($validator, "validate", []));
$payload = F.array_intersect_key($data, F.array_flip(R.l("business", "owner", "subscription", "agreement", "pricing", "addons", "document", "interests")));
$strip = (($a: any): any => { let $k: any, $v: any; $a = R.cp($a); L1: for (const [k1, v1] of R.each($a)) {
$k = k1;
$v = v1;
if ((F.is_string($k) && R.t(F.preg_match("/pass|secret|token|pwd/i", $k)))) {
R.unset($a, [$k]);
} else if (F.is_array($v)) {
$a = R.put($a, [$k], R.cp($strip($v)));
}
}
return $a; });
return $strip($payload);
  }

  static async conversionBlocker($business: any): Promise<any> {

return ((R.t(R.prop($business, "is_demo"))) ? F.__("متجرٌ تجريبيٌّ للعرض — لا يُرقّى.") : (F.in_array(R.s(R.prop($business, "status")), R.l("معطل", "معطّل"), true)) ? F.__("الشركةُ معطَّلة — أعد تشغيلها أوّلًا.") : (R.t((await Billing.hasPaidSubscription($business)))) ? F.__("لهذه الشركة اشتراكٌ مدفوع — جدّده أو رقِّ باقته من ملفّها.") : (((await Billing.pendingRenewal($business)) != null)) ? F.__("للشركة فاتورةُ اشتراكٍ بانتظار السداد — سجّل سدادها أو ألغِها أوّلًا.") : null);
  }

  static async convert($request: any, $by: any): Promise<any> {
let $result: any; 
$result = (await Contention.attempt((($request$0: any): any => (async () => { let $business: any, $why: any, $doc: any, $quote: any, $terms: any, $plan: any, $payload: any, $biz: any, _t1c1: any, $sectorIds: any, $bought: any, $invoice: any, $lead: any; let $request: any = R.cp($request$0); $request = (await R.call(R.call(SignupRequest.query().whereKey(R.prop($request, "id")), "lockForUpdate", []), "firstOrFail", []));
if (R.same(R.prop($request, "status"), SignupRequests.COMPLETED)) {
R.raise(new DomainException(F.__("نُفّذ هذا الطلب من قبل.")));
}
if (!R.t(R.prop($request, "converts_business_id"))) {
R.raise(new DomainException(F.__("هذا الطلبُ ينشئ شركةً جديدة ولا يرقّي قائمة.")));
}
if (((!R.same(R.prop($request, "status"), SignupRequests.READY) || (R.prop($request, "approval_status") !== "approved")) || !R.same(R.prop($request, "subscription_mode"), NewMerchantSubscription.PAID))) {
R.raise(new DomainException(F.__("لا تُرقّى الشركةُ قبل اعتماد الطلب واستيفاء سداده.")));
}
$business = (await R.call(R.call(R.call(Business.query().with("plan"), "whereKey", [R.prop($request, "converts_business_id")]), "lockForUpdate", []), "firstOrFail", []));
if (R.t(($why = (await SignupRequests.conversionBlocker($business))))) {
R.raise(new DomainException($why));
}
$doc = (await R.call($request, "currentDocument", []));
if ((!R.t((await SignupRequests.documentMatches($request, $doc))) || !R.same(R.int(R.prop($request, "approved_document_id")), R.int(R.prop($doc, "id"))))) {
R.raise(new DomainException(F.__("تغيّر الاتفاق بعد إصدار الوثيقة — أصدر نسخةً محدَّثةً واعتمدها.")));
}
if (((R.num(R.prop($doc, "total")) > 0) && (R.prop($request, "payment_status") !== "paid"))) {
R.raise(new DomainException(F.__("لم يُسجَّل سدادُ هذا الطلب.")));
}
(await UnifiedAgreement.assertSigned($request, $doc));
$quote = R.arr(R.at(R.prop($doc, "snapshot"), "quote"));
$terms = R.arr(R.at(R.prop($doc, "snapshot"), "terms"));
$plan = (await Plan.query().findOrFail((R.at(R.at($terms, "plan"), "id") ?? 0)));
$payload = R.arr(R.prop($request, "payload"));
$biz = R.arr((R.at($payload, "business") ?? R.l()));
$sectorIds = (R.t(_t1c1 = Sectors.chosen($biz)) ? _t1c1 : (await Sectors.of($business)));
await SignupRequests.assertRoom($business, $doc);
(await R.call(R.call($business, "forceFill", [R.add(F.array_filter(R.m(["name", (R.at($biz, "name") ?? null)], ["name_en", (R.at($biz, "name_en") ?? null)], ["type", (R.at($biz, "type") ?? null)], ["city", (R.at($biz, "city") ?? null)], ["address", (R.at($biz, "address") ?? null)], ["owner_name", (R.at(R.at($payload, "owner"), "name") ?? null)], ["phone", (R.at($biz, "phone") ?? (R.at(R.at($payload, "owner"), "phone") ?? null))], ["email", (R.at(R.at($payload, "owner"), "email") ?? null)]), "filled"), R.m(["plan_id", R.prop($plan, "id")], ["sector_id", ((await Sectors.primary($sectorIds, R.prop($plan, "id"))) ?? R.prop($plan, "sector_id"))], ["pricing_policy", (F.in_array((R.at($terms, "policy") ?? null), PricingPolicy.POLICIES, true) ? R.at($terms, "policy") : R.prop($business, "pricing_policy"))]))]), "save", []));
(await Sectors.sync($business, $sectorIds));
(await SignupRequests.moveLogo($request, $business));
// بيد (2027-01-01): ما فتحته التجربةُ يُغلق قبل أن يُكتب الاتفاقُ المدفوع وتُفعَّل إضافاتُه — settings/open_trial.ts
await closeTrial(ctx().db as any, Number(R.prop($business, "id")));
(await R.call($business, "refresh", []));
Entitlements.flush();
(await SignupRequests.writeAgreement($business, $request, $doc, $quote, $terms, NewMerchantSubscription.PAID, $by));
$bought = F.array_column(F.array_filter(R.at($quote, "lines"), (($l: any): any => (R.at($l, "type") === "addon"))), "addon_id");
(await R.call((await R.call(R.call(R.call(AddonOrder.query().where("business_id", R.prop($business, "id")), "whereIn", ["subscription_addon_id", $bought]), "where", ["status", AddonOrders.REQUESTED]), "get", [])), "each", [(async ($o: any) => (await AddonOrders.cancel($o, F.__("حلّ محلَّه اتفاقُ الاشتراك :n", R.m(["n", R.prop($doc, "number")])))))]));
$invoice = (await SignupRequests.invoiceFor((await R.call($business, "fresh", ["plan"])), $doc, $quote, $by, R.int(R.prop($plan, "id"))));
(await R.call($request, "update", [R.m(["status", SignupRequests.COMPLETED], ["completed_at", F.now()])]));
(await SignupRequests.filePapers($request, $business, $doc, $invoice));
if ((((R.t(R.prop($request, "crm_lead_id")) && R.t(($lead = (await CrmLead.query().find(R.prop($request, "crm_lead_id")))))) && R.same(R.prop($lead, "status"), Crm.ACTIVE)) && !R.t(R.prop($lead, "converted_business_id")))) {
(await CrmLeads.convert($lead, $business, $by));
}
(await Activity.log("updated", (((("رقّى «" + R.s(R.prop($business, "name"))) + "» من التجربة إلى اشتراكٍ مدفوع بالوثيقة ") + R.s(R.prop($doc, "number"))) + " — الحسابُ والبياناتُ كما هي"), R.m(["business_id", null], ["subject_id", R.prop($business, "id")], ["subject_type", "business"])));
return R.m(["business", (await R.call($business, "fresh", []))], ["invoice", (await R.call($invoice, "fresh", []))]); }))(R.cp($request))));
if (($result == null)) {
R.raise(new DomainException(F.__("نُفّذ هذا الطلب من قبل.")));
}
(await SubscriptionFile.archiveInvoice(R.at($result, "invoice")));
return $result;
  }

  static async create($request: any, $username: any, $password: any, $by: any): Promise<any> {
let $validated: any, $result: any; $username = R.s($username); $password = R.s($password); 
$validated = (await R.call(F.validator(R.m(["login_username", $username], ["login_password", $password]), R.m(["login_username", F.array_merge(R.l("required"), MerchantAccount.usernameRules())], ["login_password", R.l("required", "string", "min:8")]), MerchantAccount.messages()), "validate", []));
if (R.t((await MerchantAccount.taken(R.at($validated, "login_username"))))) {
R.raise(ValidationException.withMessages(R.m(["login_username", F.__("اسم المستخدم محجوز — اختر غيره.")])));
}
$result = (await Contention.attempt((($request$0: any): any => (async () => { let $payload: any, $sub: any, $mode: any, $paidMode: any, $doc: any, $quote: any, $terms: any, $biz: any, $owner: any, $data: any, $sectorIds: any, $k: any, $label: any, $shape: any, $business: any, $ownerUser: any, $invoice: any, $follow: any, $e: any, $lead: any; let $request: any = R.cp($request$0); $request = (await R.call(R.call(SignupRequest.query().whereKey(R.prop($request, "id")), "lockForUpdate", []), "firstOrFail", []));
if (R.t(R.prop($request, "converts_business_id"))) {
R.raise(new DomainException(F.__("هذا الطلبُ يرقّي شركةً قائمة — لا يُنشئ شركةً ثانية.")));
}
if ((R.t(R.prop($request, "business_id")) || R.same(R.prop($request, "status"), SignupRequests.COMPLETED))) {
R.raise(new DomainException(F.__("أُنشئت الشركةُ من هذا الطلب من قبل.")));
}
if ((!R.same(R.prop($request, "status"), SignupRequests.READY) || (R.prop($request, "approval_status") !== "approved"))) {
R.raise(new DomainException(F.__("لا تُنشأ الشركةُ قبل اعتماد الطلب واستيفاء سداده.")));
}
$payload = R.arr(R.prop($request, "payload"));
$sub = R.arr((R.at($payload, "subscription") ?? R.l()));
$mode = (R.at($sub, "mode") ?? NewMerchantSubscription.TRIAL);
$paidMode = R.same($mode, NewMerchantSubscription.PAID);
$doc = null;
if (R.t($paidMode)) {
$doc = (await R.call($request, "currentDocument", []));
if ((!R.t((await SignupRequests.documentMatches($request, $doc))) || !R.same(R.int(R.prop($request, "approved_document_id")), R.int(R.prop($doc, "id"))))) {
R.raise(new DomainException(F.__("تغيّر الاتفاق بعد إصدار الوثيقة — أصدر نسخةً محدَّثةً واعتمدها.")));
}
$quote = R.arr(R.at(R.prop($doc, "snapshot"), "quote"));
$terms = R.arr(R.at(R.prop($doc, "snapshot"), "terms"));
if (((R.num(R.prop($doc, "total")) > 0) && (R.prop($request, "payment_status") !== "paid"))) {
R.raise(new DomainException(F.__("لم يُسجَّل سدادُ هذا الطلب.")));
}
(await UnifiedAgreement.assertSigned($request, $doc));
} else {
$quote = (await SignupQuote.build($payload));
$terms = R.add(R.m(["policy", R.at($quote, "policy")], ["plan", R.at($quote, "plan")], ["cycle", (R.at($sub, "cycle") ?? null)], ["custom", R.t((R.at(R.at($payload, "agreement"), "custom") ?? false))]), R.at($quote, "entitlements"));
}
$biz = R.arr((R.at($payload, "business") ?? R.l()));
$owner = R.arr((R.at($payload, "owner") ?? R.l()));
$data = R.m(["name", (R.at($biz, "name") ?? null)], ["type", (R.at($biz, "type") ?? null)], ["owner_name", (R.at($owner, "name") ?? null)], ["phone", (R.at($owner, "phone") ?? null)], ["email", (R.at($owner, "email") ?? null)], ["country", (R.at($biz, "country") ?? "عُمان")], ["city", (R.at($biz, "city") ?? null)], ["address", (R.at($biz, "address") ?? null)], ["sector_id", (R.at($biz, "sector_id") ?? R.prop((await Sectors.only()), "id"))], ["plan_id", (R.t($paidMode) ? (R.at(R.at($terms, "plan"), "id") ?? null) : (R.at($sub, "plan_id") ?? null))]);
$sectorIds = Sectors.chosen($biz);
$data = R.cp(F.array_merge(R.cp($data), F.array_filter(R.m(["name_en", (R.at($biz, "name_en") ?? null)], ["phone", (R.at($biz, "phone") ?? null)]), "filled")));
L3: for (const [k3, v3] of R.each(R.m(["name", "اسم الشركة"], ["type", "نوع النشاط"], ["sector_id", "القطاع"]))) {
$k = k3;
$label = v3;
if (F.blank(R.at($data, $k))) {
R.raise(ValidationException.withMessages(R.m([("" + "business." + R.s($k)), F.__("اكتب :f.", R.m(["f", F.__($label)]))])));
}
}
if ((!R.same($mode, NewMerchantSubscription.TRIAL) && F.blank(R.at($data, "plan_id")))) {
R.raise(ValidationException.withMessages(R.m(["subscription.plan_id", F.__("اختر الباقة.")])));
}
$shape = (await NewMerchantSubscription.shape(R.m(["subscription_mode", $mode], ["grant_until", (R.at($sub, "grant_until") ?? null)], ["grant_reason", (R.at($sub, "grant_reason") ?? null)]), R.at($data, "plan_id"), $sectorIds));
$data = R.cp(F.array_merge(R.cp($data), $shape));
$data = R.put($data, ["sector_id"], R.cp(((await Sectors.primary($sectorIds, (R.at($data, "plan_id") ?? null))) ?? R.at($data, "sector_id"))));
(await Sectors.assertPlanFits(R.at($data, "sector_id"), (R.at($data, "plan_id") ?? null), "subscription.plan_id"));
$data = R.put($data, ["registration_source"], R.cp(Business.SOURCE_PLATFORM_MANUAL));
$data = R.put($data, ["whatsapp_mode"], R.cp(WhatsAppMode.DEFAULT));
$data = R.put($data, ["whatsapp_shared_allowed"], false);
$business = new Business(R.cp($data));
R.setProp($business, "pricing_policy", (F.in_array((R.at($terms, "policy") ?? null), PricingPolicy.POLICIES, true) ? R.at($terms, "policy") : (await PricingPolicy.forNewMerchant())));
(await R.call($business, "save", []));
(await Sectors.sync($business, $sectorIds));
(await SignupRequests.openCurrency($business, (R.at($biz, "currency") ?? null)));
(await SignupRequests.moveLogo($request, $business));
$ownerUser = (await MerchantAccount.create($business, R.at($validated, "login_username"), R.at($validated, "login_password")));
(await BusinessTypes.provision($business));
(await SignupRequests.writeAgreement($business, $request, $doc, $quote, $terms, $mode, $by));
$invoice = null;
if (R.t($paidMode)) {
$invoice = (await SignupRequests.invoiceFor((await R.call($business, "fresh", ["plan"])), $doc, $quote, $by));
} else if (R.same($mode, NewMerchantSubscription.GRANT)) {
$follow = (R.t((R.at($sub, "grant_paid_cycle") ?? false)) && !!R.t(R.at($sub, "cycle")));
try {
(await NewMerchantSubscription.start((await R.call($business, "fresh", ["plan"])), R.m(["subscription_mode", $mode], ["grant_reason", (R.at($sub, "grant_reason") ?? "")], ["cycle", (R.t($follow) ? R.at($sub, "cycle") : null)], ["addons", (R.t($follow) ? R.arr((R.at($payload, "addons") ?? R.l())) : R.l())]), $by));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "DomainException")) {
$e = err;
R.raise(ValidationException.withMessages(R.m(["subscription.cycle", R.call($e, "getMessage", [])])));
} else throw err
}
}
(await R.call($request, "update", [R.m(["business_id", R.prop($business, "id")], ["status", SignupRequests.COMPLETED], ["completed_at", F.now()])]));
(await SignupRequests.filePapers($request, $business, $doc, $invoice));
if ((R.t(R.prop($request, "crm_lead_id")) && R.t(($lead = (await CrmLead.query().find(R.prop($request, "crm_lead_id"))))))) {
if ((R.same(R.prop($lead, "status"), Crm.ACTIVE) && !R.t(R.prop($lead, "converted_business_id")))) {
(await CrmLeads.convert($lead, $business, $by));
} else if (!R.same(R.int(R.prop($lead, "converted_business_id")), R.int(R.prop($business, "id")))) {
(await Activity.log("created", (("شركةٌ ثانيةٌ «" + R.s(R.prop($business, "name"))) + "» لصاحب الرقم نفسِه — لم تُدمج في ملفّ شركته السابقة"), R.m(["business_id", null], ["subject_id", R.prop($business, "id")], ["subject_type", "business"])));
}
}
(await Activity.log("created", ("أضاف شركة من طلب تسجيل: " + R.s(R.prop($business, "name"))), R.m(["business_id", null], ["subject_id", R.prop($business, "id")])));
return R.m(["business", (await R.call($business, "fresh", []))], ["invoice", (await R.call($invoice, "fresh", [], true))], ["owner", $ownerUser]); }))(R.cp($request))));
if (($result == null)) {
R.raise(ValidationException.withMessages(R.m(["login_username", F.__("أُضيفت شركةٌ بهذا الحساب للتوّ — لم يُكرَّر شيء.")])));
}
(await SubscriptionFile.archiveInvoice(R.at($result, "invoice")));
return R.m(["business", R.at($result, "business")], ["invoice", R.at($result, "invoice")]);
  }

  static async documentMatches($request: any, $doc: any = null): Promise<any> {

$doc ??= (await R.call($request, "currentDocument", []));
return (((((($doc != null) && R.t(R.prop($doc, "is_current"))) && (R.prop($doc, "status") === "issued")) && (R.prop($request, "document_status") === "issued")) && (R.prop($doc, "inputs_hash") != null)) && R.t(F.hash_equals(R.prop($doc, "inputs_hash"), SignupRequests.inputsHash(R.arr(R.prop($request, "payload"))))));
  }

  static async filePapers($request: any, $business: any, $doc: any, $invoice: any): Promise<any> {
let $agreement: any; 
if ((R.t($doc) && R.t($invoice))) {
(await R.call($doc, "update", [R.m(["invoice_id", R.prop($invoice, "id")])]));
}
(await R.call(R.call(PlatformAttachment.query().where("signup_request_id", R.prop($request, "id")), "whereNull", ["business_id"]), "update", [R.m(["business_id", R.prop($business, "id")])]));
(await UnifiedAgreement.linkToCompany($request, $business));
if (((R.t($doc) && R.t($invoice)) && R.t(($agreement = (await R.call(R.call(R.call(R.call(PlatformDocument.query().where("signup_document_id", R.prop($doc, "id")), "where", ["kind", PlatformDocument.KIND_AGREEMENT]), "where", ["status", "<>", PlatformDocument.CANCELLED]), "latest", ["id"]), "first", [])))))) {
(await UnifiedAgreement.linkInvoice($invoice, $agreement));
}
  }

  static inputs($payload: any): any {
let $n: any, $fee: any, $t: any, $biz: any, $owner: any, $sub: any, $agreement: any, $pricing: any, $custom: any, $sectorIds: any, $features: any, $limits: any, $k: any, $v: any, $row: any, $mode: any, $addons: any, $customLines: any, $discount: any, $discountOn: any; 
$n = (($v: any): any => ((($v == null) || ($v === "")) ? null : F.number_format(R.num($v), 3, ".", "")));
$fee = (($v: any): any => (((($v == null) || ($v === "")) || R.eq(R.num($v), 0)) ? null : F.number_format(R.num($v), 3, ".", "")));
$t = (($v: any): any => ((($v = F.trim(R.s(($v ?? "")))) === "") ? null : $v));
$biz = R.arr((R.at($payload, "business") ?? R.l()));
$owner = R.arr((R.at($payload, "owner") ?? R.l()));
$sub = R.arr((R.at($payload, "subscription") ?? R.l()));
$agreement = R.arr((R.at($payload, "agreement") ?? R.l()));
$pricing = R.arr((R.at($payload, "pricing") ?? R.l()));
$custom = R.t((R.at($agreement, "custom") ?? false));
$sectorIds = R.cp(Sectors.chosen($biz));
F.sort($sectorIds);
$features = R.l();
$limits = R.l();
if (R.t($custom)) {
L4: for (const [k4, v4] of R.each(R.arr((R.at($agreement, "features") ?? R.l())))) {
$k = k4;
$v = v4;
if (R.t(F.is_bool($v))) {
$features = R.put($features, [R.s($k)], R.cp($v));
}
}
F.ksort($features);
L5: for (const [k5, v5] of R.each(R.arr((R.at($agreement, "limits") ?? R.l())))) {
$k = k5;
$row = v5;
$mode = (F.is_array($row) ? (R.at($row, "mode") ?? Agreement.PLAN) : Agreement.PLAN);
if (!R.same($mode, Agreement.PLAN)) {
$limits = R.put($limits, [R.s($k)], R.m(["mode", $mode], ["value", (R.same($mode, Agreement.CUSTOM) ? R.int((R.at($row, "value") ?? 0)) : null)]));
}
}
F.ksort($limits);
}
$addons = R.l();
L6: for (const [, v6] of R.each(R.arr((R.at($payload, "addons") ?? R.l())))) {
$row = v6;
$addons = R.put($addons, [R.NEXT], R.m(["addon_id", R.int((R.at($row, "addon_id") ?? 0))], ["quantity", F.max(1, R.int((R.at($row, "quantity") ?? 1)))], ["unit_price", $n((R.at($row, "unit_price") ?? null))], ["setup_fee", $fee((R.at($row, "setup_fee") ?? null))], ["usage_fee", $n((R.at($row, "usage_fee") ?? null))], ["usage_unit", $t((R.at($row, "usage_unit") ?? null))]));
}
F.usort($addons, (($a: any, $b: any): any => R.cmp(R.at($a, "addon_id"), R.at($b, "addon_id"))));
$customLines = R.l();
L7: for (const [, v7] of R.each(R.arr((R.at($pricing, "custom_lines") ?? R.l())))) {
$row = v7;
$row = R.arr($row);
$customLines = R.put($customLines, [R.NEXT], R.m(["name", F.trim(R.s((R.at($row, "name") ?? "")))], ["quantity", F.max(1, R.int((R.at($row, "quantity") ?? 1)))], ["unit", $n((R.at($row, "unit") ?? null))], ["recurring", F.filter_var((R.at($row, "recurring") ?? false), 258)]));
}
$discount = R.arr((R.at($pricing, "discount") ?? R.l()));
$discountOn = (!!R.t(R.at($discount, "type")) && (R.num((R.at($discount, "value") ?? 0)) > 0));
return R.m(["business", R.add(R.add(R.m(["name", $t((R.at($biz, "name") ?? null))], ["type", $t((R.at($biz, "type") ?? null))], ["city", $t((R.at($biz, "city") ?? null))], ["address", $t((R.at($biz, "address") ?? null))]), F.array_filter(R.m(["name_en", $t((R.at($biz, "name_en") ?? null))], ["cr", $t((R.at($biz, "cr") ?? null))], ["vat_number", $t((R.at($biz, "vat_number") ?? null))]))), ((F.count(R.cp($sectorIds)) > 1) ? R.m(["sector_ids", R.cp($sectorIds)]) : R.l()))], ["owner", R.m(["name", $t((R.at($owner, "name") ?? null))], ["phone", SignupRequests.phoneOf($payload)], ["email", $t((R.at($owner, "email") ?? null))])], ["subscription", R.m(["mode", (R.at($sub, "mode") ?? null)], ["plan_id", ((R.at($sub, "plan_id") != null) ? R.int(R.at($sub, "plan_id")) : null)], ["cycle", (R.at($sub, "cycle") ?? null)])], ["agreement", R.m(["custom", $custom], ["features", R.cp($features)], ["limits", R.cp($limits)])], ["pricing", R.add(R.m(["plan_price", $n((R.at($pricing, "plan_price") ?? null))], ["final_price", $n((R.at($pricing, "final_price") ?? null))], ["setup_fee", $fee((R.at($pricing, "setup_fee") ?? null))], ["renewal_price", $n((R.at($pricing, "renewal_price") ?? null))], ["discount", (R.t($discountOn) ? R.m(["type", R.at($discount, "type")], ["value", $n(R.at($discount, "value"))]) : null)]), (R.t($customLines) ? R.m(["custom_lines", R.cp($customLines)]) : R.l()))], ["addons", R.cp($addons)], ["document", R.m(["valid_days", ((R.at(R.at($payload, "document"), "valid_days") != null) ? R.int(R.at(R.at($payload, "document"), "valid_days")) : null)], ["public_notes", $t((R.at(R.at($payload, "document"), "public_notes") ?? null))])]);
  }

  static inputsHash($payload: any): any {

return F.hash("sha256", F.json_encode(SignupRequests.inputs($payload), 256));
  }

  static async invoiceFor($business: any, $doc: any, $quote: any, $by: any, $convertsFrom: any = null): Promise<any> {
let $cycle: any, $free: any, $invoice: any, $subscription: any, $line: any, $addon: any; if ($convertsFrom != null) $convertsFrom = R.int($convertsFrom); 
$cycle = R.s(R.at($quote, "cycle"));
$free = (R.num(R.at($quote, "total")) <= 0);
$invoice = (await Invoice.query().create(R.m(["number", (await Billing.nextNumber(R.int(R.prop($business, "id"))))], ["business_id", R.prop($business, "id")], ["plan_id", R.prop($business, "plan_id")], ["signup_document_id", R.prop($doc, "id")], ["amount", R.at($quote, "total")], ["issued_at", F.now()], ["status", Billing.UNPAID], ["kind", Billing.KIND_SUBSCRIPTION], ["note", F.mb_substr((((R.s((R.at(R.at($quote, "plan"), "name") ?? "")) + " — ") + R.s(R.prop($doc, "number"))) + R.s((R.t($free) ? (" — " + R.s(F.__("بلا مقابل"))) : ""))), 0, 160)])));
$subscription = (await Subscription.query().create(R.m(["business_id", R.prop($business, "id")], ["plan_id", R.prop($business, "plan_id")], ["starts_at", null], ["ends_at", null], ["amount", R.at($quote, "total")], ["payment_status", "غير مدفوع"], ["status", Billing.SUB_PENDING], ["invoice_id", R.prop($invoice, "id")], ["cycle", $cycle], ["from_plan_id", $convertsFrom])));
L8: for (const [, v8] of R.each(R.at($quote, "lines"))) {
$line = v8;
if ((R.at($line, "type") !== "addon")) {
continue L8;
}
$addon = (await SubscriptionAddon.query().find(R.at($line, "addon_id")));
if (!R.t($addon)) {
R.raise(new DomainException(F.__("«:n» حُذفت من الكتالوج بعد إصدار الوثيقة — أعدها أو أصدر مراجعةً بدونها.", R.m(["n", R.at($line, "name")]))));
}
(await AddonOrders.onInvoice($business, $addon, $cycle, R.int(R.at($line, "quantity")), R.num(R.at($line, "unit")), $invoice, $by, (R.at($line, "pricing") ?? R.prop($addon, "pricing"))));
}
(await Billing.markPaid($invoice));
if (R.t($free)) {
(await R.call($subscription, "update", [R.m(["payment_status", "بلا مقابل"])]));
}
return $invoice;
  }

  static async linkLead($request: any): Promise<any> {
let $phone: any, $normalized: any, _t1: any, $lead: any; 
$phone = R.s((R.at(R.at(R.prop($request, "payload"), "owner"), "phone") ?? ""));
$normalized = WhatsAppPhone.normalize($phone);
if (($normalized == null)) {
R.raise(ValidationException.withMessages(R.m(["owner.phone", F.__("اكتب رقم هاتفٍ صالحًا للمالك.")])));
}
if ((R.t(R.prop($request, "crm_lead_id")) && R.same((await R.call(CrmLead.query().whereKey(R.prop($request, "crm_lead_id")), "value", ["phone"])), $normalized))) {
return $request;
}
$lead = R.at((await CrmLeads.findOrCreateByPhone($phone, Crm.SOURCE_MANUAL, (R.t(_t1 = R.prop($request, "owner_name")) ? _t1 : R.prop($request, "company_name")))), "lead");
(await R.call($request, "update", [R.m(["crm_lead_id", R.prop($lead, "id")])]));
return (await R.call($request, "fresh", []));
  }

  static async moveLogo($request: any, $business: any): Promise<any> {
let $logo: any, $to: any, $e: any; 
$logo = (await R.call(R.call(R.call(PlatformAttachment.query().where("signup_request_id", R.prop($request, "id")), "where", ["kind", SignupRequests.LOGO]), "latest", ["id"]), "first", []));
if ((!R.t($logo) || F.filled(R.call($business, "getRawOriginal", ["logo"])))) {
return null;
}
try {
$to = ((("logos/" + R.s(Str.random(40))) + ".") + R.s(F.pathinfo(R.prop($logo, "path"), 4)));
R.call(Storage.disk("public"), "put", [$to, (await R.call(Storage.disk("local"), "get", [R.prop($logo, "path")]))]);
(await R.call(R.call($business, "forceFill", [R.m(["logo", $to])]), "save", []));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
}
}
  }

  static noPaper($request: any): any {

return F.in_array(R.prop($request, "subscription_mode"), R.l(NewMerchantSubscription.TRIAL, NewMerchantSubscription.GRANT), true);
  }

  static async openCurrency($business: any, $code: any): Promise<any> {
if ($code != null) $code = R.s($code); 
if (((($code == null) || ($code === "OMR")) || !(R.at(Demo.SYMBOLS, $code) != null))) {
return null;
}
(await Currency.query().firstOrCreate(R.m(["business_id", R.prop($business, "id")], ["code", $code]), R.m(["name", $code], ["symbol", R.at(Demo.SYMBOLS, $code)], ["rate", 1], ["is_base", true], ["active", true])));
  }

  static async phoneMatches($request: any): Promise<any> {
let $phone: any, $lead: any, $business: any; 
$phone = SignupRequests.phoneOf(R.arr(R.prop($request, "payload")));
if (($phone == null)) {
return R.m(["lead_business", null], ["other_requests", R.l()]);
}
$lead = (await R.call(CrmLead.query().where("phone", $phone), "first", []));
$business = (R.t(R.prop($lead, "converted_business_id")) ? (await Business.query().find(R.prop($lead, "converted_business_id"), R.l("id", "name"))) : null);
return R.m(["lead_business", ((R.t($business) && !R.same(R.int(R.prop($business, "id")), R.int(R.prop($request, "business_id")))) ? R.m(["id", R.prop($business, "id")], ["name", R.prop($business, "name")]) : null)], ["other_requests", R.call(R.call((await R.call(R.call(R.call(R.call(R.call(SignupRequest.query().where("phone", $phone), "where", ["id", "!=", R.prop($request, "id")]), "whereNotIn", ["status", R.l(SignupRequests.CANCELLED)]), "orderByDesc", ["id"]), "limit", [5]), "get", [R.l("id", "company_name", "status")])), "map", [(($r: any): any => R.m(["id", R.prop($r, "id")], ["company_name", R.prop($r, "company_name")], ["status", R.prop($r, "status")]))]), "all", [])]);
  }

  static phoneOf($payload: any): any {

return WhatsAppPhone.normalize(R.s((R.at(R.at($payload, "owner"), "phone") ?? "")));
  }

  static async recordPayment($request: any, $amount: any, $method: any, $reference: any, $by: any, $acceptOver: any = false): Promise<any> {
$amount = R.num($amount); $method = R.s($method); if ($reference != null) $reference = R.s($reference); $acceptOver = R.t($acceptOver); 
return (await DB.transaction((($request$0: any): any => (async () => { let $doc: any, $paid: any, $due: any, $over: any; let $request: any = R.cp($request$0); $request = (await R.call(R.call(SignupRequest.query().whereKey(R.prop($request, "id")), "lockForUpdate", []), "firstOrFail", []));
if ((R.prop($request, "payment_status") === "paid")) {
R.raise(new DomainException(F.__("سُجّل سدادُ هذا الطلب من قبل.")));
}
if (!R.same(R.prop($request, "status"), SignupRequests.AWAITING_PAYMENT)) {
R.raise(new DomainException(F.__("الطلبُ ليس بانتظار السداد.")));
}
$doc = (await R.call($request, "currentDocument", []));
if ((!R.t((await SignupRequests.documentMatches($request, $doc))) || !R.same(R.int(R.prop($request, "approved_document_id")), R.int(R.prop($doc, "id"))))) {
R.raise(new DomainException(F.__("أصدر وثيقةً محدَّثةً واعتمدها قبل تسجيل السداد.")));
}
await SignupRequests.assertRoomFor($request, $doc);
$paid = R.int(F.round((R.num($amount) * 1000)));
$due = R.int(F.round((R.num(R.prop($doc, "total")) * 1000)));
if ((R.cmp($paid, $due) < 0)) {
R.raise(new DomainException(F.__("المبلغ أقلُّ من إجمالي الوثيقة :t.", R.m(["t", F.number_format(R.div(R.num($due), 1000), 3)]))));
}
$over = (R.num($paid) - R.num($due));
if (((R.cmp($over, 0) > 0) && !R.t($acceptOver))) {
R.raise(ValidationException.withMessages(R.m(["amount", F.__("المبلغ يزيد عن إجمالي الوثيقة بـ:o. صحّح المبلغ، أو أكّد تسجيلَ الزائد مستحقًّا للردّ.", R.m(["o", F.number_format(R.div(R.num($over), 1000), 3)]))])));
}
(await R.call($request, "update", [R.m(["payment_status", "paid"], ["paid_at", F.now()], ["paid_amount", F.round(R.div(R.num($paid), 1000), 3)], ["paid_by", R.prop($by, "id")], ["payment_method", F.mb_substr($method, 0, 40)], ["payment_reference", (R.t($reference) ? F.mb_substr($reference, 0, 80) : null)], ["overpaid_amount", ((R.cmp($over, 0) > 0) ? F.round(R.div(R.num($over), 1000), 3) : null)], ["settlement_status", ((R.cmp($over, 0) > 0) ? "refund_due" : "none")], ["settlement_amount", ((R.cmp($over, 0) > 0) ? F.round(R.div(R.num($over), 1000), 3) : null)], ["status", SignupRequests.READY])]));
(await Activity.log("created", (((("سجّل سداد طلب التسجيل " + R.s(R.prop($request, "company_name"))) + " بمبلغ ") + F.number_format(R.div(R.num($paid), 1000), 3)) + R.s(((R.cmp($over, 0) > 0) ? ((" — منه " + F.number_format(R.div(R.num($over), 1000), 3)) + " زائدٌ مستحقُّ الردّ") : ""))), R.m(["business_id", null], ["subject_id", R.prop($request, "id")], ["subject_type", "signup_request"])));
return (await R.call($request, "fresh", [])); }))(R.cp($request))));
  }

  static rules(): any {

return R.m(["business", R.l("nullable", "array")], ["business.name", R.l("nullable", "string", "max:150")], ["business.type", R.l("nullable", "string", "max:100")], ["business.sector_id", R.l("nullable", "integer", "exists:sectors,id")], ["business.sector_ids", R.l("nullable", "array", "max:10")], ["business.sector_ids.*", R.l("integer", "distinct", "exists:sectors,id")], ["business.name_en", R.l("nullable", "string", "max:150")], ["business.phone", R.l("nullable", "string", "max:50")], ["business.currency", R.l("nullable", Rule.in(F.array_keys(Demo.SYMBOLS)))], ["business.cr", R.l("nullable", "string", "max:60")], ["business.vat_number", R.l("nullable", "string", "max:60")], ["business.country", R.l("nullable", "string", "max:100")], ["business.city", R.l("nullable", "string", "max:100")], ["business.address", R.l("nullable", "string", "max:255")], ["owner", R.l("nullable", "array")], ["owner.name", R.l("nullable", "string", "max:150")], ["owner.phone", R.l("nullable", "string", "max:50")], ["owner.email", R.l("nullable", "email", "max:150")], ["owner.login_username", R.l("nullable", "string", "max:60")], ["subscription", R.l("nullable", "array")], ["subscription.mode", R.l("nullable", Rule.in(NewMerchantSubscription.MODES))], ["subscription.plan_id", R.l("nullable", "integer", "exists:plans,id")], ["subscription.cycle", R.l("nullable", Rule.in(Billing.CYCLES))], ["subscription.grant_until", R.l("nullable", "date", "after_or_equal:today")], ["subscription.grant_reason", R.l("nullable", "string", "max:255")], ["subscription.grant_paid_cycle", R.l("nullable", "boolean")], ["agreement", R.l("nullable", "array")], ["agreement.custom", R.l("nullable", "boolean")], ["agreement.reason", R.l("nullable", "string", "max:255")], ["agreement.internal_notes", R.l("nullable", "string", "max:2000")], ["agreement.features", R.l("nullable", "array")], ["agreement.limits", R.l("nullable", "array")], ["pricing", R.l("nullable", "array")], ["pricing.plan_price", R.l("nullable", "numeric", "min:0", "max:1000000")], ["pricing.final_price", R.l("nullable", "numeric", "min:0", "max:1000000")], ["pricing.setup_fee", R.l("nullable", "numeric", "min:0", "max:1000000")], ["pricing.renewal_price", R.l("nullable", "numeric", "min:0", "max:1000000")], ["pricing.custom_lines", R.l("nullable", "array", ("max:" + R.s(SignupQuote.MAX_CUSTOM_LINES)))], ["pricing.custom_lines.*", R.l("array")], ["pricing.custom_lines.*.name", R.l("required", "string", "min:2", "max:120")], ["pricing.custom_lines.*.quantity", R.l("required", "integer", "min:1", "max:999")], ["pricing.custom_lines.*.unit", R.l("required", "numeric", "min:0", "max:1000000", "decimal:0,3")], ["pricing.custom_lines.*.recurring", R.l("nullable", "boolean")], ["pricing.discount", R.l("nullable", "array")], ["pricing.discount.type", R.l("nullable", Rule.in(R.l(SignupQuote.FIXED, SignupQuote.PERCENT)))], ["pricing.discount.value", R.l("nullable", "numeric", "min:0", "max:1000000")], ["addons", R.l("nullable", "array", "max:20")], ["addons.*.addon_id", R.l("required", "integer", "exists:subscription_addons,id")], ["addons.*.quantity", R.l("nullable", "integer", "min:1", "max:50")], ["addons.*.unit_price", R.l("nullable", "numeric", "min:0", "max:1000000")], ["addons.*.setup_fee", R.l("nullable", "numeric", "min:0", "max:1000000")], ["addons.*.usage_fee", R.l("nullable", "numeric", "min:0", "max:1000000")], ["addons.*.usage_unit", R.l("nullable", "string", "max:60")], ["document", R.l("nullable", "array")], ["document.valid_days", R.l("nullable", "integer", "min:1", "max:90")], ["document.public_notes", R.l("nullable", "string", "max:2000")], ["document.payment_method", R.l("nullable", "string", "max:40")], ["interests", R.l("nullable", "array")], ["interests.addons", R.l("nullable", "array", "max:40")], ["interests.addons.*", R.l("integer", "distinct", "exists:subscription_addons,id")], ["interests.features", R.l("nullable", "array", "max:40")], ["interests.features.*", R.l("string", Rule.in(Agreement.writable()))], ["interests.note", R.l("nullable", "string", "max:500")]);
  }

  static async save($input: any, $by: any, $existing: any = null, $clientKey: any = null, $source: any = SignupRequests.SOURCE_PLATFORM): Promise<any> {
let $payload: any, $business: any, $owner: any, $quote: any, $phone: any, $list: any, $dup: any, $created: any; if ($clientKey != null) $clientKey = R.s($clientKey); $source = R.s($source); 
$payload = (await SignupRequests.clean($input));
$business = R.arr((R.at($payload, "business") ?? R.l()));
$owner = R.arr((R.at($payload, "owner") ?? R.l()));
if (((F.trim(R.s((R.at($business, "name") ?? ""))) === "") && (F.trim(R.s((R.at($owner, "phone") ?? ""))) === ""))) {
R.raise(ValidationException.withMessages(R.m(["business.name", F.__("اكتب اسم الشركة أو رقم هاتف المالك لحفظ المسوّدة.")])));
}
if (R.t((R.at(R.at($payload, "agreement"), "custom") ?? false))) {
Agreement.validate(R.arr((R.at(R.at($payload, "agreement"), "features") ?? R.l())), R.arr((R.at(R.at($payload, "agreement"), "limits") ?? R.l())), "agreement");
}
try {
$quote = (await SignupQuote.build($payload));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "DomainException")) {
$quote = null;
} else throw err
}
$phone = SignupRequests.phoneOf($payload);
$list = R.m(["company_name", (R.at($business, "name") ?? null)], ["owner_name", (R.at($owner, "name") ?? null)], ["phone", $phone], ["email", (R.at($owner, "email") ?? null)], ["plan_id", (R.at(R.at($payload, "subscription"), "plan_id") ?? null)], ["subscription_mode", (R.at(R.at($payload, "subscription"), "mode") ?? null)], ["cycle", (R.at(R.at($payload, "subscription"), "cycle") ?? null)], ["total", (R.at($quote, "total") ?? null)], ["renewal_amount", (R.at($quote, "renewal") ?? null)], ["payload", $payload]);
if (((!R.t($existing) && ($clientKey != null)) && R.t(($dup = (await R.call(SignupRequest.query().where("client_key", $clientKey), "first", [])))))) {
return $dup;
}
if (!R.t($existing)) {
$created = (await Contention.attempt((async () => { let $request: any, _t1c1: any; $request = (await SignupRequest.query().create(R.add($list, R.m(["ref", R.s(Str.ulid())], ["client_key", $clientKey], ["created_by", R.prop($by, "id")], ["assigned_to", R.prop($by, "id")], ["status", SignupRequests.DRAFT], ["source", $source]))));
(await Activity.log("created", ("بدأ طلب تسجيل: " + R.s((R.t(_t1c1 = R.at($list, "company_name")) ? _t1c1 : R.at($list, "phone")))), R.m(["business_id", null], ["subject_id", R.prop($request, "id")], ["subject_type", "signup_request"])));
return $request; })));
return ($created ?? (await R.call(SignupRequest.query().where("client_key", $clientKey), "firstOrFail", [])));
}
return (await DB.transaction((($list$0: any): any => (async () => { let $request: any, $doc: any, $wasApproved: any; let $list: any = R.cp($list$0); $request = (await R.call(R.call(SignupRequest.query().whereKey(R.prop($existing, "id")), "lockForUpdate", []), "firstOrFail", []));
if ((R.prop($request, "payment_status") !== "unpaid")) {
R.raise(new DomainException(F.__("سُجّل سدادُ هذا الطلب — لا يُعدَّل اتفاقٌ دُفع. ألغِ الطلب وسوِّ المبلغ ثمّ افتح طلبًا جديدًا.")));
}
if (!F.in_array(R.prop($request, "status"), SignupRequests.EDITABLE, true)) {
R.raise(new DomainException(F.__("هذا الطلب مغلقٌ للتعديل.")));
}
$doc = (await R.call($request, "currentDocument", []));
if (R.t($doc)) {
R.unset($list, ["total"]); R.unset($list, ["renewal_amount"]);
}
(await R.call($request, "fill", [R.cp($list)]));
if ((R.t($doc) && F.in_array(R.prop($request, "document_status"), R.l("issued", "outdated"), true))) {
if (!R.same(R.prop($doc, "inputs_hash"), SignupRequests.inputsHash($payload))) {
$wasApproved = (R.prop($request, "approval_status") === "approved");
R.call($request, "forceFill", [R.m(["document_status", "outdated"], ["approval_status", "pending"], ["approved_at", null], ["approved_document_id", null], ["approved_by", null], ["status", SignupRequests.DRAFT])]);
if (R.t($wasApproved)) {
(await Activity.log("updated", ((("عُدِّل اتفاق طلب التسجيل " + R.s(R.prop($request, "company_name"))) + " بعد اعتماده — سقط الاعتماد وتلزم مراجعةٌ جديدة للوثيقة ") + R.s(R.prop($doc, "number"))), R.m(["business_id", null], ["subject_id", R.prop($request, "id")], ["subject_type", "signup_request"])));
}
} else if ((R.prop($request, "document_status") === "outdated")) {
R.call($request, "forceFill", [R.m(["document_status", "issued"], ["status", SignupRequests.AWAITING_APPROVAL])]);
}
}
(await R.call($request, "save", []));
(await UnifiedAgreement.supersede($request));
return (await R.call($request, "fresh", [])); }))(R.cp($list))));
  }

  static async settle($request: any, $method: any, $reference: any, $note: any, $by: any): Promise<any> {
$method = R.s($method); if ($reference != null) $reference = R.s($reference); if ($note != null) $note = R.s($note); 
return (await DB.transaction((($request$0: any): any => (async () => { let $request: any = R.cp($request$0); $request = (await R.call(R.call(SignupRequest.query().whereKey(R.prop($request, "id")), "lockForUpdate", []), "firstOrFail", []));
if ((R.prop($request, "settlement_status") !== "refund_due")) {
R.raise(new DomainException(F.__("لا مبلغَ مستحقَّ الردّ على هذا الطلب.")));
}
if ((F.trim($method) === "")) {
R.raise(ValidationException.withMessages(R.m(["method", F.__("اكتب طريقة الردّ.")])));
}
(await R.call($request, "update", [R.m(["settlement_status", "refunded"], ["settled_at", F.now()], ["settled_by", R.prop($by, "id")], ["settlement_method", F.mb_substr(F.trim($method), 0, 40)], ["settlement_reference", (R.t($reference) ? F.mb_substr(F.trim($reference), 0, 80) : null)], ["settlement_note", (R.t($note) ? F.mb_substr(F.trim($note), 0, 255) : null)])]));
(await Activity.log("updated", ((((("سُجّل ردُّ " + F.number_format(R.num(R.prop($request, "settlement_amount")), 3)) + " لطلب التسجيل ") + R.s(R.prop($request, "company_name"))) + " — ") + R.s($method)), R.m(["business_id", null], ["subject_id", R.prop($request, "id")], ["subject_type", "signup_request"])));
return (await R.call($request, "fresh", [])); }))(R.cp($request))));
  }

  static async startConversion($business: any, $by: any): Promise<any> {

return (await DB.transaction((($business$0: any): any => (async () => { let $open: any, $why: any, $origin: any, $request: any; let $business: any = R.cp($business$0); $business = (await R.call(R.call(Business.query().whereKey(R.prop($business, "id")), "lockForUpdate", []), "firstOrFail", []));
$open = (await R.call(R.call(R.call(SignupRequest.query().where("converts_business_id", R.prop($business, "id")), "whereNotIn", ["status", R.l(SignupRequests.COMPLETED, SignupRequests.CANCELLED)]), "latest", ["id"]), "first", []));
if (R.t($open)) {
return $open;
}
if (R.t(($why = (await SignupRequests.conversionBlocker($business))))) {
R.raise(new DomainException($why));
}
$origin = R.arr((R.prop((await R.call(SignupRequest.query().where("business_id", R.prop($business, "id")), "first", [])), "payload") ?? R.l()));
$request = (await SignupRequests.save(F.array_filter(R.m(["business", F.array_filter(R.m(["name", R.prop($business, "name")], ["name_en", R.prop($business, "name_en")], ["type", R.prop($business, "type")], ["sector_id", R.prop($business, "sector_id")], ["sector_ids", (await Sectors.of($business))], ["country", R.prop($business, "country")], ["city", R.prop($business, "city")], ["address", R.prop($business, "address")]), "filled")], ["owner", F.array_filter(R.m(["name", R.prop($business, "owner_name")], ["phone", R.prop($business, "phone")], ["email", R.prop($business, "email")], ["login_username", R.prop((await MerchantAccount.owner($business)), "email")]), "filled")], ["subscription", R.m(["mode", NewMerchantSubscription.PAID], ["plan_id", (R.t(R.prop((await R.prop($business, "plan")), "for_new_subscriptions")) ? R.prop($business, "plan_id") : null)], ["cycle", "monthly"])], ["interests", (R.at($origin, "interests") ?? null)])), $by, null, null, SignupRequests.SOURCE_CONVERSION));
(await R.call($request, "update", [R.m(["converts_business_id", R.prop($business, "id")])]));
return (await R.call($request, "fresh", [])); }))(R.cp($business))));
  }

  static async writeAgreement($business: any, $request: any, $doc: any, $quote: any, $terms: any, $mode: any, $by: any): Promise<any> {
let $payload: any, $sub: any, $agreement: any, $pricing: any, $paidMode: any, $existing: any, $row: any; $mode = R.s($mode); 
$payload = R.arr(R.prop($request, "payload"));
$sub = R.arr((R.at($payload, "subscription") ?? R.l()));
$agreement = R.arr((R.at($payload, "agreement") ?? R.l()));
$pricing = R.arr((R.at($payload, "pricing") ?? R.l()));
$paidMode = R.same($mode, NewMerchantSubscription.PAID);
$existing = (await R.call(R.call(SubscriptionAgreement.query().where("business_id", R.prop($business, "id")), "lockForUpdate", []), "first", []));
$row = (await SubscriptionAgreement.query().updateOrCreate(R.m(["business_id", R.prop($business, "id")]), R.m(["reference_plan_id", R.prop($business, "plan_id")], ["features", R.arr(R.at($terms, "features"))], ["limits", R.arr(R.at($terms, "limits"))], ["strict_integrations", true], ["cycle", (R.t($paidMode) ? R.at($quote, "cycle") : (R.at($sub, "cycle") ?? null))], ["plan_price", (R.t($paidMode) ? (R.at(R.at(R.at($quote, "lines"), 0), "unit") ?? null) : null)], ["discount_type", (R.at(R.at($quote, "discount"), "type") ?? null)], ["discount_value", (R.at(R.at($quote, "discount"), "value") ?? null)], ["setup_fee", (R.t($paidMode) ? (R.at(R.at($quote, "renewal_breakdown"), "one_time") ?? null) : null)], ["agreed_total", (R.t($paidMode) ? R.at($quote, "total") : null)], ["renewal_price", (R.t($paidMode) ? R.at($quote, "plan_renewal") : (((R.at($pricing, "renewal_price") != null) && (R.at($pricing, "renewal_price") !== "")) ? F.round(R.num(R.at($pricing, "renewal_price")), 3) : null))], ["reason", (R.at($agreement, "reason") ?? null)], ["internal_notes", (R.at($agreement, "internal_notes") ?? null)], ["signup_request_id", R.prop($request, "id")], ["created_by", (R.prop($existing, "created_by") ?? R.prop($by, "id"))], ["updated_by", (R.t($existing) ? R.prop($by, "id") : null)], ["version", (R.t($existing) ? (R.int(R.prop($existing, "version")) + 1) : 1)], ["terms", R.m(["sources", R.at($terms, "sources")], ["limit_sources", R.at($terms, "limit_sources")], ["policy", R.prop($business, "pricing_policy")], ["custom", R.t((R.at($terms, "custom") ?? false))], ["mode", $mode], ["document", (R.t($doc) ? R.m(["id", R.prop($doc, "id")], ["number", R.prop($doc, "number")], ["revision", (await R.prop($doc, "revision"))]) : null)], ["quote", (R.t($paidMode) ? $quote : null)])])));
(await AgreementEditor.record($row, (R.t($existing) ? "conversion" : "signup"), null, R.l(), $by));
Agreement.flush();
return $row;
  }
}
R.register(SignupRequests)

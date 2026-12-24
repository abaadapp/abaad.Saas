// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { WhatsAppMessagePack } from './WhatsAppMessagePack.js'
import { WhatsAppPacks } from './WhatsAppPacks.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppQuota } from './WhatsAppQuota.js'
import { WhatsAppLinkHealth } from './WhatsAppLinkHealth.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppInbox } from './WhatsAppInbox.js'
import { WhatsAppClientLinks } from './WhatsAppClientLinks.js'
import { WhatsAppSender } from './WhatsAppSender.js'
import { WhatsAppLinkCheck } from './WhatsAppLinkCheck.js'
import { WhatsAppMerchantLink } from './WhatsAppMerchantLink.js'
import { WhatsAppCoexistence } from './WhatsAppCoexistence.js'
import { Activity } from './Activity.js'
import { Business } from './Business.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { R, F, Rule } from '../../runtime/index.js'

export class SuperAdmin_WhatsAppController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\WhatsAppController"
  static sig: Record<string, string[]> = {"connectShared":["*request"],"disconnectShared":[],"connectSales":["*request"],"disconnectSales":[],"supportInbox":["*request"],"updateBusiness":["*request","#id"],"approvePack":["#id"],"cancelPack":["#id"],"checkBusinessLink":["*request","#id"],"confirmBilling":["*request","#id"],"checkAppWebhook":[]}

  async approvePack($id: any): Promise<any> {
let $pack: any; $id = R.int($id); 
$pack = (await WhatsAppMessagePack.query().findOrFail($id));
if (!R.same(R.prop($pack, "status"), WhatsAppPacks.REQUESTED)) {
return R.call(F.back(), "withErrors", [R.m(["pack", F.__("هذا الطلب حُسم من قبل.")])]);
}
$pack = (await WhatsAppPacks.approve($pack));
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("أُصدرت فاتورة :inv — ويُضاف الرصيد فور تسجيل سدادها.", R.m(["inv", (R.prop((await R.prop($pack, "invoice")), "number") ?? "—")]))], ["type", "success"])]);
  }

  static async businessView($business: any): Promise<any> {
let $own: any; 
$own = (await WhatsAppConnections.forBusiness(R.prop($business, "id")));
return R.m(["enabled", R.t(R.prop($business, "whatsapp_enabled"))], ["mode", R.prop($business, "whatsapp_mode")], ["effective_mode", (await WhatsAppFeature.effectiveMode($business))], ["own_allowed", R.t(R.prop($business, "whatsapp_own_allowed"))], ["shared_allowed", WhatsAppFeature.canUseShared($business)], ["limit_override", R.prop($business, "whatsapp_monthly_limit")], ["platform_default", (await WhatsAppQuota.platformDefault())], ["usage", (await WhatsAppQuota.snapshot($business))], ["packs", (await WhatsAppPacks.forPlatform($business))], ["pack_offer", R.m(["size", (await WhatsAppPacks.size())], ["price", (await WhatsAppPacks.price())])], ["own_connection", (await WhatsAppConnections.publicView($own, true))], ["own_health", (R.t($own) ? R.m(["last_webhook_at", R.call(F.optional(R.prop($own, "last_webhook_at")), "format", ["Y-m-d H:i"])], ["last_error", (F.filled(R.prop($own, "last_error_message")) ? F.mb_strimwidth(R.s(R.prop($own, "last_error_message")), 0, 200, "…") : null)], ["last_error_at", R.call(F.optional(R.prop($own, "last_error_at")), "format", ["Y-m-d H:i"])], ["link", (await WhatsAppLinkHealth.view($own))], ["can_check", (F.filled(R.prop($own, "phone_number_id")) && F.filled(R.prop($own, "access_token")))], ["own_app", ((R.t(WhatsAppOwnApp.is($own)) || (!R.t((await WhatsAppBillingLock.applies($own))) && R.t(WhatsAppOwnApp.mayConfirm($own)))) ? (await WhatsAppOwnApp.reviewView($own)) : null)]) : null)], ["billing", (await WhatsAppBillingLock.brief($own))], ["billing_review", (await WhatsAppBillingLock.platformView($own))], ["billing_reviews", ((R.cmp((await R.call((await WhatsAppConnections.allForBusiness(R.prop($business, "id"))), "count", [])), 1) > 0) ? R.call(R.call((await R.call((await WhatsAppConnections.allForBusiness(R.prop($business, "id"))), "map", [(async ($c: any) => R.m(["kind", R.call($c, "kind", [])], ["review", (await WhatsAppBillingLock.platformView($c))]))])), "values", []), "all", []) : R.l())], ["own_eligible", (await WhatsAppFeature.canUseOwnNumber($business))], ["own_needs_addon", (await WhatsAppFeature.needsOwnNumberAddon($business))], ["inbox_available", (await WhatsAppInbox.available($business))], ["client_link", (await WhatsAppClientLinks.view($business))], ["sender", (await WhatsAppSender.view($business))]);
  }

  async cancelPack($id: any): Promise<any> {
let $pack: any; $id = R.int($id); 
$pack = (await WhatsAppMessagePack.query().findOrFail($id));
if (!F.in_array(R.prop($pack, "status"), WhatsAppPacks.OPEN, true)) {
return R.call(F.back(), "withErrors", [R.m(["pack", F.__("هذا الطلب حُسم من قبل.")])]);
}
(await WhatsAppPacks.cancel($pack));
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("أُلغي الطلب")], ["type", "success"])]);
  }

  async checkAppWebhook(): Promise<any> {
let $app: any, $needed: any, $missing: any, _t1: any; 
$app = (await WhatsAppLinkCheck.appWebhook());
$needed = F.array_unique(R.m(R.spread(WhatsAppLinkCheck.APP_FIELDS), R.spread((R.t((await WhatsAppMerchantLink.coexistence())) ? WhatsAppCoexistence.FIELDS : R.l()))));
$missing = (R.same(R.at($app, "state"), WhatsAppLinkCheck.APP_LISTENING) ? F.array_values(F.array_diff($needed, R.at($app, "fields"))) : R.l());
(await Activity.log("settings", (("واتساب — فحص إعداد إشعارات تطبيق أبعاد: " + R.s(R.at($app, "state"))) + R.s((!R.same($missing, R.l()) ? (" · ينقصه " + F.implode("، ", $missing)) : "")))));
return R.call(F.back(), "with", ["toast", R.m(["msg", (_t1 = R.at($app, "state"), (R.same(_t1, WhatsAppLinkCheck.APP_LISTENING)) ? (R.same($missing, R.l()) ? F.__("تطبيق أبعاد يستقبل: عنوان الإشعارات عنوان أبعاد، وحقل messages مُفعّل.") : F.__("تطبيق أبعاد يستقبل الرسائل، وتنقصه حقول إشعارات فعّلها في لوحة Meta: :fields", R.m(["fields", F.implode(" · ", $missing)]))) : (R.same(_t1, WhatsAppLinkCheck.APP_CALLBACK_ELSEWHERE)) ? F.__("عنوان الإشعارات في تطبيق أبعاد ليس عنوان أبعاد — لا يصل من أيّ متجر شيء.") : (R.same(_t1, WhatsAppLinkCheck.APP_MESSAGES_OFF)) ? F.__("حقل messages غير مُفعّل في تطبيق أبعاد — رسائل الزبائن لا تصل من أيّ متجر.") : F.__("تعذّرت قراءة إعداد الإشعارات في تطبيق أبعاد من ميتا — أعد المحاولة."))], ["type", (R.same(R.at($app, "state"), WhatsAppLinkCheck.APP_LISTENING) ? "success" : "warning")])]);
  }

  async checkBusinessLink($request: any, $id: any): Promise<any> {
let $business: any, $own: any, $health: any; $id = R.int($id); 
$business = (await Business.query().findOrFail($id));
$own = (await WhatsAppConnections.forKindOrDefault(R.prop($business, "id"), (F.is_string(R.call($request, "input", ["kind"])) ? R.call($request, "input", ["kind"]) : null)));
if (((!R.t($own) || F.blank(R.prop($own, "phone_number_id"))) || F.blank(R.prop($own, "access_token")))) {
return R.call(F.back(), "withErrors", [R.m(["whatsapp", F.__("لا وصلة مكتملة لهذا المتجر بعد.")])]);
}
(await WhatsAppLinkCheck.recheck($own));
(await WhatsAppSender.soon(R.int(R.prop($business, "id"))));
$health = (await WhatsAppLinkHealth.state((await R.call($own, "refresh", []))));
(await Activity.log("settings", ((("واتساب — فحص ربط «" + R.s(R.prop($business, "name"))) + "»: ") + R.s(WhatsAppLinkHealth.label($health)))));
return R.call(F.back(), "with", ["toast", R.m(["msg", ((R.s(WhatsAppLinkHealth.label($health)) + " — ") + R.s(WhatsAppLinkHealth.hint($health, $own)))], ["type", (F.in_array($health, WhatsAppLinkHealth.HEALTHY, true) ? "success" : "warning")])]);
  }

  async confirmBilling($request: any, $id: any): Promise<any> {
let $business: any, $own: any, $locked: any, $data: any, $r: any, $result: any; $id = R.int($id); 
$business = (await Business.query().findOrFail($id));
$own = (await WhatsAppConnections.forKindOrDefault(R.prop($business, "id"), (F.is_string(R.call($request, "input", ["kind"])) ? R.call($request, "input", ["kind"]) : null)));
$locked = (await WhatsAppBillingLock.applies($own));
if (R.t((R.t($locked) ? !R.t(WhatsAppBillingLock.reviewable($own)) : !R.t(WhatsAppOwnApp.mayConfirm($own))))) {
return R.call(F.back(), "withErrors", [R.m(["whatsapp", F.__("لا ربطَ لهذا المتجر ينتظر إثبات الفوترة.")])]);
}
if (R.t($locked)) {
$data = (await R.call($request, "validate", [R.m(["evidence_kind", R.l("required", Rule.in(F.array_keys(WhatsAppBillingLock.EVIDENCE)))], ["evidence_reference", R.l("required", "string", "min:3", "max:120")], ["evidence_waba_id", R.l("required", "string", "max:40")], ["evidence_checked", R.l("accepted")], ["evidence_owner", R.l("accepted")], ["evidence_card", R.l("accepted")]), R.m(["evidence_checked.accepted", F.__("أقرّ أنك رأيت معرّف هذا الحساب في الدليل.")], ["evidence_owner.accepted", F.__("أقرّ أن مالك الحساب نشاط التاجر.")], ["evidence_card.accepted", F.__("أقرّ أن وسيلة الدفع للتاجر لا لأبعاد ولا لشريك.")]), R.m(["evidence_kind", F.__("نوع الدليل")], ["evidence_reference", F.__("مرجع الدليل")], ["evidence_waba_id", F.__("معرّف الحساب")])]));
$r = (await WhatsAppBillingLock.confirm($own, R.call($request, "user", []), R.m(["kind", R.at($data, "evidence_kind")], ["reference", R.at($data, "evidence_reference")], ["waba_id", R.at($data, "evidence_waba_id")])));
return (R.t(R.at($r, "ok")) ? R.call(F.back(), "with", ["toast", R.m(["msg", R.at($r, "message")], ["type", "success"])]) : R.call(F.back(), "withErrors", [R.m([R.at($r, "field"), R.at($r, "message")])]));
}
$data = (await R.call($request, "validate", [R.m(["evidence_kind", R.l("required", Rule.in(F.array_keys(WhatsAppOwnApp.EVIDENCE)))], ["evidence_reference", R.l("required", "string", "min:3", "max:120")], ["evidence_checked", R.l("accepted")], ["evidence_waba_id", R.l("required", "string", "max:40")])]));
$result = (await WhatsAppOwnApp.confirmBilling($own, R.call($request, "user", []), R.m(["kind", R.at($data, "evidence_kind")], ["reference", R.at($data, "evidence_reference")], ["waba_id", R.at($data, "evidence_waba_id")])));
if (!R.t(R.at($result, "ok"))) {
return R.call(F.back(), "withErrors", [R.m(["whatsapp", R.at($result, "message")])]);
}
(await Activity.log("settings", (((("واتساب — مراجعة دليل أنّ فوترة ميتا على «" + R.s(R.prop($business, "name"))) + "» (") + R.s(R.at($data, "evidence_kind"))) + ")"), R.m(["business_id", R.prop($business, "id")])));
return R.call(F.back(), "with", ["toast", R.m(["msg", R.at($result, "message")], ["type", "success"])]);
  }

  async connectSales($request: any): Promise<any> {
let $data: any, $existing: any, $clash: any, $attributes: any, _t1: any, $verified: any, $refused: any; 
$data = (await R.call($request, "validate", [R.m(["phone_number_id", R.l("required", "string", "max:100")], ["waba_id", R.l("nullable", "string", "max:100")], ["display_phone_number", R.l("nullable", "string", "max:32")], ["access_token", R.l("required", "string", "min:20", "max:1000")]), R.m(["access_token.required", F.__("الصق رمز الوصول الدائم من لوحة ميتا.")])]));
$existing = (await R.call(R.call(R.call((await R.call(WhatsAppConnection.query(), "platform", [])), "where", ["purpose", WhatsAppMode.PURPOSE_CRM_SALES]), "orderByDesc", ["id"]), "first", []));
$clash = (await R.call(R.call(WhatsAppConnection.query().where("phone_number_id", R.at($data, "phone_number_id")), "when", [$existing, (($q: any): any => R.call($q, "where", ["id", "!=", R.prop($existing, "id")]))]), "exists", []));
if (R.t($clash)) {
return R.call(F.back(), "withErrors", [R.m(["phone_number_id", F.__("هذا الرقم مربوطٌ بوصلةٍ أخرى — ورقمُ المبيعات لا يكون رقمَ الإشعارات نفسَه.")])]);
}
$attributes = R.m(["owner_type", WhatsAppMode.OWNER_PLATFORM], ["purpose", WhatsAppMode.PURPOSE_CRM_SALES], ["business_id", null], ["provider", "meta_cloud"], ["waba_id", (R.at($data, "waba_id") ?? null)], ["phone_number_id", R.at($data, "phone_number_id")], ["display_phone_number", (R.at($data, "display_phone_number") ?? null)], ["access_token", R.at($data, "access_token")], ["status", WhatsAppConnection.ACTIVE], ["connected_at", F.now()], ["disconnected_at", null]);
(_t1 = (await this.verifiedLine($data, $existing)), $verified = R.at(_t1, 0), $refused = R.at(_t1, 1), _t1);
if (R.t($refused)) {
return $refused;
}
(R.t($existing) ? (await R.call($existing, "update", [R.add($verified, $attributes)])) : (await WhatsAppConnection.query().create(R.add($verified, $attributes))));
(await Activity.log("settings", (("ربط رقم واتساب مبيعات أبعاد (" + R.s((R.at($data, "display_phone_number") ?? R.at($data, "phone_number_id")))) + ")")));
return R.call(F.back(), "with", ["toast", this.linkedToast(F.__("تم ربط رقم المبيعات"), $verified)]);
  }

  async connectShared($request: any): Promise<any> {
let $data: any, $existing: any, $attributes: any, $clash: any, _t1: any, $verified: any, $refused: any, $connection: any; void $connection; 
$data = (await R.call($request, "validate", [R.m(["phone_number_id", R.l("required", "string", "max:100")], ["waba_id", R.l("nullable", "string", "max:100")], ["display_phone_number", R.l("nullable", "string", "max:32")], ["access_token", R.l("required", "string", "min:20", "max:1000")]), R.m(["access_token.required", F.__("الصق رمز الوصول الدائم من لوحة ميتا.")])]));
$existing = (await R.call(R.call(R.call((await R.call(WhatsAppConnection.query(), "platform", [])), "where", ["purpose", WhatsAppMode.PURPOSE_NOTIFICATIONS]), "orderByDesc", ["id"]), "first", []));
$attributes = R.m(["owner_type", WhatsAppMode.OWNER_PLATFORM], ["purpose", WhatsAppMode.PURPOSE_NOTIFICATIONS], ["business_id", null], ["provider", "meta_cloud"], ["waba_id", (R.at($data, "waba_id") ?? null)], ["phone_number_id", R.at($data, "phone_number_id")], ["display_phone_number", (R.at($data, "display_phone_number") ?? null)], ["access_token", R.at($data, "access_token")], ["status", WhatsAppConnection.ACTIVE], ["connected_at", F.now()], ["disconnected_at", null]);
$clash = (await R.call(R.call(WhatsAppConnection.query().where("phone_number_id", R.at($data, "phone_number_id")), "when", [$existing, (($q: any): any => R.call($q, "where", ["id", "!=", R.prop($existing, "id")]))]), "exists", []));
if (R.t($clash)) {
return R.call(F.back(), "withErrors", [R.m(["phone_number_id", F.__("هذا الرقم مربوطٌ بوصلةٍ أخرى في النظام.")])]);
}
(_t1 = (await this.verifiedLine($data, $existing)), $verified = R.at(_t1, 0), $refused = R.at(_t1, 1), _t1);
if (R.t($refused)) {
return $refused;
}
$connection = (R.t($existing) ? (await R.call(F.tap($existing), "update", [R.add($verified, $attributes)])) : (await WhatsAppConnection.query().create(R.add($verified, $attributes))));
(await WhatsAppTemplates.seedPlatformDefaults(R.s(F.config("whatsapp.language", "ar"))));
(await Activity.log("settings", (("ربط رقم واتساب المشترك لأبعاد (" + R.s((R.at($data, "display_phone_number") ?? R.at($data, "phone_number_id")))) + ")")));
return R.call(F.back(), "with", ["toast", this.linkedToast(F.__("تم ربط رقم واتساب المشترك"), $verified)]);
  }

  async disconnectSales(): Promise<any> {
let $connection: any; 
$connection = (await R.call(R.call(R.call((await R.call(WhatsAppConnection.query(), "platform", [])), "where", ["purpose", WhatsAppMode.PURPOSE_CRM_SALES]), "orderByDesc", ["id"]), "first", []));
if (R.t($connection)) {
(await R.call($connection, "update", [R.m(["status", WhatsAppConnection.INACTIVE], ["disconnected_at", F.now()])]));
(await Activity.log("settings", "فصل رقم واتساب مبيعات أبعاد"));
}
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("فُصل رقم المبيعات")], ["type", "success"])]);
  }

  async disconnectShared(): Promise<any> {
let $connection: any; 
$connection = (await R.call(R.call(R.call((await R.call(WhatsAppConnection.query(), "platform", [])), "where", ["purpose", WhatsAppMode.PURPOSE_NOTIFICATIONS]), "orderByDesc", ["id"]), "first", []));
if (R.t($connection)) {
(await R.call($connection, "update", [R.m(["status", WhatsAppConnection.INACTIVE], ["disconnected_at", F.now()])]));
(await Activity.log("settings", "فصل رقم واتساب المشترك لأبعاد"));
}
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("فُصل الرقم المشترك")], ["type", "success"])]);
  }

  linkedToast($done: any, $verified: any): any {
$done = R.s($done); 
return (R.same(R.at($verified, "webhook_state"), WhatsAppLinkCheck.SUBSCRIBED) ? R.m(["msg", $done], ["type", "success"]) : R.m(["msg", ((R.s($done) + " — ") + R.s(F.__("لكنّ اشتراك أبعاد في إشعارات الحساب لم يثبت، فالردود الواردة لن تصل.")))], ["type", "warning"]));
  }

  async logChanges($business: any, $before: any, $after: any): Promise<any> {
let $labels: any, $field: any, $label: any, $show: any; 
$labels = R.m(["whatsapp_enabled", "تفعيل واتساب"], ["whatsapp_own_allowed", "صلاحية الرقم الخاص"], ["whatsapp_shared_allowed", "الإرسال عبر رقم أبعاد"], ["whatsapp_monthly_limit", "حدّ الرسائل الشهري"], ["whatsapp_mode", "وضع الإرسال"]);
L1: for (const [k1, v1] of R.each($labels)) {
$field = k1;
$label = v1;
if (R.eq((R.at($before, $field) ?? null), (R.at($after, $field) ?? null))) {
continue L1;
}
$show = (($v: any): any => (($v == null) ? F.__("افتراضي المنصّة") : (R.t(F.is_bool($v)) ? (R.t($v) ? F.__("مفعّل") : F.__("مطفأ")) : R.s($v))));
(await Activity.log("settings", ((((((("واتساب — " + R.s(F.__($label))) + " للمتجر «") + R.s(R.prop($business, "name"))) + "»: ") + R.s($show((R.at($before, $field) ?? null)))) + " ← ") + R.s($show((R.at($after, $field) ?? null)))), R.m(["subject_id", R.prop($business, "id")], ["subject_type", "business"])));
}
  }

  async supportInbox($request: any): Promise<any> {
let $data: any, $connection: any; 
$data = (await R.call($request, "validate", [R.m(["supports_inbox", R.l("required", "boolean")])]));
$connection = (await R.call(R.call(R.call((await R.call(WhatsAppConnection.query(), "platform", [])), "where", ["purpose", WhatsAppMode.PURPOSE_NOTIFICATIONS]), "orderByDesc", ["id"]), "first", []));
if (!R.t($connection)) {
return R.call(F.back(), "withErrors", [R.m(["supports_inbox", F.__("اربط رقم أبعاد المشترك أوّلًا.")])]);
}
(await R.call($connection, "update", [R.m(["supports_inbox", R.at($data, "supports_inbox")])]));
(await Activity.log("settings", (R.t(R.at($data, "supports_inbox")) ? "فُتح استقبال رسائل الدعم على رقم أبعاد المشترك" : "أُغلق استقبال رسائل الدعم على رقم أبعاد المشترك")));
return R.call(F.back(), "with", ["toast", R.m(["msg", (R.t(R.at($data, "supports_inbox")) ? F.__("يُقرأ الواردُ الآن في مركز المحادثات") : F.__("أُغلق الوارد — لا رسالةَ تُخزَّن"))], ["type", "success"])]);
  }

  async updateBusiness($request: any, $id: any): Promise<any> {
let $business: any, $data: any, $before: any; $id = R.int($id); 
$business = (await Business.query().findOrFail($id));
$data = (await R.call($request, "validate", [R.m(["whatsapp_enabled", R.l("sometimes", "boolean")], ["whatsapp_own_allowed", R.l("sometimes", "boolean")], ["whatsapp_shared_allowed", R.l("sometimes", "boolean")], ["whatsapp_monthly_limit", R.l("sometimes", "nullable", "integer", "min:-1", "max:1000000")], ["whatsapp_mode", R.l("sometimes", Rule.in(WhatsAppMode.ALL))])]));
$before = R.call($business, "only", [R.l("whatsapp_enabled", "whatsapp_own_allowed", "whatsapp_shared_allowed", "whatsapp_monthly_limit", "whatsapp_mode")]);
if ((R.same((R.at($data, "whatsapp_mode") ?? null), WhatsAppMode.BUSINESS_OWN) && !R.t((R.at($data, "whatsapp_own_allowed") ?? R.prop($business, "whatsapp_own_allowed"))))) {
return R.call(F.back(), "withErrors", [R.m(["whatsapp_mode", F.__("لا يمكن اختيار رقم المتجر قبل منحه صلاحية الرقم الخاص.")])]);
}
if (((R.same((R.at($data, "whatsapp_mode") ?? null), WhatsAppMode.BUSINESS_OWN) && !R.same(R.prop($business, "whatsapp_mode"), WhatsAppMode.BUSINESS_OWN)) && R.t((await WhatsAppFeature.needsOwnNumberAddon($business))))) {
return R.call(F.back(), "withErrors", [R.m(["whatsapp_mode", F.__("API المستقلّ إضافةٌ لهذا المتجر — اطلبها له أو امنحها بتاريخ من «خدمات أبعاد» في صفحته.")])]);
}
if (((R.same((R.at($data, "whatsapp_mode") ?? null), WhatsAppMode.BUSINESS_OWN) && !R.same(R.prop($business, "whatsapp_mode"), WhatsAppMode.BUSINESS_OWN)) && !R.t((await WhatsAppSender.mayOwn((await WhatsAppConnections.forBusiness(R.prop($business, "id")))))))) {
return R.call(F.back(), "withErrors", [R.m(["whatsapp_mode", (R.t((await WhatsAppSender.checking(R.int(R.prop($business, "id"))))) ? F.__("رقم المتجر قيد التحقّق — يصير رقم إرساله تلقائيًّا حين تكتمل مراحله، ويبقى إرساله كما هو حتى ذلك.") : F.__("لا يُحوَّل هذا المتجر إلى رقمه قبل أن تكتمل وصلته ويُراجَع دليل فوترتها ويُعرف حساب رسائلها — يبقى إرساله كما هو."))])]);
}
(await R.call($business, "update", [$data]));
if ((R.at($data, "whatsapp_mode") != null)) {
(await WhatsAppSender.chosen(R.int(R.prop($business, "id")), R.at($data, "whatsapp_mode")));
}
(await this.logChanges($business, $before, R.call($business, "only", [F.array_keys($before)])));
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("حُفظت إعدادات واتساب للمتجر")], ["type", "success"])]);
  }

  async verifiedLine($data: any, $existing: any): Promise<any> {
let $token: any, $check: any, $field: any, $number: any, $kind: any, $hook: any, $refusal: any; 
$token = R.s(R.at($data, "access_token"));
$check = (await WhatsAppLinkCheck.token($token, (R.at($data, "waba_id") ?? null)));
if (!R.t(R.at($check, "ok"))) {
WhatsAppLinkCheck.log("platform_link_refused", null, R.add(R.at($check, "meta"), R.m(["code", R.at($check, "problem")])));
$field = (R.same(R.at($check, "problem"), WhatsAppLinkCheck.WABA_NOT_GRANTED) ? "waba_id" : "access_token");
return R.l(null, R.call(F.back(), "withErrors", [R.m([$field, R.s(R.at($check, "message"))])]));
}
$number = (await WhatsAppLinkCheck.number(R.s(R.at($check, "waba")), $token, R.s(R.at($data, "phone_number_id")), R.prop($existing, "id")));
if (!R.t(R.at($number, "ok"))) {
return R.l(null, R.call(F.back(), "withErrors", [R.m(["phone_number_id", R.s(R.at($number, "message"))])]));
}
$kind = (await WhatsAppLinkCheck.numberType(R.arr(R.at($number, "number")), $token, false));
if (R.t(R.at($kind, "problem"))) {
WhatsAppLinkCheck.log("platform_link_refused", null, R.m(["code", R.at($kind, "problem")], ["message", null]));
return R.l(null, R.call(F.back(), "withErrors", [R.m(["phone_number_id", WhatsAppLinkCheck.say(R.at($kind, "problem"))])]));
}
$hook = (await WhatsAppLinkCheck.subscribe(R.s(R.at($check, "waba")), $token));
if (R.t(($refusal = WhatsAppLinkCheck.subscriptionRefusal($hook, $existing)))) {
WhatsAppLinkCheck.log("platform_link_refused", null, R.add(R.at($hook, "meta"), R.m(["code", $refusal])));
return R.l(null, R.call(F.back(), "withErrors", [R.m(["access_token", WhatsAppLinkCheck.say($refusal)])]));
}
return R.l(R.add(R.m(["waba_id", R.at($check, "waba")], ["token_expires_at", R.at($check, "expires_at")]), WhatsAppLinkCheck.stamp(R.at($check, "app_id"), R.at($hook, "state"), R.at((await WhatsAppLinkCheck.routing(R.s(R.at($data, "phone_number_id")), $token)), "state"))), null);
  }
}
R.register(SuperAdmin_WhatsAppController)

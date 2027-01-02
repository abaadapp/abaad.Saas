// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (WhatsAppPhoneLink): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { Controller } from './Controller.js'
import { WhatsAppAutoReply } from './WhatsAppAutoReply.js'
import { Activity } from './Activity.js'
import { Demo } from './Demo.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppBillingSelf } from './WhatsAppBillingSelf.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { Business } from './Business.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppOnboarding } from './WhatsAppOnboarding.js'
import { WhatsAppEmbeddedSignup } from './WhatsAppEmbeddedSignup.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppLinkCheck } from './WhatsAppLinkCheck.js'
import { WhatsAppOrders } from './WhatsAppOrders.js'
import { Permissions } from './Permissions.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppSender } from './WhatsAppSender.js'
import { WhatsAppLinkHealth } from './WhatsAppLinkHealth.js'
import { WhatsAppPhoneLink } from './WhatsAppPhoneLink.js'
import { WhatsAppBusinessApp } from './WhatsAppBusinessApp.js'
import { R, F, Inertia } from '../../runtime/index.js'

export class WhatsAppOnboardingController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Admin\\WhatsAppOnboardingController"
  static sig: Record<string, string[]> = {"callback":["*request"],"phoneStart":["*request"],"phoneReturn":["*request"],"register":["*request"],"test":[],"billingRequest":[],"billingRetry":[],"billingCheck":[],"autoReply":["*request"],"guidedOrders":["*request"]}

  async autoReply($request: any): Promise<any> {
let $business: any, $data: any; 
$business = (await this.business());
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["ar", F.__("هذا الإعداد لصاحب الحساب أو مديره.")])]);
}
$data = (await R.call($request, "validate", [R.m(["enabled", R.l("required", "boolean")], ["ar", R.l("nullable", "string", ("max:" + R.s(WhatsAppAutoReply.MAX_TEXT)))], ["en", R.l("nullable", "string", ("max:" + R.s(WhatsAppAutoReply.MAX_TEXT)))], ["branch_id", R.l("nullable", "integer")], ["cooldown_hours", R.l("required", "integer", "min:1", "max:168")])]));
(await WhatsAppAutoReply.save(R.prop($business, "id"), $data));
(await Activity.log("settings", ("واتساب — الردّ التلقائيّ: " + R.s((R.t(R.at($data, "enabled")) ? "شُغّل" : "أُوقف")))));
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("حُفظ الردّ التلقائي")], ["type", "success"])]);
  }

  async bid(): Promise<any> {

return (R.prop(R.call(F.auth(), "user", []), "business_id") ?? (await Demo.bid()));
  }

  async billing($do: any): Promise<any> {
let $business: any, $c: any, $r: any; 
$business = (await this.business());
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["billing", F.__("هذا الإعداد لصاحب الحساب أو مديره.")])]);
}
$c = (await WhatsAppConnections.forKindOrDefault(R.prop($business, "id"), (F.is_string(F.request("kind")) ? F.request("kind") : null)));
$r = (($c == null) ? R.m(["ok", false], ["message", F.__("اربط رقم متجرك أولًا.")]) : (await R.fn($do)($c)));
return (R.t(R.at($r, "ok")) ? R.call(F.back(), "with", ["toast", R.m(["msg", R.at($r, "message")], ["type", "success"])]) : R.call(F.back(), "withErrors", [R.m(["billing", R.at($r, "message")])]));
  }

  async billingRequest(): Promise<any> {

return (await this.billing((async ($c: any) => (await WhatsAppBillingLock.request($c, R.call(F.auth(), "user", []))))));
  }

  /** عاد من صفحة الدفع، أو صفحتُه مفتوحةٌ ينتظر: يُسأل عن بطاقته بلا زرّ. جوابٌ في الخلفيّة لا يحرّك الصفحة */
  async billingCheck(): Promise<any> {
if (!R.t(this.mayManage())) return R.call(F.response(), "json", [R.m(["state", "none"])]);
const $c = (await WhatsAppConnections.forKindOrDefault(R.prop((await this.business()), "id"), (F.is_string(F.request("kind")) ? F.request("kind") : null)));
if ($c == null) return R.call(F.response(), "json", [R.m(["state", "none"])]);
const $state = (await WhatsAppBillingSelf.check($c, R.call(F.auth(), "user", [])));
if ($state === "waiting") (await WhatsAppBillingSelf.opened($c));
return R.call(F.response(), "json", [R.m(["state", $state])]);
  }

  async billingRetry(): Promise<any> {

return (await this.billing((async ($c: any) => (await WhatsAppBillingLock.retry($c, R.call(F.auth(), "user", []))))));
  }

  async business(): Promise<any> {

return (await Business.query().findOrFail((await this.bid())));
  }

  async callback($request: any): Promise<any> {
let $business: any, $data: any, $type: any, $result: any; 
$business = (await this.business());
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["code", F.__("ربط واتساب لصاحب الحساب أو مديره.")])]);
}
const $why = (await this.linkRefusal($business, (await R.call($request, "input", ["type"]))));
if ($why != null) return R.call(F.back(), "withErrors", [R.m(["code", $why])]);
$data = (await R.call($request, "validate", [R.m(["code", R.l("required", "string", "min:10", "max:2000")], ["waba_id", R.l("nullable", "string", "max:100")], ["phone_number_id", R.l("nullable", "string", "max:100")], ["type", R.l("nullable", "string", ("in:" + F.implode(",", WhatsAppOnboarding.TYPES)))])]));
$type = (R.at($data, "type") ?? WhatsAppOnboarding.CLOUD_API);
if ((R.same($type, WhatsAppOnboarding.COEXISTENCE) && !R.t((await WhatsAppOnboarding.coexistenceOpen())))) {
return R.call(F.back(), "withErrors", [R.m(["code", F.__("ربط رقمٍ على تطبيق واتساب للأعمال (التعايش) غير متاحٍ بعد — اختر «رقم Cloud API مستقل».")])]);
}
$result = (await WhatsAppOnboarding.connect($business, R.call($request, "user", []), R.at($data, "code"), (R.at($data, "waba_id") ?? null), (R.at($data, "phone_number_id") ?? null), $type));
if (!R.t(R.at($result, "ok"))) {
return R.call(F.back(), "withErrors", [R.m([R.s(R.at($result, "field")), R.s(R.at($result, "message"))])]);
}
return R.call(F.back(), "with", ["toast", R.m(["msg", R.s(R.at($result, "message"))], ["type", ((R.t(R.at($result, "pending"))) ? "info" : (!R.same((R.at($result, "webhook") ?? null), WhatsAppLinkCheck.SUBSCRIBED)) ? "warning" : "success")])]);
  }

  /** ما يمنع هذا المتجرَ من ربط هذا النوع عبر تطبيق أبعاد، أو null — تسأله نافذةُ الكمبيوتر وطريقُ الهاتف */
  async linkRefusal($business: any, $type: any): Promise<any> {
if (!R.t((await WhatsAppFeature.canUseOwnNumber($business)))) return F.__("ربط رقم المتجر ميزة غير مفعّلة لحسابك — راجع أبعاد.");
const $entitled = (R.same($type, WhatsAppOnboarding.COEXISTENCE) ? (await WhatsAppFeature.businessAppPurchased($business)) : (await WhatsAppFeature.apiPurchased($business)));
if (!R.t($entitled)) return F.__("هذا النوع من ربط واتساب ليس ضمن اشتراكك — راجع أبعاد.");
if (!R.t((await WhatsAppEmbeddedSignup.configured()))) return F.__("ربط واتساب غير مهيّأ على الخادم — راجع أبعاد.");
if (R.t((await WhatsAppOwnApp.enabledFor(R.int(R.prop($business, "id")))))) return F.__("الربط يتمّ بتطبيقك الخاص على Meta — اتبع خطوات «اربط تطبيقك» في الصفحة.");
return null;
  }

  /** ما يمنع الربطَ من الهاتف — قبل الذهاب إلى Meta وبعد الرجوع منها */
  async phoneRefusal($business: any, $type: any): Promise<any> {
const $why = (await this.linkRefusal($business, $type));
if ($why != null) return $why;
if (!(await WhatsAppPhoneLink.open())) return F.__("الربط من الهاتف غير مفتوح بعد — اربط من الكمبيوتر.");
return (R.same($type, WhatsAppOnboarding.COEXISTENCE) && !R.t((await WhatsAppOnboarding.coexistenceOpen()))) ? F.__("ربط رقمٍ على تطبيق واتساب للأعمال (التعايش) غير متاحٍ بعد — اختر «رقم Cloud API مستقل».") : null;
  }

  /** الربطُ من الهاتف: يُرسَل إلى صفحة Meta في التبويب نفسه (`WhatsAppPhoneLink`) */
  async phoneStart($request: any): Promise<any> {
const $business = (await this.business()), $back = ($why: any) => R.call(F.back(), "withErrors", [R.m(["code", $why])]);
if (!R.t(this.mayManage())) return $back(F.__("ربط واتساب لصاحب الحساب أو مديره."));
const $data = (await R.call($request, "validate", [R.m(["type", R.l("required", "string", ("in:" + F.implode(",", WhatsAppOnboarding.TYPES)))], ["from", R.l("nullable", "string", "in:app,browser")])])), $type = R.at($data, "type");
const $why = (await this.phoneRefusal($business, $type));
if ($why != null) return $back($why);
(await WhatsAppPhoneLink.trace($business, "بدأ الربط من الهاتف — " + WhatsAppPhoneLink.device(R.call($request, "userAgent", []), R.at($data, "from"))));
return Inertia.location((await WhatsAppPhoneLink.begin($business, R.call($request, "user", []), $type)));
  }

  /** الرجوعُ من Meta. ويعود التاجرُ إلى صفحة الرقم الذي أراد ربطه، رُبط أو لم يُربط */
  async phoneReturn($request: any): Promise<any> {
const $business = (await this.business());
if (!R.t(this.mayManage())) return R.call(R.call(F.redirect(), "route", ["admin.integrations.index"]), "withErrors", [R.m(["code", F.__("ربط واتساب لصاحب الحساب أو مديره.")])]);
const $user = R.call($request, "user", []), $type = (await WhatsAppPhoneLink.claim($business, $user, R.call($request, "query", ["state"])));
// والإذنُ يُسأل ثانيةً: قد يُغلق الطريقُ وهو عند Meta. ولا يُبدَّل الرمزُ قبله
const $why = ($type == null ? F.__("انتهت صلاحية طلب الربط — اضغط زر الربط من جديد.") : (await this.phoneRefusal($business, $type)));
const $r = ($why != null ? WhatsAppPhoneLink.no($why) : (await WhatsAppPhoneLink.finish($business, $user, $type!, R.call($request, "query", ["code"]), R.call($request, "query", ["error"]))));
// وعنوانٌ فُتح ثانيةً أو ليس له لا يُكتب: كان يقول «لم يكتمل» بعد ربطٍ اكتمل
if ($type != null) (await WhatsAppPhoneLink.trace($business, !R.t(R.at($r, "ok")) ? "عاد من Meta ولم يكتمل الربط من الهاتف: " + R.s(R.at($r, "message")) : (R.t(R.at($r, "pending")) ? "عاد من Meta وبقيت خطوة في الربط من الهاتف" : "عاد من Meta واكتمل الربط من الهاتف")));
const $app = ($type == null || R.same($type, WhatsAppOnboarding.COEXISTENCE)) && R.t((await WhatsAppBusinessApp.visible($business)));
const $to = R.call(F.redirect(), "route", [($app ? "admin.integrations.whatsapp.business" : "admin.integrations.whatsapp")]);
if (!R.t(R.at($r, "ok"))) return R.call($to, "withErrors", [R.m(["code", R.s(R.at($r, "message"))])]);
return R.call($to, "with", ["toast", R.m(["msg", R.s(R.at($r, "message"))], ["type", ((R.t(R.at($r, "pending"))) ? "info" : (!R.same((R.at($r, "webhook") ?? null), WhatsAppLinkCheck.SUBSCRIBED)) ? "warning" : "success")])]);
  }

  async guidedOrders($request: any): Promise<any> {
let $business: any, $data: any; 
$business = (await this.business());
F.abort_unless(WhatsAppOrders.allowed(R.int(R.prop($business, "id"))), 404);
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["enabled", F.__("هذا الإعداد لصاحب الحساب أو مديره.")])]);
}
$data = (await R.call($request, "validate", [R.m(["enabled", R.l("required", "boolean")])]));
(await WhatsAppOrders.save(R.int(R.prop($business, "id")), R.t(R.at($data, "enabled"))));
(await Activity.log("settings", ("واتساب — الطلبات الآليّة: " + R.s((R.t(R.at($data, "enabled")) ? "شُغّلت" : "أُوقفت")))));
return R.call(F.back(), "with", ["toast", R.m(["msg", ((R.t(R.at($data, "enabled")) && !R.t((await WhatsAppOrders.active($business)))) ? F.__("حُفظ — ولا تعمل الطلبات الآلية حتى تكتمل شروطها") : F.__("حُفظ إعداد الطلبات الآلية"))], ["type", "success"])]);
  }

  mayManage(): any {

return Permissions.isOwner(R.call(F.auth(), "user", []));
  }

  async register($request: any): Promise<any> {
let $business: any, $data: any, $result: any; 
$business = (await this.business());
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["pin", F.__("ربط واتساب لصاحب الحساب أو مديره.")])]);
}
$data = (await R.call($request, "validate", [R.m(["pin", R.l("required", "digits:6")])]));
$result = (await WhatsAppOnboarding.register($business, R.at($data, "pin")));
if (!R.t(R.at($result, "ok"))) {
return R.call(F.back(), "withErrors", [R.m(["pin", R.at($result, "message")])]);
}
return R.call(F.back(), "with", ["toast", R.m(["msg", R.at($result, "message")], ["type", "success"])]);
  }

  async test(): Promise<any> {
let $business: any, $connection: any, $result: any, $waiting: any, $health: any, _t1: any; 
$business = (await this.business());
$connection = (await WhatsAppConnections.forKindOrDefault(R.prop($business, "id"), (F.is_string(F.request("kind")) ? F.request("kind") : null)));
if (((!R.t($connection) || F.blank(R.prop($connection, "phone_number_id"))) || F.blank(R.prop($connection, "access_token")))) {
return R.call(F.back(), "withErrors", [R.m(["code", F.__("لا وصلة مكتملة بعد.")])]);
}
$result = (await WhatsAppEmbeddedSignup.inspectNumber(R.prop($connection, "phone_number_id"), R.prop($connection, "access_token")));
if ((!R.t(R.at($result, "ok")) && (R.at($result, "code") === "network_error"))) {
return R.call(F.back(), "withErrors", [R.m(["code", F.__("تعذّر الوصول إلى Meta — لم يتغيّر شيء. أعد المحاولة بعد قليل.")])]);
}
if (!R.t(R.at($result, "ok"))) {
(await R.call(R.call($connection, "forceFill", [R.m(["status", WhatsAppConnection.ERROR], ["last_error_code", R.s(R.at($result, "code"))], ["last_error_message", F.mb_substr(R.s(R.at($result, "message")), 0, 500)], ["last_error_at", F.now()])]), "save", []));
return R.call(F.back(), "withErrors", [R.m(["code", F.__("لم يردّ رقمك عند ميتا — راجع حسابك ثمّ أعد المحاولة.")])]);
}
$waiting = (R.t(WhatsAppOwnApp.awaitsBilling($connection)) || R.t(WhatsAppOnboarding.awaitsRegistration($connection)));
(await R.call(R.call($connection, "forceFill", [R.add(R.m(["display_phone_number", (R.at($result, "display_phone_number") ?? R.prop($connection, "display_phone_number"))]), (R.t($waiting) ? R.l() : R.m(["status", WhatsAppConnection.ACTIVE], ["last_error_code", null], ["last_error_message", null], ["last_error_at", null])))]), "save", []));
if (R.t(WhatsAppOwnApp.is($connection))) {
(await WhatsAppOwnApp.recheck($connection));
}
(await WhatsAppLinkCheck.recheck((await R.call($connection, "refresh", []))));
(await WhatsAppSender.soon(R.int(R.prop($business, "id"))));
$health = (await WhatsAppLinkHealth.state((await R.call($connection, "refresh", []))));
return R.call(F.back(), "with", ["toast", R.m(["msg", ((R.s(F.__("رقمك يردّ عند ميتا: :name", R.m(["name", (R.t(_t1 = R.at($result, "verified_name")) ? _t1 : R.prop($connection, "display_phone_number"))]))) + " — ") + R.s(WhatsAppLinkHealth.label($health)))], ["type", (F.in_array($health, WhatsAppLinkHealth.HEALTHY, true) ? "success" : "warning")])]);
  }
}
R.register(WhatsAppOnboardingController)

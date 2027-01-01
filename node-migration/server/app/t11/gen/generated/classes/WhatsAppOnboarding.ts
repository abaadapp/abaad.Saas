// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (WhatsAppPhoneLink): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppMerchantLink } from './WhatsAppMerchantLink.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppEmbeddedSignup } from './WhatsAppEmbeddedSignup.js'
import { WhatsAppLinkCheck } from './WhatsAppLinkCheck.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppLinkHealth } from './WhatsAppLinkHealth.js'
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { Activity } from './Activity.js'
import { WhatsAppCoexistence } from './WhatsAppCoexistence.js'
import { WhatsAppSender } from './WhatsAppSender.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { R, F, Log } from '../../runtime/index.js'

export class WhatsAppOnboarding {
  static fqcn = "App\\Support\\WhatsAppOnboarding"
  static get COEXISTENCE(): any { return R.once(this, 'COEXISTENCE', () => "coexistence") }
  static get TYPES(): any { return R.once(this, 'TYPES', () => R.l(WhatsAppOnboarding.CLOUD_API, WhatsAppOnboarding.COEXISTENCE)) }
  static get CLOUD_API(): any { return R.once(this, 'CLOUD_API', () => "cloud_api") }
  static get NEEDS_REGISTRATION(): any { return R.once(this, 'NEEDS_REGISTRATION', () => "needs_registration") }
  static get _linkKind(): any { return R.sget(this, 'linkKind', () => null) }
  static set _linkKind(v: any) { R.sset(this, 'linkKind', v) }

  static awaitsRegistration($connection: any): any {

return ((((($connection != null) && R.same(R.prop($connection, "status"), WhatsAppConnection.PENDING)) && R.same(R.prop($connection, "last_error_code"), WhatsAppOnboarding.NEEDS_REGISTRATION)) && F.filled(R.prop($connection, "phone_number_id"))) && F.filled(R.prop($connection, "access_token")));
  }

  static async coexistenceOpen(): Promise<any> {

return (await WhatsAppMerchantLink.coexistence());
  }

  static async connect($business: any, $actor: any, $code: any, $wabaId: any = null, $phoneNumberId: any = null, $type: any = WhatsAppOnboarding.CLOUD_API, $redirect: any = null): Promise<any> {
let $wantsApp: any, $kindWanted: any, $exchange: any, $token: any, $check: any, $field: any, $message: any, $waba: any, $existing: any, $numbers: any, $chosen: any, $hook: any, $refusal: any, $connection: any, $numberId: any, $kind: any, $unregistered: any, $why: any; $code = R.s($code); if ($wabaId != null) $wabaId = R.s($wabaId); if ($phoneNumberId != null) $phoneNumberId = R.s($phoneNumberId); $type = R.s($type); 
WhatsAppOnboarding._linkKind = null;
$wantsApp = (R.same($type, WhatsAppOnboarding.COEXISTENCE) && R.t((await WhatsAppOnboarding.coexistenceOpen())));
$kindWanted = (R.t($wantsApp) ? WhatsAppConnection.KIND_BUSINESS_APP : WhatsAppConnection.KIND_API);
if (R.t(WhatsAppOwnApp.holds((await WhatsAppConnections.forBusinessKind(R.prop($business, "id"), $kindWanted))))) {
return R.m(["ok", false], ["connection", null], ["field", "code"], ["pending", false], ["webhook", null], ["message", F.__("متجرك مربوط بتطبيقك الخاص على Meta — لا يبدّله الربط عبر تطبيق أبعاد. إن أردت الانتقال فافصل التكامل أوّلًا.")]);
}
$exchange = (await WhatsAppEmbeddedSignup.exchange($code, $redirect));
if (!R.t(R.at($exchange, "ok"))) {
return (await WhatsAppOnboarding.fail($business, "code", F.__("تعذّر إكمال الربط مع ميتا — أعد المحاولة."), $exchange));
}
$token = R.s(R.at($exchange, "token"));
$check = (await WhatsAppLinkCheck.token($token, $wabaId));
if (!R.t(R.at($check, "ok"))) {
$field = (R.same(R.at($check, "problem"), WhatsAppLinkCheck.WABA_NOT_GRANTED) ? "waba_id" : "code");
$message = (R.same(R.at($check, "problem"), WhatsAppLinkCheck.UNVERIFIABLE) ? F.__("تعذّر التحقّق من التفويض — أعد المحاولة.") : R.s(R.at($check, "message")));
return (await WhatsAppOnboarding.fail($business, $field, $message, R.add(R.at($check, "meta"), R.m(["problem", R.at($check, "problem")]))));
}
$waba = R.s(R.at($check, "waba"));
WhatsAppOnboarding._linkKind = $kindWanted;
$existing = (await WhatsAppConnections.forBusinessKind(R.prop($business, "id"), $kindWanted));
$numbers = (await WhatsAppEmbeddedSignup.phoneNumbers($waba, $token));
if (!R.t(R.at($numbers, "ok"))) {
return (await WhatsAppOnboarding.fail($business, "waba_id", F.__("تعذّرت قراءة أرقام حسابك من ميتا — أعد المحاولة."), $numbers));
}
$chosen = WhatsAppOnboarding.pickNumber(R.at($numbers, "numbers"), $phoneNumberId);
if ((($chosen == null) && F.filled($phoneNumberId))) {
return (await WhatsAppOnboarding.fail($business, "phone_number_id", WhatsAppLinkCheck.say(WhatsAppLinkCheck.NUMBER_NOT_IN_WABA), R.m(["code", "number_mismatch"], ["message", ("sent=" + R.s($phoneNumberId))])));
}
if (($chosen == null)) {
if (R.t(R.call($existing, "isConnected", [], true))) {
return (await WhatsAppOnboarding.fail($business, "phone_number_id", F.__("تمّ التفويض، ولم يُظهر حسابك رقمًا بعد — بقي ربطك الحاليّ كما هو. أعد الربط بعد دقائق."), R.m(["code", "no_number_yet"], ["message", "kept existing connection"])));
}
$hook = (await WhatsAppLinkCheck.subscribe($waba, $token));
if (R.t(($refusal = WhatsAppLinkCheck.subscriptionRefusal($hook, $existing)))) {
return (await WhatsAppOnboarding.fail($business, "code", WhatsAppLinkCheck.say($refusal), R.add(R.at($hook, "meta"), R.m(["problem", $refusal]))));
}
$connection = (await WhatsAppOnboarding.save($business, $actor, $existing, R.add(R.m(["coexistence", $wantsApp], ["waba_id", $waba], ["meta_business_id", (await WhatsAppEmbeddedSignup.ownerBusinessId($waba, $token))], ["access_token", $token], ["token_expires_at", (R.at($check, "expires_at") ?? R.at($exchange, "expires_at"))], ["status", WhatsAppConnection.PENDING], ["last_error_code", null], ["last_error_message", null], ["last_error_at", null]), WhatsAppLinkCheck.stamp(R.at($check, "app_id"), R.at($hook, "state")))));
return R.m(["ok", true], ["connection", $connection], ["field", null], ["pending", true], ["webhook", R.at($hook, "state")], ["message", F.__("تمّ التفويض — وحسابك لم يُظهر رقمًا بعد. نتابع، وستكتمل خلال دقائق.")]);
}
$numberId = R.s(R.at($chosen, "id"));
$existing = (await WhatsAppConnections.forLinking(R.prop($business, "id"), $kindWanted, $numberId));
if (R.t((await WhatsAppLinkCheck.taken($numberId, R.prop($existing, "id"))))) {
return (await WhatsAppOnboarding.fail($business, "phone_number_id", WhatsAppLinkCheck.say(WhatsAppLinkCheck.NUMBER_TAKEN), R.m(["code", "number_taken"], ["message", "phone_number_id already bound"])));
}
$kind = (await WhatsAppLinkCheck.numberType($chosen, $token, (R.same($type, WhatsAppOnboarding.COEXISTENCE) && R.t((await WhatsAppOnboarding.coexistenceOpen())))));
if (R.t(R.at($kind, "problem"))) {
return (await WhatsAppOnboarding.fail($business, "code", WhatsAppLinkCheck.say(R.at($kind, "problem")), R.m(["code", R.at($kind, "problem")], ["message", ("type=" + R.s($type))])));
}
if ((R.t($wantsApp) && (R.at($kind, "on_app") === false))) {
return (await WhatsAppOnboarding.fail($business, "code", WhatsAppLinkCheck.say(WhatsAppLinkCheck.NOT_ON_BUSINESS_APP), R.m(["code", WhatsAppLinkCheck.NOT_ON_BUSINESS_APP], ["message", ("type=" + R.s($type))])));
}
$unregistered = ((R.at($kind, "on_app") === false) && R.same((R.at($chosen, "platform_type") ?? null), WhatsAppEmbeddedSignup.PLATFORM_NOT_APPLICABLE));
if (((R.t($unregistered) && R.t(R.call($existing, "isConnected", [], true))) && !R.same(R.prop($existing, "phone_number_id"), $numberId))) {
return (await WhatsAppOnboarding.fail($business, "phone_number_id", F.__("الرقم الجديد لم يُفعَّل في واتساب للأعمال بعد — بقي ربطك الحاليّ كما هو. افصله ثمّ أعد الربط لتفعيل الرقم الجديد."), R.m(["code", WhatsAppOnboarding.NEEDS_REGISTRATION], ["message", "kept existing connection"])));
}
if (R.t(($why = (await WhatsAppOnboarding.wouldSilence($business, $existing, $waba, $numberId))))) {
return (await WhatsAppOnboarding.fail($business, "phone_number_id", $why, R.m(["code", WhatsAppBillingLock.UNPROVEN], ["message", "kept existing connection"])));
}
$hook = (await WhatsAppLinkCheck.subscribe($waba, $token));
if (R.t(($refusal = WhatsAppLinkCheck.subscriptionRefusal($hook, $existing)))) {
return (await WhatsAppOnboarding.fail($business, "code", WhatsAppLinkCheck.say($refusal), R.add(R.at($hook, "meta"), R.m(["problem", $refusal]))));
}
$connection = (await WhatsAppOnboarding.save($business, $actor, $existing, R.add(R.add(R.m(["waba_id", $waba], ["meta_business_id", (await WhatsAppEmbeddedSignup.ownerBusinessId($waba, $token))], ["phone_number_id", $numberId], ["display_phone_number", (R.at($chosen, "display_phone_number") ?? null)], ["coexistence", (R.at($kind, "on_app") === true)], ["access_token", $token], ["token_expires_at", (R.at($check, "expires_at") ?? R.at($exchange, "expires_at"))], ["status", (R.t($unregistered) ? WhatsAppConnection.PENDING : WhatsAppConnection.ACTIVE)], ["last_error_code", (R.t($unregistered) ? WhatsAppOnboarding.NEEDS_REGISTRATION : null)], ["last_error_message", null], ["last_error_at", null]), WhatsAppLinkCheck.stamp(R.at($check, "app_id"), R.at($hook, "state"), R.at((await WhatsAppLinkCheck.routing($numberId, $token)), "state"))), ((R.t($existing) && !R.same(R.prop($existing, "phone_number_id"), $numberId)) ? WhatsAppLinkHealth.UNHEARD : R.l()))));
if (!R.same(R.at($hook, "state"), WhatsAppLinkCheck.SUBSCRIBED)) {
WhatsAppOnboarding.log("subscribe_unproven", R.prop($business, "id"), R.add(R.at($hook, "meta"), R.m(["code", R.at($hook, "state")])));
}
(await WhatsAppTemplates.seedBusinessDefaults(R.prop($business, "id")));
(await Activity.log("settings", (("واتساب — ربط رقم المتجر بالتسجيل المدمج (" + R.s((R.at($chosen, "display_phone_number") ?? $numberId))) + ")"), R.m(["business_id", R.prop($business, "id")])));
(await WhatsAppCoexistence.start($connection));
if (R.t($unregistered)) {
return R.m(["ok", true], ["connection", $connection], ["field", null], ["pending", true], ["webhook", R.at($hook, "state")], ["message", F.__("تمّ التفويض — بقيت خطوةٌ واحدة: فعّل رقمك برمز التحقّق بخطوتين (ستّة أرقام) أدناه.")]);
}
(await WhatsAppBillingLock.linked($connection));
(await WhatsAppSender.linked($connection, (($actor == null) ? WhatsAppSender.VIA_CLIENT_LINK : WhatsAppSender.VIA_EMBEDDED), $actor));
return R.m(["ok", true], ["connection", $connection], ["field", null], ["pending", false], ["webhook", R.at($hook, "state")], ["message", (await WhatsAppOnboarding.withSender($business, WhatsAppOnboarding.linkedMessage(R.at($hook, "state"))))]);
  }

  static async fail($business: any, $field: any, $message: any, $meta: any): Promise<any> {
let $connection: any; $field = R.s($field); $message = R.s($message); 
WhatsAppOnboarding.log("onboarding_failed", R.prop($business, "id"), $meta);
$connection = ((WhatsAppOnboarding._linkKind != null) ? (await WhatsAppConnections.forBusinessKind(R.prop($business, "id"), WhatsAppOnboarding._linkKind)) : (await WhatsAppConnections.forBusiness(R.prop($business, "id"))));
if (R.t($connection)) {
// «أُبقي الربطُ القائم» كلمتُنا لا كلمةُ Meta: سببُها يصل التاجرَ في `message`، ولا تُعرض «ميتا تقول»
(await R.call(R.call($connection, "forceFill", [R.m(["last_error_code", R.s((R.at($meta, "code") ?? "unknown"))], ["last_error_message", (R.same(R.at($meta, "message"), "kept existing connection") ? null : F.mb_substr(R.s((R.at($meta, "message") ?? "")), 0, 500))], ["last_error_at", F.now()])]), "save", []));
}
return R.m(["ok", false], ["connection", null], ["field", $field], ["message", $message], ["pending", false]);
  }

  static linkedMessage($webhook: any): any {
$webhook = R.s($webhook); 
return (R.same($webhook, WhatsAppLinkCheck.SUBSCRIBED) ? F.__("تمّ ربط رقمك بنجاح، وتطبيق أبعاد مشترك في إشعاراته. يثبت استقبال الرسائل بأوّل رسالةٍ تصل.") : F.__("رُبط رقمك للإرسال، لكنّ اشتراك أبعاد في إشعاراته لم يثبت — رسائل زبائنك لن تصل بعد. اضغط «فحص الربط» أو أعد الربط."));
  }

  static log($event: any, $businessId: any, $meta: any): any {
$event = R.s($event); if ($businessId != null) $businessId = R.int($businessId); 
Log.warning(("whatsapp." + R.s($event)), R.m(["business_id", $businessId], ["meta_code", (R.at($meta, "code") ?? null)], ["meta_message", F.mb_substr(R.s((R.at($meta, "message") ?? "")), 0, 300)]));
  }

  static pickNumber($numbers: any, $wanted: any): any {
let $number: any; if ($wanted != null) $wanted = R.s($wanted); 
if (R.same($numbers, R.l())) {
return null;
}
if (F.filled($wanted)) {
L1: for (const [, v1] of R.each($numbers)) {
$number = v1;
if (R.same(R.s((R.at($number, "id") ?? "")), R.s($wanted))) {
return $number;
}
}
return null;
}
return ((F.count($numbers) === 1) ? R.at($numbers, 0) : null);
  }

  static async register($business: any, $pin: any): Promise<any> {
let $connection: any, $done: any; $pin = R.s($pin); 
$connection = ((await R.call((await WhatsAppConnections.allForBusiness(R.prop($business, "id"))), "first", [(($c: any): any => WhatsAppOnboarding.awaitsRegistration($c))])) ?? (await WhatsAppConnections.forBusiness(R.prop($business, "id"))));
if (!R.t(WhatsAppOnboarding.awaitsRegistration($connection))) {
return R.m(["ok", false], ["message", F.__("لا رقمَ ينتظر التفعيل — أعد الربط من زرّ «ربط واتساب API».")]);
}
$done = (await WhatsAppEmbeddedSignup.register(R.s(R.prop($connection, "phone_number_id")), R.s(R.prop($connection, "access_token")), $pin));
if (!R.t(R.at($done, "ok"))) {
WhatsAppOnboarding.log("register_failed", R.prop($business, "id"), R.m(["code", R.at($done, "code")], ["message", R.at($done, "message")]));
return R.m(["ok", false], ["message", (R.same(R.at($done, "code"), WhatsAppEmbeddedSignup.PIN_MISMATCH) ? F.__("الرمز لا يطابق رمز التحقّق بخطوتين المضبوط لرقمك — اكتب رمزه الحاليّ.") : F.__("لم تقبل ميتا تفعيل الرقم — لم يتغيّر شيء. أعد المحاولة بعد قليل."))]);
}
(await R.call($connection, "update", [R.m(["status", WhatsAppConnection.ACTIVE], ["last_error_code", null], ["last_error_message", null], ["last_error_at", null])]));
(await Activity.log("settings", (("واتساب — تفعيل رقم المتجر في Cloud API (" + R.s((R.prop($connection, "display_phone_number") ?? R.prop($connection, "phone_number_id")))) + ")"), R.m(["business_id", R.prop($business, "id")])));
(await WhatsAppBillingLock.linked((await R.call($connection, "refresh", []))));
(await WhatsAppSender.linked($connection, WhatsAppSender.VIA_REGISTERED, R.call(F.auth(), "user", [])));
return R.m(["ok", true], ["message", (await WhatsAppOnboarding.withSender($business, WhatsAppOnboarding.linkedMessage(R.s(R.prop($connection, "webhook_state")))))]);
  }

  static async save($business: any, $actor: any, $existing: any, $attributes: any): Promise<any> {

$attributes = F.array_merge(R.m(["owner_type", WhatsAppMode.OWNER_BUSINESS], ["business_id", R.prop($business, "id")], ["provider", "meta_cloud"], ["purpose", WhatsAppMode.PURPOSE_NOTIFICATIONS], ["connected_at", F.now()], ["connected_by_user_id", R.prop($actor, "id")], ["disconnected_at", null], ["billing_exempt", (await WhatsAppBillingLock.staysExempt($existing, R.s((R.at($attributes, "waba_id") ?? "")), R.s((R.at($attributes, "phone_number_id") ?? ""))))]), WhatsAppOwnApp.leave($existing), $attributes);
return (R.t($existing) ? (await R.call(F.tap($existing), "update", [$attributes])) : (await WhatsAppConnection.query().create($attributes)));
  }

  static async withSender($business: any, $message: any): Promise<any> {
$message = R.s($message); 
return F.trim(((R.s($message) + " ") + R.s((await WhatsAppSender.said($business)))));
  }

  static async wouldSilence($business: any, $existing: any, $waba: any, $phone: any): Promise<any> {
$waba = R.s($waba); $phone = R.s($phone); 
return (((R.t((await R.call($existing, "isUsable", [], true))) && !R.t((await WhatsAppBillingLock.staysExempt($existing, $waba, $phone)))) && !R.t((await WhatsAppBillingLock.accountMaySend(R.int(R.prop($business, "id")), $waba, $phone)))) ? F.__("لم تثبت جهة رسوم هذا الحساب بعد — بقي ربطك الحاليّ كما هو لئلا تتوقف رسائلك. راجع أبعاد لإثباتها، أو افصل رقمك الحالي أولًا.") : null);
  }
}
R.register(WhatsAppOnboarding)

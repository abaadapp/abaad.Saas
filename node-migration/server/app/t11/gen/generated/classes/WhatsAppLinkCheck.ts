// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppEmbeddedSignup } from './WhatsAppEmbeddedSignup.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { R, F, Log } from '../../runtime/index.js'

export class WhatsAppLinkCheck {
  static fqcn = "App\\Support\\WhatsAppLinkCheck"
  static get WABA_NOT_GRANTED(): any { return R.once(this, 'WABA_NOT_GRANTED', () => "waba_not_granted") }
  static get SUBSCRIBED(): any { return R.once(this, 'SUBSCRIBED', () => "subscribed") }
  static get APP_FIELDS(): any { return R.once(this, 'APP_FIELDS', () => R.l("messages", "account_update", "message_template_status_update", "user_preferences")) }
  static get APP_LISTENING(): any { return R.once(this, 'APP_LISTENING', () => "listening") }
  static get APP_CALLBACK_ELSEWHERE(): any { return R.once(this, 'APP_CALLBACK_ELSEWHERE', () => "callback_elsewhere") }
  static get APP_MESSAGES_OFF(): any { return R.once(this, 'APP_MESSAGES_OFF', () => "messages_off") }
  static get UNKNOWN(): any { return R.once(this, 'UNKNOWN', () => "unknown") }
  static get NUMBER_NOT_IN_WABA(): any { return R.once(this, 'NUMBER_NOT_IN_WABA', () => "number_not_in_waba") }
  static get NUMBER_TAKEN(): any { return R.once(this, 'NUMBER_TAKEN', () => "number_taken") }
  static get NUMBER_TYPE_UNKNOWN(): any { return R.once(this, 'NUMBER_TYPE_UNKNOWN', () => "number_type_unknown") }
  static get COEXISTENCE_NOT_CHOSEN(): any { return R.once(this, 'COEXISTENCE_NOT_CHOSEN', () => "coexistence_not_chosen") }
  static get ROUTING_OFF(): any { return R.once(this, 'ROUTING_OFF', () => "routing_off") }
  static get ROUTING_OURS(): any { return R.once(this, 'ROUTING_OURS', () => "service_primary") }
  static get ROUTING_ELSEWHERE(): any { return R.once(this, 'ROUTING_ELSEWHERE', () => "not_primary") }
  static get WRONG_APP(): any { return R.once(this, 'WRONG_APP', () => "wrong_app") }
  static get INVALID_TOKEN(): any { return R.once(this, 'INVALID_TOKEN', () => "invalid_token") }
  static get UNVERIFIABLE(): any { return R.once(this, 'UNVERIFIABLE', () => "unverifiable") }
  static get MISSING_SCOPES(): any { return R.once(this, 'MISSING_SCOPES', () => "missing_scopes") }
  static get NOT_ON_BUSINESS_APP(): any { return R.once(this, 'NOT_ON_BUSINESS_APP', () => "not_on_business_app") }
  static get SUBSCRIPTION_UNVERIFIABLE(): any { return R.once(this, 'SUBSCRIPTION_UNVERIFIABLE', () => "subscription_unverifiable") }
  static get SUBSCRIPTION_UNPROVEN(): any { return R.once(this, 'SUBSCRIPTION_UNPROVEN', () => "subscription_unproven") }
  static get NOT_SUBSCRIBED(): any { return R.once(this, 'NOT_SUBSCRIBED', () => "not_subscribed") }
  static get OVERRIDE(): any { return R.once(this, 'OVERRIDE', () => "override") }
  static get INCOMPLETE(): any { return R.once(this, 'INCOMPLETE', () => R.l(WhatsAppLinkCheck.MISSING_SCOPES, WhatsAppLinkCheck.WABA_NOT_GRANTED, WhatsAppLinkCheck.NUMBER_NOT_IN_WABA)) }

  static appId(): any {

return R.s(F.config("whatsapp.app_id"));
  }

  static async appWebhook($appId: any = null, $appSecret: any = null, $callback: any = null): Promise<any> {
let $read: any, $meta: any, $ours: any; if ($appId != null) $appId = R.s($appId); if ($appSecret != null) $appSecret = R.s($appSecret); if ($callback != null) $callback = R.s($callback); 
$read = (await WhatsAppEmbeddedSignup.appSubscription($appId, $appSecret));
$meta = R.m(["code", R.at($read, "code")], ["message", R.at($read, "message")]);
if (!R.t(R.at($read, "ok"))) {
return R.m(["state", WhatsAppLinkCheck.UNKNOWN], ["callback_ours", null], ["fields", R.l()], ["meta", $meta]);
}
$ours = (F.filled(R.at($read, "callback_url")) && R.t(WhatsAppLinkCheck.isOurCallback(R.at($read, "callback_url"), $callback)));
return R.m(["state", ((!R.t($ours)) ? WhatsAppLinkCheck.APP_CALLBACK_ELSEWHERE : ((!R.t(R.at($read, "active")) || !F.in_array("messages", R.at($read, "fields"), true))) ? WhatsAppLinkCheck.APP_MESSAGES_OFF : WhatsAppLinkCheck.APP_LISTENING)], ["callback_ours", $ours], ["fields", R.at($read, "fields")], ["meta", $meta]);
  }

  static expectedApp($connection: any): any {

if ((($connection != null) && R.t(WhatsAppOwnApp.is($connection)))) {
return R.m(["id", R.s(R.prop($connection, "token_app_id"))], ["secret", R.prop($connection, "app_secret")], ["callback", WhatsAppOwnApp.callbackUrl($connection)]);
}
return R.m(["id", WhatsAppLinkCheck.appId()], ["secret", null], ["callback", R.s(F.route("webhooks.whatsapp"))]);
  }

  static async inspect($connection: any): Promise<any> {
let $token: any, $app: any, $check: any, $problem: any, $webhook: any, $routing: any, $number: any; 
$token = R.s(R.prop($connection, "access_token"));
if ((($token === "") || F.blank(R.prop($connection, "phone_number_id")))) {
return R.m(["skipped", true], ["routing", null], ["app_id", null], ["ours", null], ["problem", null], ["webhook", null], ["verified", false]);
}
$app = WhatsAppLinkCheck.expectedApp($connection);
$check = (await WhatsAppLinkCheck.token($token, R.prop($connection, "waba_id"), R.at($app, "id"), R.at($app, "secret")));
$problem = (R.t(R.at($check, "ok")) ? null : R.at($check, "problem"));
$webhook = null;
$routing = null;
if (R.t(R.at($check, "ok"))) {
$number = (await WhatsAppLinkCheck.number(R.s(R.at($check, "waba")), $token, R.s(R.prop($connection, "phone_number_id")), R.prop($connection, "id")));
$problem = (R.t(R.at($number, "ok")) ? null : R.at($number, "problem"));
$webhook = R.at((await WhatsAppLinkCheck.webhook(R.s(R.at($check, "waba")), $token, R.at($app, "id"), R.at($app, "callback"))), "state");
$routing = (R.t(R.at($number, "ok")) ? R.at((await WhatsAppLinkCheck.routing(R.s(R.prop($connection, "phone_number_id")), $token)), "state") : null);
}
return R.m(["skipped", false], ["routing", $routing], ["app_id", R.at($check, "app_id")], ["ours", (R.same($problem, WhatsAppLinkCheck.WRONG_APP) ? false : ((R.at($check, "app_id") == null) ? null : R.same(R.at($check, "app_id"), R.at($app, "id"))))], ["problem", $problem], ["webhook", $webhook], ["verified", (R.t(R.at($check, "ok")) && ($problem == null))]);
  }

  static isOurCallback($override: any, $ours: any = null): any {
if ($override != null) $override = R.s($override); if ($ours != null) $ours = R.s($ours); 
if (F.blank($override)) {
return true;
}
$ours ??= R.s(F.route("webhooks.whatsapp"));
return (R.same(F.parse_url(R.s($override), 1), F.parse_url($ours, 1)) && R.same(F.rtrim(R.s(F.parse_url(R.s($override), 5)), "/"), F.rtrim(R.s(F.parse_url($ours, 5)), "/")));
  }

  static log($event: any, $businessId: any, $meta: any): any {
$event = R.s($event); if ($businessId != null) $businessId = R.int($businessId); 
Log.warning(("whatsapp." + R.s($event)), R.m(["business_id", $businessId], ["meta_code", (R.at($meta, "code") ?? null)], ["meta_message", F.mb_substr(R.s((R.at($meta, "message") ?? "")), 0, 300)]));
  }

  static async number($waba: any, $token: any, $phoneNumberId: any, $exceptConnectionId: any): Promise<any> {
let $numbers: any, $meta: any, $chosen: any; $waba = R.s($waba); $token = R.s($token); $phoneNumberId = R.s($phoneNumberId); if ($exceptConnectionId != null) $exceptConnectionId = R.int($exceptConnectionId); 
$numbers = (await WhatsAppEmbeddedSignup.phoneNumbers($waba, $token));
$meta = R.m(["code", R.at($numbers, "code")], ["message", R.at($numbers, "message")]);
$chosen = (await R.call(F.collect(R.at($numbers, "numbers")), "first", [(($n: any): any => R.same(R.s((R.at($n, "id") ?? "")), $phoneNumberId))]));
if ((!R.t(R.at($numbers, "ok")) || ($chosen == null))) {
return R.m(["ok", false], ["problem", WhatsAppLinkCheck.NUMBER_NOT_IN_WABA], ["message", WhatsAppLinkCheck.say(WhatsAppLinkCheck.NUMBER_NOT_IN_WABA)], ["number", null], ["meta", (R.t(R.at($numbers, "ok")) ? R.m(["code", "number_mismatch"], ["message", ("sent=" + R.s($phoneNumberId))]) : $meta)]);
}
if (R.t((await WhatsAppLinkCheck.taken($phoneNumberId, $exceptConnectionId)))) {
return R.m(["ok", false], ["problem", WhatsAppLinkCheck.NUMBER_TAKEN], ["message", WhatsAppLinkCheck.say(WhatsAppLinkCheck.NUMBER_TAKEN)], ["number", null], ["meta", R.m(["code", "number_taken"], ["message", "phone_number_id already bound"])]);
}
return R.m(["ok", true], ["problem", null], ["message", null], ["number", R.arr($chosen)], ["meta", $meta]);
  }

  static async numberType($number: any, $token: any, $coexistence: any): Promise<any> {
let $onApp: any; $token = R.s($token); $coexistence = R.t($coexistence); 
$onApp = (await WhatsAppLinkCheck.onBusinessApp($number, $token));
return R.m(["on_app", $onApp], ["problem", ((($onApp == null)) ? WhatsAppLinkCheck.NUMBER_TYPE_UNKNOWN : ((R.t($onApp) && !R.t($coexistence))) ? WhatsAppLinkCheck.COEXISTENCE_NOT_CHOSEN : null)]);
  }

  static async onBusinessApp($number: any, $token: any): Promise<any> {
let $id: any; $token = R.s($token); 
if (R.same((R.at($number, "platform_type") ?? null), WhatsAppEmbeddedSignup.PLATFORM_SMB_APP)) {
return true;
}
$id = R.s((R.at($number, "id") ?? ""));
return (($id === "") ? null : (await WhatsAppEmbeddedSignup.onBusinessApp($id, $token)));
  }

  static async recheck($connection: any): Promise<any> {

return (await WhatsAppLinkCheck.record($connection, (await WhatsAppLinkCheck.inspect($connection))));
  }

  static async record($connection: any, $found: any): Promise<any> {
let $problem: any, $webhook: any, $read: any; 
if (R.t(R.at($found, "skipped"))) {
return R.m(["problem", null], ["webhook", null]);
}
$problem = R.at($found, "problem");
$webhook = R.at($found, "webhook");
if (R.same($problem, WhatsAppLinkCheck.UNVERIFIABLE)) {
return R.m(["problem", $problem], ["webhook", R.prop($connection, "webhook_state")]);
}
$read = (($webhook != null) && !R.same($webhook, WhatsAppLinkCheck.UNKNOWN));
(await R.call(R.call($connection, "forceFill", [R.m(["token_app_id", R.at($found, "app_id")], ["token_verified_at", (R.t(R.at($found, "verified")) ? F.now() : null)], ["link_problem", $problem], ["webhook_state", (R.same($webhook, WhatsAppLinkCheck.UNKNOWN) ? R.prop($connection, "webhook_state") : $webhook)], ["webhook_checked_at", (R.t($read) ? F.now() : R.prop($connection, "webhook_checked_at"))], ["routing_state", (F.in_array(R.at($found, "routing"), R.l(null, WhatsAppLinkCheck.UNKNOWN), true) ? R.prop($connection, "routing_state") : R.at($found, "routing"))])]), "save", []));
WhatsAppLinkCheck.log("link_rechecked", R.prop($connection, "business_id"), R.m(["code", ($problem ?? $webhook)], ["message", null]));
return R.m(["problem", $problem], ["webhook", $webhook]);
  }

  static refuse($problem: any, $appId: any, $meta: any): any {
$problem = R.s($problem); if ($appId != null) $appId = R.s($appId); 
return R.m(["ok", false], ["problem", $problem], ["message", WhatsAppLinkCheck.say($problem)], ["app_id", $appId], ["waba", null], ["expires_at", null], ["meta", $meta]);
  }

  static async routing($phoneNumberId: any, $token: any): Promise<any> {
let $read: any, $meta: any; $phoneNumberId = R.s($phoneNumberId); $token = R.s($token); 
$read = (await WhatsAppEmbeddedSignup.routingRoles($phoneNumberId, $token));
$meta = R.m(["code", R.at($read, "code")], ["message", R.at($read, "message")]);
return R.m(["roles", R.at($read, "roles")], ["meta", $meta], ["state", ((!R.t(R.at($read, "ok"))) ? WhatsAppLinkCheck.UNKNOWN : ((R.at($read, "enabled") === false)) ? WhatsAppLinkCheck.ROUTING_OFF : (F.in_array("customer_service", R.at($read, "roles"), true)) ? WhatsAppLinkCheck.ROUTING_OURS : WhatsAppLinkCheck.ROUTING_ELSEWHERE)]);
  }

  static say($problem: any): any {
let _t1: any; $problem = R.s($problem); 
return (_t1 = $problem, (R.same(_t1, WhatsAppLinkCheck.WRONG_APP)) ? F.__("هذا الرمز صادرٌ من تطبيق ميتا آخر لا من تطبيق أبعاد (Abaad Messaging) — فلا تصلنا به رسائل زبائنك ولا حالاتها. اربط رقمك من زرّ «ربط واتساب API» في أبعاد واختر حسابك ورقمك نفسيهما: يبقى الرقم والحساب ملكك، ولا يُطلب منك ترك تطبيقك.") : (R.same(_t1, WhatsAppLinkCheck.INVALID_TOKEN)) ? F.__("الرمز منتهٍ أو مسحوب عند ميتا — أعد الربط.") : (R.same(_t1, WhatsAppLinkCheck.UNVERIFIABLE)) ? F.__("تعذّر الوصول إلى ميتا للتحقّق من التفويض — أعد المحاولة بعد قليل.") : (R.same(_t1, WhatsAppLinkCheck.MISSING_SCOPES)) ? F.__("التفويض ناقص — أعد الربط واقبل كلّ الأذونات المطلوبة.") : (R.same(_t1, WhatsAppLinkCheck.WABA_NOT_GRANTED)) ? F.__("لم نتعرّف على حساب واتساب للأعمال الذي مُنحنا إدارته — أعد الربط.") : (R.same(_t1, WhatsAppLinkCheck.NUMBER_NOT_IN_WABA)) ? F.__("الرقم الذي اخترته ليس ضمن حسابك عند ميتا — أعد الربط.") : (R.same(_t1, WhatsAppLinkCheck.NUMBER_TAKEN)) ? F.__("هذا الرقم مربوطٌ بحسابٍ آخر.") : (R.same(_t1, WhatsAppLinkCheck.COEXISTENCE_NOT_CHOSEN)) ? F.__("هذا الرقم يعمل على تطبيق واتساب للأعمال في الهاتف. لم يُربط: التعايش مع التطبيق لا يُستعمل إلّا باختيارٍ صريح.") : (R.same(_t1, WhatsAppLinkCheck.NOT_ON_BUSINESS_APP)) ? F.__("هذا الرقم ليس على تطبيق واتساب للأعمال — لم يُربط ولم يتغيّر شيء. ثبّت التطبيق على هاتفك وسجّل رقمك فيه، ثم أعد الربط.") : (R.same(_t1, WhatsAppLinkCheck.NUMBER_TYPE_UNKNOWN)) ? F.__("تعذّر التأكّد من نوع هذا الرقم عند ميتا (رقم Cloud API مستقل أم على تطبيق واتساب للأعمال) — لم يُربط ولم يتغيّر شيء. أعد المحاولة بعد قليل.") : (R.same(_t1, WhatsAppLinkCheck.SUBSCRIPTION_UNVERIFIABLE)) ? F.__("تعذّر التحقّق من اشتراك تطبيق أبعاد في إشعارات حسابك عند ميتا — لم يُحفظ الربط ولم يتغيّر شيء. أعد المحاولة بعد قليل.") : (R.same(_t1, WhatsAppLinkCheck.SUBSCRIPTION_UNPROVEN)) ? F.__("لم يثبت اشتراك أبعاد في إشعارات هذا الحساب — بقي ربطك الحاليّ كما هو.") : F.__("تعذّر إكمال الربط مع ميتا — أعد المحاولة."));
  }

  static stamp($appId: any, $webhookState: any, $routing: any = null): any {
if ($appId != null) $appId = R.s($appId); $webhookState = R.s($webhookState); if ($routing != null) $routing = R.s($routing); 
return R.m(["token_app_id", $appId], ["token_verified_at", F.now()], ["link_problem", null], ["webhook_state", $webhookState], ["webhook_checked_at", F.now()], ["routing_state", (R.same($routing, WhatsAppLinkCheck.UNKNOWN) ? null : $routing)]);
  }

  static async subscribe($waba: any, $token: any, $appId: any = null, $callback: any = null): Promise<any> {
let $before: any, $post: any, $after: any; $waba = R.s($waba); $token = R.s($token); if ($appId != null) $appId = R.s($appId); if ($callback != null) $callback = R.s($callback); 
$before = (await WhatsAppLinkCheck.webhook($waba, $token, $appId, $callback));
if (!R.same(R.at($before, "state"), WhatsAppLinkCheck.NOT_SUBSCRIBED)) {
return R.m(["state", R.at($before, "state")], ["posted", false], ["meta", R.at($before, "meta")]);
}
$post = (await WhatsAppEmbeddedSignup.subscribe($waba, $token));
if (!R.t(R.at($post, "ok"))) {
return R.m(["state", WhatsAppLinkCheck.NOT_SUBSCRIBED], ["posted", true], ["meta", R.m(["code", R.at($post, "code")], ["message", R.at($post, "message")])]);
}
$after = (await WhatsAppLinkCheck.webhook($waba, $token, $appId, $callback));
return R.m(["state", R.at($after, "state")], ["posted", true], ["meta", R.at($after, "meta")]);
  }

  static subscriptionRefusal($hook: any, $existing: any): any {

return ((R.same(R.at($hook, "state"), WhatsAppLinkCheck.UNKNOWN)) ? WhatsAppLinkCheck.SUBSCRIPTION_UNVERIFIABLE : ((!R.same(R.at($hook, "state"), WhatsAppLinkCheck.SUBSCRIBED) && R.t(R.call($existing, "isConnected", [], true)))) ? WhatsAppLinkCheck.SUBSCRIPTION_UNPROVEN : null);
  }

  static async taken($phoneNumberId: any, $exceptConnectionId: any): Promise<any> {
$phoneNumberId = R.s($phoneNumberId); if ($exceptConnectionId != null) $exceptConnectionId = R.int($exceptConnectionId); 
return (await R.call(R.call(WhatsAppConnection.query().where("phone_number_id", $phoneNumberId), "when", [$exceptConnectionId, (($q: any): any => R.call($q, "where", ["id", "!=", $exceptConnectionId]))]), "exists", []));
  }

  static async token($token: any, $wantedWaba: any, $appId: any = null, $appSecret: any = null): Promise<any> {
let $inspect: any, $meta: any, $problem: any, $missing: any, $granted: any, $waba: any, $messaging: any; $token = R.s($token); if ($wantedWaba != null) $wantedWaba = R.s($wantedWaba); if ($appId != null) $appId = R.s($appId); if ($appSecret != null) $appSecret = R.s($appSecret); 
$inspect = (await WhatsAppEmbeddedSignup.inspect($token, $appId, $appSecret));
$meta = R.m(["code", R.at($inspect, "code")], ["message", R.at($inspect, "message")]);
if (!R.t(R.at($inspect, "ok"))) {
$problem = (((R.at($inspect, "code") === "network_error")) ? WhatsAppLinkCheck.UNVERIFIABLE : ((R.at($inspect, "code") === "invalid_token") || (R.at($inspect, "code") === "190")) ? WhatsAppLinkCheck.INVALID_TOKEN : WhatsAppLinkCheck.WRONG_APP);
return WhatsAppLinkCheck.refuse($problem, R.at($inspect, "app_id"), $meta);
}
if (!R.same(R.at($inspect, "app_id"), ($appId ?? WhatsAppLinkCheck.appId()))) {
return WhatsAppLinkCheck.refuse(WhatsAppLinkCheck.WRONG_APP, R.at($inspect, "app_id"), R.m(["code", "wrong_app"], ["message", ("token app " + R.s(R.at($inspect, "app_id")))]));
}
$missing = F.array_diff(WhatsAppEmbeddedSignup.REQUIRED_SCOPES, R.at($inspect, "scopes"));
if (!R.same($missing, R.l())) {
return WhatsAppLinkCheck.refuse(WhatsAppLinkCheck.MISSING_SCOPES, R.at($inspect, "app_id"), R.m(["code", "missing_scopes"], ["message", ("missing: " + F.implode(",", $missing))]));
}
$granted = R.at($inspect, "waba_ids");
$waba = ((F.filled($wantedWaba)) ? ((R.same($granted, R.l()) || F.in_array(R.s($wantedWaba), $granted, true)) ? R.s($wantedWaba) : null) : ((F.count($granted) === 1) ? R.at($granted, 0) : null));
$messaging = R.at($inspect, "messaging_waba_ids");
if ((($waba == null) || (!R.same($messaging, R.l()) && !F.in_array($waba, $messaging, true)))) {
return WhatsAppLinkCheck.refuse(WhatsAppLinkCheck.WABA_NOT_GRANTED, R.at($inspect, "app_id"), R.m(["code", "waba_mismatch"], ["message", ((("sent=" + R.s($wantedWaba)) + " granted=") + F.implode(",", $granted))]));
}
return R.m(["ok", true], ["problem", null], ["message", null], ["app_id", R.at($inspect, "app_id")], ["waba", $waba], ["expires_at", R.at($inspect, "expires_at")], ["meta", $meta]);
  }

  static async webhook($waba: any, $token: any, $appId: any = null, $callback: any = null): Promise<any> {
let $read: any, $meta: any, $ours: any, $state: any; $waba = R.s($waba); $token = R.s($token); if ($appId != null) $appId = R.s($appId); if ($callback != null) $callback = R.s($callback); 
$read = (await WhatsAppEmbeddedSignup.subscribedApps($waba, $token));
$meta = R.m(["code", R.at($read, "code")], ["message", R.at($read, "message")]);
if (!R.t(R.at($read, "ok"))) {
return R.m(["state", WhatsAppLinkCheck.UNKNOWN], ["apps", R.l()], ["meta", $meta]);
}
$ours = R.call(F.collect(R.at($read, "apps")), "firstWhere", ["app_id", ($appId ?? WhatsAppLinkCheck.appId())]);
$state = ((($ours == null)) ? WhatsAppLinkCheck.NOT_SUBSCRIBED : (!R.t(WhatsAppLinkCheck.isOurCallback(R.at($ours, "override"), $callback))) ? WhatsAppLinkCheck.OVERRIDE : WhatsAppLinkCheck.SUBSCRIBED);
return R.m(["state", $state], ["apps", R.at($read, "apps")], ["meta", $meta]);
  }
}
R.register(WhatsAppLinkCheck)

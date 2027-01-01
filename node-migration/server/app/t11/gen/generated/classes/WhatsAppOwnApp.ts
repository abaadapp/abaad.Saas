// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (WhatsAppBillingFree): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppEmbeddedSignup } from './WhatsAppEmbeddedSignup.js'
import { WhatsAppOnboarding } from './WhatsAppOnboarding.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppMerchantLink } from './WhatsAppMerchantLink.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppLinkCheck } from './WhatsAppLinkCheck.js'
import { WhatsAppLinkHealth } from './WhatsAppLinkHealth.js'
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { Activity } from './Activity.js'
import { R, F, Cache, Str, Carbon } from '../../runtime/index.js'

export class WhatsAppOwnApp {
  static fqcn = "App\\Support\\WhatsAppOwnApp"
  static get TYPE(): any { return R.once(this, 'TYPE', () => "own_app") }
  static get EVIDENCE(): any { return R.once(this, 'EVIDENCE', () => R.m(["meta_invoice", "فاتورة أو إيصال من ميتا لرسائل هذا الحساب باسم نشاط التاجر"], ["payment_settings", "صفحة «الفوترة والمدفوعات» في حساب أعمال التاجر تُظهر وسيلة دفعه على هذا الحساب"])) }
  static get AWAITS_BILLING(): any { return R.once(this, 'AWAITS_BILLING', () => "billing_unproven") }
  static get EVIDENCE_OTHER_ACCOUNT(): any { return R.once(this, 'EVIDENCE_OTHER_ACCOUNT', () => "billing_evidence_other_account") }
  static get FUNDING_CHANGED(): any { return R.once(this, 'FUNDING_CHANGED', () => "billing_funding_changed") }
  static get BILLED_TO_ABAAD(): any { return R.once(this, 'BILLED_TO_ABAAD', () => "billed_to_abaad") }
  static get PARTNER_OWNED(): any { return R.once(this, 'PARTNER_OWNED', () => "billing_partner_owned") }
  static get ACCOUNT_TAKEN(): any { return R.once(this, 'ACCOUNT_TAKEN', () => "messaging_account_taken") }
  static get NO_PAYMENT_METHOD(): any { return R.once(this, 'NO_PAYMENT_METHOD', () => "billing_no_payment_method") }
  static get ACCOUNT_UNBOUND(): any { return R.once(this, 'ACCOUNT_UNBOUND', () => "messaging_account_unbound") }
  static get AMBIGUOUS_ACCOUNT(): any { return R.once(this, 'AMBIGUOUS_ACCOUNT', () => "messaging_account_ambiguous") }
  static get BILLING_CONFIRMED(): any { return R.once(this, 'BILLING_CONFIRMED', () => "confirmed") }
  static get ABAAD_APP(): any { return R.once(this, 'ABAAD_APP', () => "abaad_app_not_allowed") }
  static get OTHER_APP(): any { return R.once(this, 'OTHER_APP', () => "own_app_other_app") }
  static get APP_UNREADABLE(): any { return R.once(this, 'APP_UNREADABLE', () => "own_app_unreadable") }
  static get TOKEN_EXPIRES(): any { return R.once(this, 'TOKEN_EXPIRES', () => "token_expires") }
  static get ON_PHONE_APP(): any { return R.once(this, 'ON_PHONE_APP', () => "own_app_on_phone_app") }
  static get BILLING_ABAAD(): any { return R.once(this, 'BILLING_ABAAD', () => "abaad") }
  static get SHARED_WITH_ABAAD(): any { return R.once(this, 'SHARED_WITH_ABAAD', () => "billing_shared_with_abaad") }
  static get BILLING_UNPROVEN(): any { return R.once(this, 'BILLING_UNPROVEN', () => "unproven") }

  static async abaadAccess($waba: any): Promise<any> {
let $platform: any, $ids: any, $known: any, $business: any, $kind: any, $edge: any, $list: any; $waba = R.s($waba); 
$platform = (await R.call((await R.call(WhatsAppConnection.query().where("owner_type", WhatsAppMode.OWNER_PLATFORM), "get", [])), "first", [(($c: any): any => F.filled(R.prop($c, "access_token")))]));
$ids = (await WhatsAppOwnApp.abaadBusinessIds());
if ((!R.t($platform) || R.same($ids, R.l()))) {
return "unknown";
}
$known = true;
L1: for (const [, v1] of R.each($ids)) {
$business = v1;
L2: for (const [k2, v2] of R.each(R.m(["owned", "owned_whatsapp_business_accounts"], ["shared", "client_whatsapp_business_accounts"]))) {
$kind = k2;
$edge = v2;
$list = (await WhatsAppEmbeddedSignup.businessWabas($business, $edge, R.s(R.prop($platform, "access_token"))));
if (($list == null)) {
$known = false;
} else if (F.in_array($waba, $list, true)) {
return $kind;
}
}
}
return (R.t($known) ? "none" : "unknown");
  }

  static async abaadBusinessIds(): Promise<any> {
let $configured: any, $cached: any, $platform: any, $owner: any; 
$configured = F.array_map("strval", R.arr(F.config("whatsapp.abaad_business_ids", R.l())));
$cached = R.cp((await Cache.get("whatsapp.abaad_business_ids")));
if (!F.is_array(R.cp($cached))) {
$cached = R.l();
L3: for (const [, v3] of R.each((await R.call(WhatsAppConnection.query().where("owner_type", WhatsAppMode.OWNER_PLATFORM), "get", [])))) {
$platform = v3;
$owner = (F.filled(R.prop($platform, "meta_business_id")) ? R.s(R.prop($platform, "meta_business_id")) : ((F.filled(R.prop($platform, "waba_id")) && F.filled(R.prop($platform, "access_token"))) ? R.at((await WhatsAppEmbeddedSignup.wabaOwnership(R.s(R.prop($platform, "waba_id")), R.s(R.prop($platform, "access_token")))), "owner_id") : null));
if (F.filled($owner)) {
$cached = R.put($cached, [R.NEXT], R.s($owner));
}
}
if (!R.same($cached, R.l())) {
(await Cache.put("whatsapp.abaad_business_ids", R.cp($cached), R.call(F.now(), "addDay", [])));
}
}
return F.array_values(F.array_unique(F.array_merge($configured, R.cp($cached))));
  }

  static async accountTaken($waba: any, $businessId: any): Promise<any> {
$waba = R.s($waba); $businessId = R.int($businessId); 
return (await R.call(R.call(R.call(WhatsAppConnection.query().where("waba_id", $waba), "where", ["owner_type", WhatsAppMode.OWNER_BUSINESS]), "where", ["business_id", "!=", $businessId]), "exists", []));
  }

  static async advance($connection: any): Promise<any> {
let $number: any, $unregistered: any; 
if ((!R.t(WhatsAppOwnApp.billed($connection)) || !R.same(R.prop($connection, "last_error_code"), WhatsAppOwnApp.AWAITS_BILLING))) {
return $connection;
}
$number = (await WhatsAppEmbeddedSignup.inspectNumber(R.s(R.prop($connection, "phone_number_id")), R.s(R.prop($connection, "access_token"))));
$unregistered = (R.t(R.at($number, "ok")) && R.same((R.at($number, "platform_type") ?? null), WhatsAppEmbeddedSignup.PLATFORM_NOT_APPLICABLE));
(await R.call(R.call($connection, "forceFill", [R.m(["status", (R.t($unregistered) ? WhatsAppConnection.PENDING : WhatsAppConnection.ACTIVE)], ["last_error_code", (R.t($unregistered) ? WhatsAppOnboarding.NEEDS_REGISTRATION : null)])]), "save", []));
return $connection;
  }

  static awaitsBilling($connection: any): any {

return (R.t(WhatsAppOwnApp.holds($connection)) && !R.t(WhatsAppOwnApp.billed($connection)));
  }

  static billed($connection: any): any {

return (R.t(WhatsAppOwnApp.is($connection)) && R.same(R.prop($connection, "billing_state"), WhatsAppOwnApp.BILLING_CONFIRMED));
  }

  static async billing($waba: any, $token: any): Promise<any> {
let $read: any, $funding: any, $access: any, $facts: any, $named: any, $abaad: any; $waba = R.s($waba); $token = R.s($token); 
$read = (await WhatsAppEmbeddedSignup.wabaOwnership($waba, $token));
$funding = (await WhatsAppEmbeddedSignup.funding($waba, $token));
$access = (await WhatsAppOwnApp.abaadAccess($waba));
$facts = R.m(["ownership", (R.t(R.at($read, "ok")) ? R.at($read, "ownership_type") : null)], ["partner_owned", (R.t(R.at($read, "ok")) && ((R.at($read, "ownership_type") === "ON_BEHALF_OF") || (F.filled(R.at($read, "on_behalf_id")) && !R.same(R.at($read, "on_behalf_id"), R.at($read, "owner_id")))))], ["funding", R.at($funding, "state")], ["funding_mark", R.at($funding, "mark")], ["funding_code", R.at($funding, "code")], ["abaad_access", $access], ["read_at", R.call(F.now(), "toIso8601String", [])]);
$named = F.array_values(F.array_filter(R.l(R.at($read, "owner_id"), R.at($read, "on_behalf_id"))));
$abaad = (!R.same(F.array_intersect($named, (await WhatsAppOwnApp.abaadBusinessIds())), R.l()) || ($access === "owned"));
return R.m(["state", (R.t($abaad) ? WhatsAppOwnApp.BILLING_ABAAD : WhatsAppOwnApp.BILLING_UNPROVEN)], ["owner_id", R.at($read, "owner_id")], ["owner_name", R.at($read, "owner_name")], ["facts", $facts], ["meta", R.m(["code", R.at($read, "code")], ["message", R.at($read, "message")])]);
  }

  static blocker($facts: any): any {

return ((((R.at($facts, "abaad_access") ?? null) === "owned")) ? WhatsAppOwnApp.BILLED_TO_ABAAD : (((R.at($facts, "funding") ?? null) === "absent")) ? WhatsAppOwnApp.NO_PAYMENT_METHOD : (((R.at($facts, "abaad_access") ?? null) === "shared")) ? WhatsAppOwnApp.SHARED_WITH_ABAAD : (((R.at($facts, "partner_owned") ?? false) === true)) ? WhatsAppOwnApp.PARTNER_OWNED : (((R.at($facts, "token_sends") ?? null) === false) || ((R.at($facts, "phone_in_account") ?? null) === false)) ? WhatsAppOwnApp.ACCOUNT_UNBOUND : null);
  }

  static callbackFor($key: any): any {
$key = R.s($key); 
return R.s(F.route("webhooks.whatsapp.own", R.m(["key", $key])));
  }

  static callbackUrl($connection: any): any {

return WhatsAppOwnApp.callbackFor(R.s(R.prop($connection, "webhook_key")));
  }

  static async confirmBilling($connection: any, $reviewer: any, $evidence: any): Promise<any> {
let $seen: any, $linked: any, $billing: any, $record: any, $refusal: any; 
if ((!R.t(WhatsAppOwnApp.mayConfirm($connection)) || !F.array_key_exists(R.at($evidence, "kind"), WhatsAppOwnApp.EVIDENCE))) {
return R.m(["ok", false], ["message", F.__("لا ربطَ لهذا المتجر ينتظر إثبات الفوترة.")]);
}
$seen = F.preg_replace("/\\D/", "", R.s((R.at($evidence, "waba_id") ?? "")));
$linked = R.s(R.prop($connection, "waba_id"));
if (((($seen === "") || ($linked === "")) || !R.t(F.hash_equals($linked, $seen)))) {
return R.m(["ok", false], ["message", WhatsAppOwnApp.sayFor(WhatsAppOwnApp.EVIDENCE_OTHER_ACCOUNT, $linked, $seen)]);
}
$billing = (await WhatsAppOwnApp.read(R.s(R.prop($connection, "waba_id")), R.s(R.prop($connection, "access_token")), R.s(R.prop($connection, "phone_number_id")), R.prop($connection, "token_app_id"), R.prop($connection, "app_secret")));
$record = R.m(["kind", R.at($evidence, "kind")], ["reference", F.mb_substr(F.trim(R.at($evidence, "reference")), 0, 120)], ["reviewed_by_id", R.prop($reviewer, "id")], ["reviewed_by", R.prop($reviewer, "name")], ["reviewed_at", R.call(F.now(), "toIso8601String", [])], ["waba_id", R.s(R.prop($connection, "waba_id"))], ["funding", R.at(R.at($billing, "facts"), "funding")], ["funding_mark", R.at(R.at($billing, "facts"), "funding_mark")], ["abaad_access", R.at(R.at($billing, "facts"), "abaad_access")]);
$refusal = (R.t((await WhatsAppOwnApp.accountTaken(R.s(R.prop($connection, "waba_id")), R.int(R.prop($connection, "business_id"))))) ? WhatsAppOwnApp.ACCOUNT_TAKEN : WhatsAppOwnApp.refuted($record, $billing));
(await R.call(R.call($connection, "forceFill", [R.add(R.m(["billing_owner_id", (R.at($billing, "owner_id") ?? R.prop($connection, "billing_owner_id"))], ["billing_owner_name", (R.at($billing, "owner_name") ?? R.prop($connection, "billing_owner_name"))], ["billing_checked_at", F.now()], ["metadata", F.array_merge(R.arr(R.prop($connection, "metadata")), R.m(["billing_facts", R.at($billing, "facts")]))]), (($refusal == null) ? R.m(["billing_state", WhatsAppOwnApp.BILLING_CONFIRMED], ["billing_evidence", $record]) : R.l()))]), "save", []));
if (($refusal != null)) {
return R.m(["ok", false], ["message", WhatsAppOwnApp.say($refusal)]);
}
(await WhatsAppOwnApp.advance($connection));
if (!R.t(WhatsAppOwnApp.is($connection))) {
(await WhatsAppBillingLock.carry($connection, $reviewer, $billing, $record));
}
return R.m(["ok", true], ["message", (R.t(WhatsAppOwnApp.is($connection)) ? F.__("أُكّد أنّ فوترة ميتا على التاجر — مضى الربط إلى خطوته التالية.") : F.__("حُفظ الدليل — إذا أكمل التاجر الربط بتطبيقه على هذا الحساب لم يقف إرساله."))]);
  }

  static async enabled(): Promise<any> {

return (await WhatsAppMerchantLink.ownApp());
  }

  static async enabledFor($businessId: any): Promise<any> {
if ($businessId != null) $businessId = R.int($businessId); 
return (($businessId == null) ? (await WhatsAppOwnApp.enabled()) : (await WhatsAppMerchantLink.ownAppFor($businessId)));
  }

  static holds($connection: any): any {

return (R.t(WhatsAppOwnApp.is($connection)) && !R.same(R.prop($connection, "status"), WhatsAppConnection.INACTIVE));
  }

  static is($connection: any): any {

return (($connection != null) && R.same(R.prop($connection, "link_type"), WhatsAppOwnApp.TYPE));
  }

  static leave($existing: any): any {
let $metadata: any; 
if ((!R.t(WhatsAppOwnApp.is($existing)) || R.t(WhatsAppOwnApp.holds($existing)))) {
return R.l();
}
$metadata = F.array_diff_key(R.arr(R.prop($existing, "metadata")), R.m(["billing_facts", 1], ["app_webhook", 1]));
return R.m(["link_type", null], ["app_secret", null], ["webhook_key", null], ["webhook_verify_token", null], ["webhook_verified_at", null], ["billing_state", null], ["billing_owner_id", null], ["billing_owner_name", null], ["billing_checked_at", null], ["billing_evidence", null], ["metadata", R.add($metadata, R.m(["left_own_app", R.m(["app_id", R.prop($existing, "token_app_id")], ["waba_id", R.prop($existing, "waba_id")], ["billing_state", R.prop($existing, "billing_state")], ["billing_evidence", R.prop($existing, "billing_evidence")], ["at", R.call(F.now(), "toIso8601String", [])])]))]);
  }

  static async link($business: any, $actor: any, $data: any): Promise<any> {
let $appId: any, $phone: any, $existing: any, $same: any, $secret: any, $token: any, $check: any, $waba: any, $number: any, $kind: any, $billing: any, $carried: any, $unregistered: any, $waits: any, $key: any, $verify: any, $hook: any, $refusal: any, $step: any, $attributes: any, $connection: any, _t1: any; 
$appId = F.trim(R.s(R.at($data, "app_id")));
$phone = F.trim(R.s(R.at($data, "phone_number_id")));
$existing = (await WhatsAppConnections.forLinking(R.prop($business, "id"), WhatsAppConnection.KIND_API, $phone));
if (R.same($appId, WhatsAppLinkCheck.appId())) {
return WhatsAppOwnApp.refuse($business, "app_id", WhatsAppOwnApp.ABAAD_APP);
}
$same = (($existing != null) && R.same(R.s(R.prop($existing, "phone_number_id")), $phone));
$secret = (F.filled((R.at($data, "app_secret") ?? null)) ? F.trim(R.s(R.at($data, "app_secret"))) : (((R.t($same) && R.t(WhatsAppOwnApp.is($existing))) && R.same(R.s(R.prop($existing, "token_app_id")), $appId)) ? R.prop($existing, "app_secret") : null));
$token = (F.filled((R.at($data, "access_token") ?? null)) ? F.trim(R.s(R.at($data, "access_token"))) : (R.t($same) ? R.prop($existing, "access_token") : null));
if (F.blank($secret)) {
return R.m(["ok", false], ["field", "app_secret"], ["message", F.__("اكتب سرّ التطبيق (App Secret) من إعدادات تطبيقك.")], ["connection", null], ["pending", false]);
}
if (F.blank($token)) {
return R.m(["ok", false], ["field", "access_token"], ["message", F.__("الصق رمز الوصول الدائم من «مستخدمي النظام» في حسابك.")], ["connection", null], ["pending", false]);
}
$check = (await WhatsAppLinkCheck.token(R.s($token), R.at($data, "waba_id"), $appId, R.s($secret)));
if (!R.t(R.at($check, "ok"))) {
return ((R.same(R.at($check, "problem"), WhatsAppLinkCheck.UNVERIFIABLE)) ? WhatsAppOwnApp.refuse($business, "access_token", WhatsAppLinkCheck.UNVERIFIABLE, R.at($check, "meta")) : (((R.at(R.at($check, "meta"), "code") ?? null) === "wrong_app")) ? WhatsAppOwnApp.refuse($business, "access_token", WhatsAppOwnApp.OTHER_APP, R.at($check, "meta")) : (F.in_array(R.at($check, "problem"), R.l(WhatsAppLinkCheck.WRONG_APP, WhatsAppLinkCheck.INVALID_TOKEN), true)) ? WhatsAppOwnApp.refuse($business, "app_secret", WhatsAppOwnApp.APP_UNREADABLE, R.at($check, "meta")) : WhatsAppOwnApp.refuse($business, (R.same(R.at($check, "problem"), WhatsAppLinkCheck.WABA_NOT_GRANTED) ? "waba_id" : "access_token"), R.s(R.at($check, "problem")), R.at($check, "meta")));
}
if ((R.at($check, "expires_at") != null)) {
return WhatsAppOwnApp.refuse($business, "access_token", WhatsAppOwnApp.TOKEN_EXPIRES);
}
$waba = R.s(R.at($check, "waba"));
if (F.in_array($waba, (await WhatsAppOwnApp.platformWabas()), true)) {
return WhatsAppOwnApp.refuse($business, "waba_id", WhatsAppOwnApp.BILLED_TO_ABAAD);
}
if (R.t((await WhatsAppOwnApp.accountTaken($waba, R.prop($business, "id"))))) {
return WhatsAppOwnApp.refuse($business, "waba_id", WhatsAppOwnApp.ACCOUNT_TAKEN);
}
$number = (await WhatsAppLinkCheck.number($waba, R.s($token), $phone, R.prop($existing, "id")));
if (!R.t(R.at($number, "ok"))) {
return WhatsAppOwnApp.refuse($business, "phone_number_id", R.s(R.at($number, "problem")), R.at($number, "meta"));
}
$kind = (await WhatsAppLinkCheck.numberType(R.arr(R.at($number, "number")), R.s($token), false));
if (R.t(R.at($kind, "problem"))) {
return WhatsAppOwnApp.refuse($business, "phone_number_id", (R.same(R.at($kind, "problem"), WhatsAppLinkCheck.COEXISTENCE_NOT_CHOSEN) ? WhatsAppOwnApp.ON_PHONE_APP : R.s(R.at($kind, "problem"))));
}
$billing = (await WhatsAppOwnApp.read($waba, R.s($token), $phone, $appId, R.s($secret)));
if (R.same(R.at($billing, "state"), WhatsAppOwnApp.BILLING_ABAAD)) {
return WhatsAppOwnApp.refuse($business, "waba_id", WhatsAppOwnApp.BILLED_TO_ABAAD, R.at($billing, "meta"));
}
$carried = (((($existing != null) && R.same(R.s(R.prop($existing, "waba_id")), $waba)) && R.same(R.prop($existing, "billing_state"), WhatsAppOwnApp.BILLING_CONFIRMED)) && (WhatsAppOwnApp.refuted(R.arr(R.prop($existing, "billing_evidence")), $billing, $waba) == null));
$unregistered = R.same((R.at(R.at($number, "number"), "platform_type") ?? null), WhatsAppEmbeddedSignup.PLATFORM_NOT_APPLICABLE);
$waits = (!R.t($carried) || R.t($unregistered));
if ((R.t($waits) && R.t((await R.call($existing, "isUsable", [], true))))) {
return R.m(["ok", false], ["field", "phone_number_id"], ["connection", null], ["pending", false], ["message", (!R.t($carried) ? F.__("لم يُراجَع بعدُ دليلٌ من ميتا على أنّ رسائل هذا الحساب تُحتسب عليك — بقي ربطك الحاليّ كما هو حتى يراجعه فريق أبعاد.") : F.__("الرقم الجديد لم يُفعَّل في واتساب للأعمال بعد — بقي ربطك الحاليّ كما هو. افصله ثمّ أعد الربط لتفعيل الرقم الجديد."))]);
}
$key = ((R.t(WhatsAppOwnApp.is($existing)) && F.filled(R.prop($existing, "webhook_key"))) ? R.s(R.prop($existing, "webhook_key")) : Str.random(40));
$verify = ((R.t(WhatsAppOwnApp.is($existing)) && F.filled(R.prop($existing, "webhook_verify_token"))) ? R.s(R.prop($existing, "webhook_verify_token")) : Str.random(32));
$hook = (await WhatsAppLinkCheck.subscribe($waba, R.s($token), $appId, WhatsAppOwnApp.callbackFor($key)));
if (R.t(($refusal = WhatsAppLinkCheck.subscriptionRefusal($hook, $existing)))) {
return WhatsAppOwnApp.refuse($business, "access_token", $refusal, R.at($hook, "meta"));
}
$step = ((!R.t($carried)) ? WhatsAppOwnApp.AWAITS_BILLING : (R.t($unregistered)) ? WhatsAppOnboarding.NEEDS_REGISTRATION : null);
$attributes = R.add(R.add(R.add(R.m(["owner_type", WhatsAppMode.OWNER_BUSINESS], ["business_id", R.prop($business, "id")], ["provider", "meta_cloud"], ["purpose", WhatsAppMode.PURPOSE_NOTIFICATIONS], ["link_type", WhatsAppOwnApp.TYPE], ["app_secret", R.s($secret)], ["webhook_key", $key], ["webhook_verify_token", $verify], ["waba_id", $waba], ["meta_business_id", R.at($billing, "owner_id")], ["phone_number_id", $phone], ["display_phone_number", (R.at(R.at($number, "number"), "display_phone_number") ?? R.prop($existing, "display_phone_number"))], ["coexistence", false], ["access_token", R.s($token)], ["token_expires_at", null], ["status", (($step == null) ? WhatsAppConnection.ACTIVE : WhatsAppConnection.PENDING)], ["last_error_code", $step], ["last_error_message", null], ["last_error_at", null], ["billing_state", (R.t($carried) ? WhatsAppOwnApp.BILLING_CONFIRMED : R.at($billing, "state"))], ["billing_evidence", (R.t($carried) ? R.prop($existing, "billing_evidence") : null)], ["billing_owner_id", R.at($billing, "owner_id")], ["billing_owner_name", R.at($billing, "owner_name")], ["billing_checked_at", F.now()], ["metadata", F.array_merge(R.arr(R.prop($existing, "metadata")), R.m(["billing_facts", R.at($billing, "facts")]))], ["connected_at", (R.t($same) ? R.prop($existing, "connected_at") : F.now())], ["connected_by_user_id", R.prop($actor, "id")], ["disconnected_at", null]), WhatsAppLinkCheck.stamp($appId, R.at($hook, "state"), R.at((await WhatsAppLinkCheck.routing($phone, R.s($token))), "state"))), ((R.t($existing) && !R.t($same)) ? WhatsAppLinkHealth.UNHEARD : R.l())), ((R.t(WhatsAppOwnApp.is($existing)) && R.same(R.prop($existing, "webhook_key"), $key)) ? R.l() : R.m(["webhook_verified_at", null])));
$connection = (R.t($existing) ? (await R.call(F.tap($existing), "update", [$attributes])) : (await WhatsAppConnection.query().create($attributes)));
(await WhatsAppTemplates.seedBusinessDefaults(R.prop($business, "id")));
(await Activity.log("settings", (("واتساب — ربط رقم المتجر بتطبيق التاجر (" + R.s((R.prop($connection, "display_phone_number") ?? $phone))) + ")")));
return R.m(["ok", true], ["field", null], ["connection", $connection], ["pending", ($step != null)], ["message", (_t1 = $step, (R.same(_t1, WhatsAppOwnApp.AWAITS_BILLING)) ? F.__("حُفظ الربط — ولا يُرسل حتى يراجع فريق أبعاد دليلًا من ميتا على أنّ رسائل حسابك تُحتسب عليك. أكمل الخطوات أدناه.") : (R.same(_t1, WhatsAppOnboarding.NEEDS_REGISTRATION)) ? F.__("تمّ التفويض — بقيت خطوةٌ واحدة: فعّل رقمك برمز التحقّق بخطوتين (ستّة أرقام) أدناه.") : F.__("رُبط رقمك بتطبيقك — الصق عنوان الإشعارات ورمز التحقّق في لوحة تطبيقك ليصلنا ما يكتبه زبائنك."))]);
  }

  static mayConfirm($connection: any): any {

return (((((($connection != null) && R.same(R.prop($connection, "owner_type"), WhatsAppMode.OWNER_BUSINESS)) && F.filled(R.prop($connection, "waba_id"))) && F.filled(R.prop($connection, "access_token"))) && !R.same(R.prop($connection, "status"), WhatsAppConnection.INACTIVE)) && !R.same(R.prop($connection, "billing_state"), WhatsAppOwnApp.BILLING_CONFIRMED));
  }

  static namesAccount(): any {
let $version: any, $since: any; 
$version = F.ltrim(R.s(F.config("whatsapp.api_version")), "v");
$since = F.ltrim(R.s(F.config("whatsapp.messaging_account_since", "v22.0")), "v");
return ((R.t(F.config("whatsapp.messaging_account_param", true)) && (F.preg_match("/^\\d+(\\.\\d+)?$/", $version) === 1)) && R.t(F.version_compare($version, $since, ">=")));
  }

  static async onOwnApp($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (R.t((await WhatsAppOwnApp.enabledFor($businessId))) || R.t(WhatsAppOwnApp.holds((await WhatsAppConnections.forBusiness($businessId)))));
  }

  static async platformWabas(): Promise<any> {

return R.call(R.call((await R.call(R.call(WhatsAppConnection.query().where("owner_type", WhatsAppMode.OWNER_PLATFORM), "whereNotNull", ["waba_id"]), "pluck", ["waba_id"])), "map", [(($w: any): any => R.s($w))]), "all", []);
  }

  static async read($waba: any, $token: any, $phone: any, $appId: any, $secret: any): Promise<any> {
let $billing: any; $waba = R.s($waba); $token = R.s($token); $phone = R.s($phone); if ($appId != null) $appId = R.s($appId); if ($secret != null) $secret = R.s($secret); 
$billing = R.cp((await WhatsAppOwnApp.billing($waba, $token)));
$billing = R.put($billing, ["facts"], R.add(R.at($billing, "facts"), (await WhatsAppOwnApp.relation($waba, $token, $phone, $appId, $secret))));
return $billing;
  }

  static async readyForOwnMode($connection: any): Promise<any> {

return ((((($connection != null) && R.same(R.prop($connection, "owner_type"), WhatsAppMode.OWNER_BUSINESS)) && R.t((await R.call($connection, "isUsable", [])))) && R.same(R.prop($connection, "billing_state"), WhatsAppOwnApp.BILLING_CONFIRMED)) && (R.at((await WhatsAppOwnApp.sendAccount($connection)), "problem") == null));
  }

  static async recheck($connection: any): Promise<any> {
let $callback: any, $hook: any, $app: any; 
(await WhatsAppOwnApp.recheckBilling($connection));
$callback = WhatsAppOwnApp.callbackUrl($connection);
$hook = (await WhatsAppLinkCheck.subscribe(R.s(R.prop($connection, "waba_id")), R.s(R.prop($connection, "access_token")), R.s(R.prop($connection, "token_app_id")), $callback));
$app = (await WhatsAppLinkCheck.appWebhook(R.s(R.prop($connection, "token_app_id")), R.prop($connection, "app_secret"), $callback));
(await R.call(R.call($connection, "forceFill", [R.m(["webhook_state", (R.same(R.at($hook, "state"), WhatsAppLinkCheck.UNKNOWN) ? R.prop($connection, "webhook_state") : R.at($hook, "state"))], ["webhook_checked_at", (R.same(R.at($hook, "state"), WhatsAppLinkCheck.UNKNOWN) ? R.prop($connection, "webhook_checked_at") : F.now())], ["metadata", F.array_merge(R.arr(R.prop($connection, "metadata")), R.m(["app_webhook", R.at($app, "state")]))])]), "save", []));
return R.m(["billing", R.s(R.prop($connection, "billing_state"))], ["webhook", R.at($hook, "state")], ["app", R.at($app, "state")]);
  }

  static async recheckBilling($connection: any): Promise<any> {
let $billing: any, $billed: any, $stop: any; 
if ((!R.t(WhatsAppOwnApp.is($connection)) || R.same(R.prop($connection, "status"), WhatsAppConnection.INACTIVE))) {
return null;
}
$billing = (await WhatsAppOwnApp.read(R.s(R.prop($connection, "waba_id")), R.s(R.prop($connection, "access_token")), R.s(R.prop($connection, "phone_number_id")), R.prop($connection, "token_app_id"), R.prop($connection, "app_secret")));
$billed = WhatsAppOwnApp.billed($connection);
$stop = (R.t($billed) ? WhatsAppOwnApp.refuted(R.arr(R.prop($connection, "billing_evidence")), $billing, R.s(R.prop($connection, "waba_id"))) : null);
(await R.call(R.call($connection, "forceFill", [R.add(R.m(["billing_state", ((R.t($billed) && ($stop == null)) ? WhatsAppOwnApp.BILLING_CONFIRMED : R.at($billing, "state"))], ["billing_owner_id", (R.at($billing, "owner_id") ?? R.prop($connection, "billing_owner_id"))], ["billing_owner_name", (R.at($billing, "owner_name") ?? R.prop($connection, "billing_owner_name"))], ["billing_checked_at", F.now()], ["metadata", F.array_merge(R.arr(R.prop($connection, "metadata")), R.m(["billing_facts", R.at($billing, "facts")]))]), (($stop == null) ? R.l() : R.m(["status", WhatsAppConnection.PENDING], ["last_error_code", WhatsAppOwnApp.AWAITS_BILLING], ["last_error_message", WhatsAppOwnApp.say($stop)], ["last_error_at", F.now()])))]), "save", []));
if (($stop != null)) {
WhatsAppLinkCheck.log("own_app_billing_stopped", R.prop($connection, "business_id"), R.m(["problem", $stop], ["code", null], ["message", null]));
(await Activity.log("settings", "واتساب — أُوقف إرسال وصلة تطبيق التاجر: نقضت قراءةُ ميتا دليلَ الفوترة", R.m(["business_id", R.prop($connection, "business_id")])));
}
return $stop;
  }

  static refuse($business: any, $field: any, $problem: any, $meta: any = R.m(["code", null], ["message", null])): any {
$field = R.s($field); $problem = R.s($problem); 
WhatsAppLinkCheck.log("own_app_link_refused", R.prop($business, "id"), R.add($meta, R.m(["problem", $problem])));
return R.m(["ok", false], ["field", $field], ["message", WhatsAppOwnApp.say($problem)], ["connection", null], ["pending", false]);
  }

  static refuted($evidence: any, $billing: any, $waba: any = null): any {
let $facts: any, $was: any, $blocker: any; if ($waba != null) $waba = R.s($waba); 
$facts = R.at($billing, "facts");
$was = (R.at($evidence, "funding_mark") ?? null);
return ((F.blank((R.at($evidence, "reviewed_at") ?? null))) ? WhatsAppOwnApp.AWAITS_BILLING : ((($waba != null) && !R.same(R.s((R.at($evidence, "waba_id") ?? "")), $waba))) ? WhatsAppOwnApp.AWAITS_BILLING : (R.same(R.at($billing, "state"), WhatsAppOwnApp.BILLING_ABAAD)) ? WhatsAppOwnApp.BILLED_TO_ABAAD : ((($blocker = WhatsAppOwnApp.blocker($facts)) != null)) ? $blocker : (((F.filled($was) && F.filled(R.at($facts, "funding_mark"))) && !R.same($was, R.at($facts, "funding_mark")))) ? WhatsAppOwnApp.FUNDING_CHANGED : null);
  }

  static async relation($waba: any, $token: any, $phone: any, $appId: any, $secret: any): Promise<any> {
let $inspect: any, $messaging: any, $numbers: any, $has: any, $phoneIn: any, $sends: any, $reach: any, $others: any, $other: any, $list: any; $waba = R.s($waba); $token = R.s($token); $phone = R.s($phone); if ($appId != null) $appId = R.s($appId); if ($secret != null) $secret = R.s($secret); 
$inspect = ((F.filled($appId) && F.filled($secret)) ? (await WhatsAppEmbeddedSignup.inspect($token, $appId, $secret)) : null);
$messaging = (((($inspect != null) && R.t(R.at($inspect, "ok"))) && !R.same(R.at($inspect, "messaging_waba_ids"), R.l())) ? R.at($inspect, "messaging_waba_ids") : null);
$numbers = (await WhatsAppEmbeddedSignup.phoneNumbers($waba, $token));
$has = (($list: any): any => R.call(F.collect($list), "contains", [(($n: any): any => R.same(R.s((R.at($n, "id") ?? "")), $phone))]));
$phoneIn = (R.t(R.at($numbers, "ok")) ? $has(R.at($numbers, "numbers")) : null);
$sends = (($messaging == null) ? null : F.in_array($waba, $messaging, true));
$reach = null;
$others = (($messaging == null) ? R.l() : F.array_values(F.array_diff($messaging, R.l($waba))));
if (((($sends === true) && ($phoneIn === true)) && (F.count($others) <= 20))) {
$reach = 1;
L4: for (const [, v4] of R.each($others)) {
$other = v4;
$list = (await WhatsAppEmbeddedSignup.phoneNumbers($other, $token));
if (!R.t(R.at($list, "ok"))) {
$reach = null;
break L4;
}
$reach = R.add($reach, (R.t($has(R.at($list, "numbers"))) ? 1 : 0));
}
}
return R.m(["token_sends", $sends], ["phone_in_account", $phoneIn], ["reach", R.cp($reach)]);
  }

  static async reviewView($connection: any): Promise<any> {
let $facts: any, $evidence: any, $blocker: any; 
$facts = R.arr((R.at(R.arr(R.prop($connection, "metadata")), "billing_facts") ?? R.l()));
$evidence = R.arr(R.prop($connection, "billing_evidence"));
$blocker = (R.same($facts, R.l()) ? null : WhatsAppOwnApp.blocker($facts));
return R.m(["own_app", WhatsAppOwnApp.is($connection)], ["waba_id", (F.filled(R.prop($connection, "waba_id")) ? R.s(R.prop($connection, "waba_id")) : null)], ["stages", (await WhatsAppOwnApp.stages($connection))], ["billing_state", R.prop($connection, "billing_state")], ["billing_owner", R.prop($connection, "billing_owner_name")], ["awaits_billing", WhatsAppOwnApp.awaitsBilling($connection)], ["may_confirm", WhatsAppOwnApp.mayConfirm($connection)], ["facts", (R.same($facts, R.l()) ? null : R.m(["ownership", (R.at($facts, "ownership") ?? null)], ["funding", (R.at($facts, "funding") ?? null)], ["abaad_access", (R.at($facts, "abaad_access") ?? null)], ["partner_owned", R.t((R.at($facts, "partner_owned") ?? false))], ["token_sends", (R.at($facts, "token_sends") ?? null)], ["phone_in_account", (R.at($facts, "phone_in_account") ?? null)], ["reach", (R.at($facts, "reach") ?? null)], ["read_at", (F.filled((R.at($facts, "read_at") ?? null)) ? R.call(Carbon.parse(R.at($facts, "read_at")), "format", ["Y-m-d H:i"]) : null)]))], ["blocker", (($blocker == null) ? null : WhatsAppOwnApp.sayFor($blocker, (F.filled(R.prop($connection, "waba_id")) ? R.s(R.prop($connection, "waba_id")) : null)))], ["stopped", (((R.t(WhatsAppOwnApp.is($connection)) && R.same(R.prop($connection, "last_error_code"), WhatsAppOwnApp.AWAITS_BILLING)) && F.filled(R.prop($connection, "last_error_message"))) ? R.s(R.prop($connection, "last_error_message")) : null)], ["evidence", ((R.same(R.prop($connection, "billing_state"), WhatsAppOwnApp.BILLING_CONFIRMED) && !R.same($evidence, R.l())) ? R.m(["kind", F.__((R.at(WhatsAppOwnApp.EVIDENCE, (R.at($evidence, "kind") ?? "")) ?? R.s((R.at($evidence, "kind") ?? ""))))], ["reference", (R.at($evidence, "reference") ?? null)], ["reviewed_by", (R.at($evidence, "reviewed_by") ?? null)], ["reviewed_at", (F.filled((R.at($evidence, "reviewed_at") ?? null)) ? R.call(Carbon.parse(R.at($evidence, "reviewed_at")), "format", ["Y-m-d H:i"]) : null)]) : null)], ["names_account", WhatsAppOwnApp.namesAccount()], ["kinds", R.call(R.call(R.call(F.collect(WhatsAppOwnApp.EVIDENCE), "map", [(($label: any, $key: any): any => { $label = R.s($label); $key = R.s($key); return R.m(["key", $key], ["label", F.__($label)]) })]), "values", []), "all", [])]);
  }

  static say($problem: any): any {
let _t1: any; $problem = R.s($problem); 
return (_t1 = $problem, (R.same(_t1, WhatsAppOwnApp.ABAAD_APP)) ? F.__("هذا معرّف تطبيق أبعاد — اربط بتطبيقك أنت على Meta، فالرقم والحساب والفوترة لك.") : (R.same(_t1, WhatsAppOwnApp.OTHER_APP)) ? F.__("الرمز صادرٌ من تطبيقٍ غير الذي كتبت معرّفه — أنشئ الرمز من تطبيقك نفسه.") : (R.same(_t1, WhatsAppOwnApp.APP_UNREADABLE)) ? F.__("تعذّر التحقّق من الرمز بمعرّف تطبيقك وسرّه — تأكّد من App ID وApp Secret، ومن أنّ الرمز صادرٌ من هذا التطبيق ولم يُسحب.") : (R.same(_t1, WhatsAppOwnApp.TOKEN_EXPIRES)) ? F.__("هذا رمزٌ مؤقّت ينتهي — أنشئ رمز «مستخدم نظام» لا ينتهي من إعدادات حسابك في Meta.") : (R.same(_t1, WhatsAppOwnApp.BILLED_TO_ABAAD)) ? F.__("هذا الحساب تُحتسب رسائله على أبعاد لا عليك — اربط حساب واتساب للأعمال الذي يملكه نشاطك ووسيلة دفعه.") : (R.same(_t1, WhatsAppOwnApp.ON_PHONE_APP)) ? F.__("هذا الرقم يعمل على تطبيق واتساب للأعمال في الهاتف. الربط بتطبيقك يحتاج رقمًا ليس على تطبيق الهاتف — والتعايش لا تتيحه ميتا إلّا عبر شريكٍ تقنيّ.") : (R.same(_t1, WhatsAppOwnApp.AWAITS_BILLING)) ? F.__("لم يُراجَع بعدُ دليلٌ من ميتا على أنّ رسائل هذا الحساب تُحتسب على التاجر.") : (R.same(_t1, WhatsAppOwnApp.NO_PAYMENT_METHOD)) ? F.__("ميتا تقول إنّ هذا الحساب بلا وسيلة دفع — تُضاف من «الفوترة والمدفوعات» في حساب أعمال التاجر ثمّ يُراجَع الدليل.") : (R.same(_t1, WhatsAppOwnApp.SHARED_WITH_ABAAD)) ? F.__("هذا الحساب مشارَكٌ مع نشاط أبعاد عند ميتا — تُزال المشاركة أوّلًا، فحسابُ التاجر لا يُشارَك مع أبعاد.") : (R.same(_t1, WhatsAppOwnApp.PARTNER_OWNED)) ? F.__("هذا الحساب يملكه شريكٌ نيابةً عن التاجر — قد يدفع عنه الشريك. يُربط حسابٌ يملكه نشاط التاجر نفسه.") : (R.same(_t1, WhatsAppOwnApp.AMBIGUOUS_ACCOUNT)) ? F.__("لا يُعرف بأمان على أيّ حساب رسائل تُحتسب رسائل هذا الرقم — رمزك يصل على الرقم أكثر من حساب، ولا يُسمّى الحساب في الرسالة على إصدار الواجهة الحاليّ. لا تخرج رسالة حتى يُحسم.") : (R.same(_t1, WhatsAppOwnApp.ACCOUNT_UNBOUND)) ? F.__("رمزك لم يعد يُرسل من حساب الرسائل هذا، أو الرقم لم يعد فيه — راجع صلاحيّات «مستخدم النظام» في حسابك ثمّ أعد الربط.") : (R.same(_t1, WhatsAppOwnApp.ACCOUNT_TAKEN)) ? F.__("حساب الرسائل هذا مربوطٌ لمتجرٍ آخر عندنا — لكلّ متجرٍ حسابُ رسائله ووسيلةُ دفعه. اربط حساب الرسائل الذي يملكه نشاطك.") : (R.same(_t1, WhatsAppOwnApp.FUNDING_CHANGED)) ? F.__("تبدّلت وسيلة الدفع على هذا الحساب بعد مراجعة دليله — يُراجَع دليلٌ جديد قبل أن يعود الإرسال.") : (R.same(_t1, WhatsAppOwnApp.EVIDENCE_OTHER_ACCOUNT)) ? F.__("الدليل ليس لحساب الرسائل المربوط — طابِق معرّف الحساب في صفحة ميتا لا اسم النشاط.") : WhatsAppLinkCheck.say($problem));
  }

  static sayFor($problem: any, $waba: any, $seen: any = null): any {
let $why: any; $problem = R.s($problem); if ($waba != null) $waba = R.s($waba); if ($seen != null) $seen = R.s($seen); 
$why = WhatsAppOwnApp.say($problem);
if (R.same($problem, WhatsAppOwnApp.EVIDENCE_OTHER_ACCOUNT)) {
return ((R.s($why) + " ") + R.s(F.__("المربوط: :linked — والمكتوب من الدليل: :seen.", R.m(["linked", (F.filled($waba) ? $waba : "—")], ["seen", (F.filled($seen) ? $seen : "—")]))));
}
return (F.filled($waba) ? F.__("حساب الرسائل :waba — :why", R.m(["waba", $waba], ["why", $why])) : $why);
  }

  static async sendAccount($connection: any, $free: any = false): Promise<any> {
let $reviewed: any, $reach: any; 
if (!R.t(WhatsAppOwnApp.is($connection))) {
return (await WhatsAppBillingLock.sendAccount($connection, $free));
}
$reviewed = R.s((R.at(R.arr(R.prop($connection, "billing_evidence")), "waba_id") ?? ""));
if (((!R.t(WhatsAppOwnApp.billed($connection)) || F.blank(R.prop($connection, "waba_id"))) || !R.same($reviewed, R.s(R.prop($connection, "waba_id"))))) {
return R.m(["account", null], ["problem", WhatsAppOwnApp.AWAITS_BILLING]);
}
if (R.t(WhatsAppOwnApp.namesAccount())) {
return R.m(["account", R.s(R.prop($connection, "waba_id"))], ["problem", null]);
}
$reach = (R.at(R.arr((R.at(R.arr(R.prop($connection, "metadata")), "billing_facts") ?? R.l())), "reach") ?? null);
return (($reach === 1) ? R.m(["account", null], ["problem", null]) : R.m(["account", null], ["problem", WhatsAppOwnApp.AMBIGUOUS_ACCOUNT]));
  }

  static async stages($connection: any): Promise<any> {
let $facts: any, $funding: any, $waba: any, $own: any, _t1: any, $responsibility: any, $blocker: any, $account: any, $reason: any, _t2: any; 
$facts = R.arr((R.at(R.arr(R.prop($connection, "metadata")), "billing_facts") ?? R.l()));
$funding = (R.at($facts, "funding") ?? null);
$waba = (F.filled(R.prop($connection, "waba_id")) ? R.s(R.prop($connection, "waba_id")) : null);
$own = WhatsAppOwnApp.is($connection);
$responsibility = (_t1 = R.prop($connection, "billing_state"), (R.same(_t1, WhatsAppOwnApp.BILLING_CONFIRMED)) ? "confirmed" : (R.same(_t1, WhatsAppOwnApp.BILLING_ABAAD)) ? "abaad" : "unproven");
$blocker = (R.same($facts, R.l()) ? null : WhatsAppOwnApp.blocker($facts));
$account = (R.t($own) ? R.at((await WhatsAppOwnApp.sendAccount($connection)), "problem") : null);
$reason = (((R.t($own) && ($responsibility === "abaad"))) ? WhatsAppOwnApp.sayFor(WhatsAppOwnApp.BILLED_TO_ABAAD, $waba) : (((R.t($own) && ($responsibility !== "confirmed")) && ($blocker != null))) ? WhatsAppOwnApp.sayFor($blocker, $waba) : (((R.t($own) && ($responsibility !== "confirmed")) && ($funding === "present"))) ? F.__("على الحساب :waba وسيلة دفع، ولم يُراجَع بعدُ دليلٌ من ميتا على أنّ رسومه على التاجر لا على أبعاد.", R.m(["waba", ($waba ?? "—")])) : ((R.t($own) && ($responsibility !== "confirmed"))) ? WhatsAppOwnApp.sayFor(WhatsAppOwnApp.AWAITS_BILLING, $waba) : (($account != null)) ? WhatsAppOwnApp.sayFor($account, $waba) : (!R.t((await R.call($connection, "isUsable", [])))) ? F.__("الربط غير نشط بعد.") : null);
return R.m(["payment_method", (_t2 = $funding, (_t2 === "present") ? "present" : (_t2 === "absent") ? "absent" : "unknown")], ["responsibility", $responsibility], ["sending", (($reason == null) ? "allowed" : "blocked")], ["sending_reason", $reason]);
  }

  static async view($connection: any, $mayManage: any, $businessId: any = null): Promise<any> {
let $mine: any, _t1: any; $mayManage = R.t($mayManage); if ($businessId != null) $businessId = R.int($businessId); 
$mine = WhatsAppOwnApp.holds($connection);
return R.m(["enabled", (R.t((await WhatsAppOwnApp.enabledFor(($businessId ?? ((R.prop($connection, "business_id") != null) ? R.int(R.prop($connection, "business_id")) : null))))) || R.t($mine))], ["connection", (R.t($mine) ? R.m(["app_id", R.prop($connection, "token_app_id")], ["waba_id", R.prop($connection, "waba_id")], ["phone_number_id", R.prop($connection, "phone_number_id")], ["callback_url", WhatsAppOwnApp.callbackUrl($connection)], ["verify_token", (R.t($mayManage) ? R.prop($connection, "webhook_verify_token") : null)], ["webhook_verified_at", R.call(R.prop($connection, "webhook_verified_at"), "format", ["Y-m-d H:i"], true)], ["last_webhook_at", R.call(R.prop($connection, "last_webhook_at"), "format", ["Y-m-d H:i"], true)], ["app_webhook", (R.at(R.arr(R.prop($connection, "metadata")), "app_webhook") ?? null)], ["billing", R.m(["state", R.prop($connection, "billing_state")], ["owner", R.prop($connection, "billing_owner_name")], ["checked_at", R.call(R.prop($connection, "billing_checked_at"), "format", ["Y-m-d H:i"], true)], ["reviewed_at", (R.t(WhatsAppOwnApp.billed($connection)) ? (R.t(_t1 = F.substr(R.s((R.at(R.arr(R.prop($connection, "billing_evidence")), "reviewed_at") ?? "")), 0, 10)) ? _t1 : null) : null)], ["evidence", F.array_values(F.array_map((($label: any): any => { $label = R.s($label); return F.__($label) }), WhatsAppOwnApp.EVIDENCE))], ["stopped", ((R.same(R.prop($connection, "last_error_code"), WhatsAppOwnApp.AWAITS_BILLING) && F.filled(R.prop($connection, "last_error_message"))) ? R.s(R.prop($connection, "last_error_message")) : null)])]) : null)]);
  }
}
R.register(WhatsAppOwnApp)

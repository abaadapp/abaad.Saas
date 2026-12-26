// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppOnboarding } from './WhatsAppOnboarding.js'
import { WhatsAppClientLink } from './WhatsAppClientLink.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { Activity } from './Activity.js'
import { Business } from './Business.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppSender } from './WhatsAppSender.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppEmbeddedSignup } from './WhatsAppEmbeddedSignup.js'
import { Tenancy } from './Tenancy.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { R, F, Cache, Str, DB } from '../../runtime/index.js'

export class WhatsAppClientLinks {
  static fqcn = "App\\Support\\WhatsAppClientLinks"
  static get MISSING(): any { return R.once(this, 'MISSING', () => "missing") }
  static get OPEN(): any { return R.once(this, 'OPEN', () => "open") }
  static get PIN_HOURS(): any { return R.once(this, 'PIN_HOURS', () => 24) }
  static get TOKEN_LENGTH(): any { return R.once(this, 'TOKEN_LENGTH', () => 40) }
  static get HOURS(): any { return R.once(this, 'HOURS', () => 72) }
  static get PREVIEW_AGENTS(): any { return R.once(this, 'PREVIEW_AGENTS', () => "/whatsapp|facebookexternalhit|facebot|telegrambot|twitterbot|slackbot|discordbot|linkedinbot|skypeuripreview/i") }
  static get CLOSED(): any { return R.once(this, 'CLOSED', () => "closed") }
  static get BELL_DAYS(): any { return R.once(this, 'BELL_DAYS', () => 7) }
  static get LABELS(): any { return R.once(this, 'LABELS', () => R.m([WhatsAppClientLinks.OPEN, "ينتظر العميل"], [WhatsAppClientLinks.USED, "رُبط الرقم"], [WhatsAppClientLinks.EXPIRED, "انتهت مدّته"], [WhatsAppClientLinks.REVOKED, "أُلغي"], [WhatsAppClientLinks.EXHAUSTED, "استُنفدت محاولاته"])) }
  static get USED(): any { return R.once(this, 'USED', () => "used") }
  static get EXPIRED(): any { return R.once(this, 'EXPIRED', () => "expired") }
  static get REVOKED(): any { return R.once(this, 'REVOKED', () => "revoked") }
  static get EXHAUSTED(): any { return R.once(this, 'EXHAUSTED', () => "exhausted") }
  static get MAX_ATTEMPTS(): any { return R.once(this, 'MAX_ATTEMPTS', () => 10) }

  static async awaitsPin($link: any): Promise<any> {
let $connection: any; 
if (((R.prop($link, "connected_at") == null) || R.t(R.call(R.call(R.call(R.prop($link, "connected_at"), "copy", []), "addHours", [WhatsAppClientLinks.PIN_HOURS]), "isPast", [])))) {
return false;
}
$connection = (R.t(R.prop($link, "whatsapp_connection_id")) ? (await R.call(R.call(WhatsAppConnection.query(), "forBusiness", [R.int(R.prop($link, "business_id"))]), "find", [R.prop($link, "whatsapp_connection_id")])) : null);
return (($connection != null) && R.t(WhatsAppOnboarding.awaitsRegistration($connection)));
  }

  static async close($businessId: any, $by: any): Promise<any> {
$businessId = R.int($businessId); $by = R.s($by); 
return (await R.call(R.call(R.call(R.call(WhatsAppClientLink.query().where("business_id", $businessId), "whereNull", ["connected_at"]), "whereNull", ["revoked_at"]), "where", ["expires_at", ">", F.now()]), "update", [R.m(["revoked_at", F.now()], ["revoked_by_name", F.mb_substr($by, 0, 120)], ["updated_at", F.now()])]));
  }

  static async connect($link: any, $code: any, $wabaId: any, $phoneId: any, $type: any, $ip: any): Promise<any> {
let $lock: any, $entitled: any, $result: any, $connection: any, _t1: any, _t2: any; $code = R.s($code); if ($wabaId != null) $wabaId = R.s($wabaId); if ($phoneId != null) $phoneId = R.s($phoneId); $type = R.s($type); if ($ip != null) $ip = R.s($ip); 
$lock = Cache.lock(("whatsapp-client-link:" + R.s(R.prop($link, "business_id"))), 120);
if (!R.t((await R.call($lock, "get", [])))) {
return WhatsAppClientLinks.no("code", F.__("يجري ربطٌ آخر لهذا المتجر الآن — انتظر دقيقة ثمّ أعد المحاولة."));
}
try {
$link = (await R.call(WhatsAppClientLink.query().with("business"), "find", [R.prop($link, "id")]));
if ((($link == null) || !R.same((await WhatsAppClientLinks.pageState($link)), WhatsAppClientLinks.OPEN))) {
return WhatsAppClientLinks.no("code", F.__("لم يعد هذا الرابط يعمل — اطلب من فريق أبعاد رابطًا جديدًا."));
}
if ((R.same($type, WhatsAppOnboarding.COEXISTENCE) && !R.t((await WhatsAppOnboarding.coexistenceOpen())))) {
return WhatsAppClientLinks.no("code", F.__("ربط رقمٍ على تطبيق واتساب للأعمال (التعايش) غير متاحٍ بعد — اختر «رقم Cloud API مستقل»."));
}
$entitled = (R.same($type, WhatsAppOnboarding.COEXISTENCE) ? (await WhatsAppFeature.businessAppPurchased((await R.prop($link, "business")))) : (await WhatsAppFeature.apiPurchased((await R.prop($link, "business")))));
if (!R.t($entitled)) {
return WhatsAppClientLinks.no("code", F.__("هذا النوع من الربط إضافةٌ مدفوعةٌ مستقلّة ليست في اشتراك المتجر — تواصل مع فريق أبعاد."));
}
(await R.call($link, "increment", ["attempts"]));
$result = (await WhatsAppOnboarding.connect((await R.prop($link, "business")), null, $code, $wabaId, $phoneId, $type));
if (!R.t(R.at($result, "ok"))) {
(await R.call($link, "update", [R.m(["last_problem", F.mb_substr(R.s(R.at($result, "message")), 0, 255)])]));
return WhatsAppClientLinks.no(R.s(R.at($result, "field")), R.s(R.at($result, "message")));
}
$connection = R.at($result, "connection");
if (F.blank(R.prop($connection, "phone_number_id"))) {
(await R.call($link, "update", [R.m(["last_problem", F.mb_substr(R.s(R.at($result, "message")), 0, 255)])]));
return R.m(["ok", true], ["field", ""], ["message", F.__("تمّ التفويض، وحسابك لم يُظهر رقمًا بعد. انتظر دقائق ثمّ اضغط زرّ الربط مرّةً أخرى.")], ["pending", true]);
}
(await R.call($link, "update", [R.m(["connected_at", F.now()], ["whatsapp_connection_id", R.prop($connection, "id")], ["connected_phone", F.mb_substr(R.s((R.t(_t1 = R.prop($connection, "display_phone_number")) ? _t1 : R.prop($connection, "phone_number_id"))), 0, 40)], ["connected_ip", $ip], ["last_problem", null])]));
(await Activity.log("settings", ((("واتساب — رُبط رقم المتجر (" + R.s(R.prop($link, "connected_phone"))) + ") من الرابط الذي أرسله ") + R.s((R.t(_t2 = R.prop($link, "created_by_name")) ? _t2 : "فريق أبعاد"))), R.m(["business_id", R.prop($link, "business_id")])));
return R.m(["ok", true], ["field", ""], ["message", R.s(R.at($result, "message"))], ["pending", R.t(R.at($result, "pending"))]);
} finally {
(await R.call($lock, "release", []));
}
  }

  static async create($business: any, $staff: any): Promise<any> {

return (await DB.transaction((($business$0: any): any => (async () => { let $why: any, $token: any, $link: any; let $business: any = R.cp($business$0); $business = (await R.call(R.call(Business.query().whereKey(R.prop($business, "id")), "lockForUpdate", []), "firstOrFail", []));
if (R.t(($why = (await WhatsAppClientLinks.refusal($business))))) {
return R.m(["ok", false], ["message", $why], ["link", null], ["url", null]);
}
(await WhatsAppClientLinks.close(R.int(R.prop($business, "id")), R.s(R.prop($staff, "name"))));
$token = Str.random(WhatsAppClientLinks.TOKEN_LENGTH);
$link = (await WhatsAppClientLink.query().create(R.m(["business_id", R.prop($business, "id")], ["token_hash", WhatsAppClientLinks.hash($token)], ["created_by", R.prop($staff, "id")], ["created_by_name", F.mb_substr(R.s(R.prop($staff, "name")), 0, 120)], ["expires_at", R.call(F.now(), "addHours", [WhatsAppClientLinks.HOURS])])));
(await Activity.log("settings", ((("واتساب — أنشأ رابط ربطٍ لصاحب «" + R.s(R.prop($business, "name"))) + "» صالحًا حتى ") + R.s(WhatsAppClientLinks.stamp(R.prop($link, "expires_at")))), R.m(["business_id", R.prop($business, "id")])));
return R.m(["ok", true], ["message", null], ["link", $link], ["url", F.route("clientLink.open", $token)]); }))(R.cp($business))));
  }

  static async find($token: any): Promise<any> {
$token = R.s($token); 
return (await R.call(WhatsAppClientLink.query().where("token_hash", WhatsAppClientLinks.hash($token)), "first", []));
  }

  static hash($token: any): any {
$token = R.s($token); 
return F.hash("sha256", $token);
  }

  static async kindRefusal($business: any, $existing: any): Promise<any> {

if (R.t(WhatsAppOwnApp.is($existing))) {
return F.__("هذا المتجر ربط رقمه بتطبيقه على Meta — لا يُربط برابط.");
}
if (R.t(WhatsAppOnboarding.awaitsRegistration($existing))) {
return F.__("رقم المتجر رُبط وينتظر رمز التفعيل — يكتبه صاحبه من صفحة واتساب في حسابه.");
}
if ((R.t(R.call($existing, "isConnected", [], true)) && !R.t((await WhatsAppSender.needsRelink($business, $existing))))) {
return (((await WhatsAppBillingLock.stop($existing)) == null) ? F.__("رقم المتجر مربوط ويعمل — لا يبدّله رابط. إن أراد رقمًا آخر فليفصله من حسابه أوّلًا.") : F.__("رقم المتجر مربوط وينتظر إثبات جهة رسومه — لا يبدّله رابط. إن أراد رقمًا آخر فليفصله من حسابه أوّلًا."));
}
return null;
  }

  static async message($link: any, $url: any): Promise<any> {
$url = R.s($url); 
return F.implode("\n", R.l(F.__("مرحبًا،"), F.__("هذا رابط ربط واتساب متجر «:shop» بنظام أبعاد:", R.m(["shop", R.s(R.prop((await R.prop($link, "business")), "name"))])), $url, F.__("افتحه وسجّل الدخول بحساب فيسبوك نشاطك. يعمل مرّة واحدة، وينتهي في :date.", R.m(["date", R.s(WhatsAppClientLinks.stamp(R.prop($link, "expires_at")))])), F.__("لا نطلب منك كلمة مرور، فلا ترسلها لأحد.")));
  }

  static no($field: any, $message: any): any {
$field = R.s($field); $message = R.s($message); 
return R.m(["ok", false], ["field", $field], ["message", $message], ["pending", false]);
  }

  static async opened($link: any, $agent: any): Promise<any> {
if ($agent != null) $agent = R.s($agent); 
if (((R.prop($link, "opened_at") != null) || R.t(F.preg_match(WhatsAppClientLinks.PREVIEW_AGENTS, R.s($agent))))) {
return null;
}
(await R.call(R.call(WhatsAppClientLink.query().whereKey(R.prop($link, "id")), "whereNull", ["opened_at"]), "update", [R.m(["opened_at", F.now()])]));
  }

  static async pageState($link: any): Promise<any> {
let $state: any; 
$state = WhatsAppClientLinks.state($link);
return ((R.same($state, WhatsAppClientLinks.OPEN) && (((await R.prop($link, "business")) == null) || ((await WhatsAppClientLinks.refusal((await R.prop($link, "business")))) != null))) ? WhatsAppClientLinks.CLOSED : $state);
  }

  static async recent($limit: any, $businessId: any = null): Promise<any> {
$limit = R.int($limit); if ($businessId != null) $businessId = R.int($businessId); 
return (await R.call(R.call(R.call(R.call(R.call(WhatsAppClientLink.query().with("business:id,name"), "when", [$businessId, (($q: any): any => R.call($q, "where", ["business_id", $businessId]))]), "where", ["connected_at", ">=", R.call(F.now(), "subDays", [WhatsAppClientLinks.BELL_DAYS])]), "orderByDesc", ["connected_at"]), "limit", [$limit]), "get", []));
  }

  static async refusal($business: any): Promise<any> {
let $kinds: any, $reasons: any, $kind: any, $reason: any; 
if (R.t((await WhatsAppOwnApp.enabledFor(R.int(R.prop($business, "id")))))) {
return F.__("الرابط يعمل بعد نقل التجّار الجدد إلى تطبيق أبعاد، أو إضافة هذا المتجر إلى متاجر التجربة — من إعدادات المنصة، تبويب واتساب.");
}
if (!R.t((await WhatsAppEmbeddedSignup.configured()))) {
return F.__("الربط بضغطة غير جاهز — أكمل إعداده من إعدادات المنصة، تبويب واتساب.");
}
if ((F.in_array(R.s(R.prop($business, "status")), R.l("معطل", "معطّل", Business.AWAITING_PAYMENT), true) || R.t((await Tenancy.locked($business))))) {
return F.__("حساب المتجر موقوف أو بانتظار السداد — لا يُربط رقمه الآن.");
}
if (!R.t((await WhatsAppFeature.canUseOwnNumber($business)))) {
return F.__("ربط رقم المتجر غير متاح له — فعّل صلاحية رقمه الخاص، أو أضف خدمته إن كانت تُباع له إضافةً.");
}
$kinds = (R.t((await WhatsAppOnboarding.coexistenceOpen())) ? R.l(WhatsAppConnection.KIND_API, WhatsAppConnection.KIND_BUSINESS_APP) : R.l(WhatsAppConnection.KIND_API));
$reasons = R.l();
L1: for (const [, v1] of R.each($kinds)) {
$kind = v1;
$reason = (await WhatsAppClientLinks.kindRefusal($business, (await WhatsAppConnections.forBusinessKind(R.int(R.prop($business, "id")), $kind))));
if (($reason == null)) {
return null;
}
$reasons = R.put($reasons, [R.NEXT], R.cp($reason));
}
return R.at($reasons, 0);
  }

  static async register($link: any, $pin: any): Promise<any> {
$pin = R.s($pin); 
if ((((await R.prop($link, "business")) == null) || !R.t((await WhatsAppClientLinks.awaitsPin($link))))) {
return R.m(["ok", false], ["message", F.__("لا رقم ينتظر التفعيل من هذه الصفحة — فعّله من حساب متجرك في أبعاد.")]);
}
return (await WhatsAppOnboarding.register((await R.prop($link, "business")), $pin));
  }

  static async revoke($business: any, $staff: any): Promise<any> {
let $closed: any; 
$closed = (await DB.transaction((async () => { (await R.call(R.call(Business.query().whereKey(R.prop($business, "id")), "lockForUpdate", []), "first", []));
return (await WhatsAppClientLinks.close(R.int(R.prop($business, "id")), R.s(R.prop($staff, "name")))); })));
if ((R.cmp($closed, 0) > 0)) {
(await Activity.log("settings", (("واتساب — ألغى رابط الربط المرسل لصاحب «" + R.s(R.prop($business, "name"))) + "»"), R.m(["business_id", R.prop($business, "id")])));
}
return (R.cmp($closed, 0) > 0);
  }

  static stamp($at: any): any {

return R.call(R.call(R.call($at, "copy", [], true), "timezone", [F.config("app.timezone")], true), "format", ["Y-m-d H:i"], true);
  }

  static state($link: any): any {

return (((R.prop($link, "connected_at") != null)) ? WhatsAppClientLinks.USED : ((R.prop($link, "revoked_at") != null)) ? WhatsAppClientLinks.REVOKED : (R.t(R.call(R.prop($link, "expires_at"), "isPast", []))) ? WhatsAppClientLinks.EXPIRED : ((R.cmp(R.prop($link, "attempts"), WhatsAppClientLinks.MAX_ATTEMPTS) >= 0)) ? WhatsAppClientLinks.EXHAUSTED : WhatsAppClientLinks.OPEN);
  }

  static async view($business: any): Promise<any> {
let $link: any, $why: any, $state: any; 
$link = (await R.call(R.call(WhatsAppClientLink.query().where("business_id", R.prop($business, "id")), "orderByDesc", ["id"]), "first", []));
$why = (await WhatsAppClientLinks.refusal($business));
$state = (R.t($link) ? WhatsAppClientLinks.state($link) : null);
return R.m(["can", ($why == null)], ["why", $why], ["hours", WhatsAppClientLinks.HOURS], ["link", (R.t($link) ? R.m(["state", $state], ["label", F.__((R.at(WhatsAppClientLinks.LABELS, $state) ?? $state))], ["created_by", R.prop($link, "created_by_name")], ["created_at", WhatsAppClientLinks.stamp(R.prop($link, "created_at"))], ["expires_at", WhatsAppClientLinks.stamp(R.prop($link, "expires_at"))], ["opened_at", WhatsAppClientLinks.stamp(R.prop($link, "opened_at"))], ["attempts", R.prop($link, "attempts")], ["problem", R.prop($link, "last_problem")], ["connected_at", WhatsAppClientLinks.stamp(R.prop($link, "connected_at"))], ["phone", R.prop($link, "connected_phone")]) : null)]);
  }
}
R.register(WhatsAppClientLinks)

// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (دخولُ الهاتف عند Meta): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { ChannelAutomationRun } from './ChannelAutomationRun.js'
import { InstagramPlatform } from './InstagramPlatform.js'
import { InstagramGraph } from './InstagramGraph.js'
import { InstagramConnection } from './InstagramConnection.js'
import { Activity } from './Activity.js'
import { Contention } from './Contention.js'
import { Agreement } from './Agreement.js'
import { Catalog } from './Catalog.js'
import { Entitlements } from './Entitlements.js'
import { InstagramEvent } from './InstagramEvent.js'
import { ChannelAutomations } from './ChannelAutomations.js'
import { PlanFeatures } from './PlanFeatures.js'
import { R, F, Str, Cache, DB } from '../../runtime/index.js'

export class InstagramLink {
  static fqcn = "App\\Support\\InstagramLink"
  static get SCOPES(): any { return R.once(this, 'SCOPES', () => R.l("instagram_basic", "instagram_manage_messages", "instagram_manage_comments")) }
  static get FIELDS(): any { return R.once(this, 'FIELDS', () => R.l("comments", "messages", "messaging_postbacks")) }
  static get STATE_TTL_MINUTES(): any { return R.once(this, 'STATE_TTL_MINUTES', () => 10) }
  static get FORGOTTEN(): any { return R.once(this, 'FORGOTTEN', () => "forgotten") }
  static get SEALED(): any { return R.once(this, 'SEALED', () => "sealed:") }
  static get SEALED_DAYS(): any { return R.once(this, 'SEALED_DAYS', () => 7) }

  static async answeredBefore($businessId: any, $sourceKey: any): Promise<any> {
$businessId = R.int($businessId); $sourceKey = R.s($sourceKey); 
return (await R.call(R.call(ChannelAutomationRun.query().where("business_id", $businessId), "where", ["source_key", InstagramLink.sealedKey($businessId, $sourceKey)]), "exists", []));
  }

  /** `$phone`: نطاقُ الهاتف عند Meta، فلا يخطف تطبيقُ فيسبوك صفحةَ الدخول (`resources/js/lib/metaWindow.ts`) */
  static async authorizeUrl($business: any, $user: any, $phone: boolean = false): Promise<any> {
let $state: any; 
$state = Str.random(40);
(await Cache.put(InstagramLink.stateKey($state), R.m(["business_id", R.int(R.prop($business, "id"))], ["user_id", R.int(R.prop($user, "id"))]), R.call(F.now(), "addMinutes", [InstagramLink.STATE_TTL_MINUTES])));
const $dialog = R.s(F.config("services.instagram.dialog_url"));
return ((($phone ? $dialog.replace("://www.", "://m.") : $dialog) + "?") + R.s(F.http_build_query(R.m(["client_id", InstagramPlatform.appId()], ["config_id", (await InstagramPlatform.configId())], ["redirect_uri", InstagramLink.redirectUri()], ["response_type", "code"], ["state", $state], ["prompt", "login"], ...($phone ? [["display", "touch"]] : [])))));
  }

  static async available($business: any): Promise<any> {

return (((($business != null) && R.t((await InstagramLink.entitled($business)))) && R.t((await InstagramPlatform.allows(R.int(R.prop($business, "id")))))) && R.t((await InstagramPlatform.configured())));
  }

  static async connect($business: any, $user: any, $state: any, $code: any, $error: any = null): Promise<any> {
let $claimed: any, $exchanged: any, $access: any, $debug: any, $about: any, _t1: any, $granted: any, $expires: any, $assigned: any, $accounts: any, _t2: any, $igUserId: any, $details: any, $account: any, $taken: any, $subscribed: any, $connection: any, $missing: any; if ($state != null) $state = R.s($state); if ($code != null) $code = R.s($code); if ($error != null) $error = R.s($error); 
$claimed = (F.filled($state) ? (await Cache.pull(InstagramLink.stateKey(R.s($state)))) : null);
if (((!F.is_array($claimed) || !R.same(R.at($claimed, "business_id"), R.int(R.prop($business, "id")))) || !R.same(R.at($claimed, "user_id"), R.int(R.prop($user, "id"))))) {
return InstagramLink.refused(F.__("انتهت صلاحية طلب الربط — اضغط «تسجيل الدخول عبر Instagram» من جديد."));
}
if (F.filled($error)) {
return InstagramLink.refused(F.__("لم يكتمل الربط — رُفض الإذن في إنستقرام."));
}
$code = F.preg_replace("/#_$/", "", F.trim(R.s($code)));
if (($code === "")) {
return InstagramLink.refused(F.__("لم يكتمل الربط — لم يصل رمز من إنستقرام."));
}
$exchanged = (await InstagramGraph.get("/oauth/access_token", R.m(["client_id", InstagramPlatform.appId()], ["client_secret", InstagramPlatform.appSecret()], ["redirect_uri", InstagramLink.redirectUri()], ["code", $code])));
$access = R.s((R.at(R.at($exchanged, "body"), "access_token") ?? ""));
if ((!R.t(R.at($exchanged, "ok")) || ($access === ""))) {
return InstagramLink.refused(F.__("رفض إنستقرام الربط: :why", R.m(["why", InstagramGraph.why($exchanged)])));
}
$debug = (await InstagramGraph.get("/debug_token", R.m(["input_token", $access], ["access_token", ((R.s(InstagramPlatform.appId()) + "|") + R.s(InstagramPlatform.appSecret()))])));
$about = R.arr((R.at(R.at($debug, "body"), "data") ?? R.l()));
if (((!R.t(R.at($debug, "ok")) || !R.t((R.at($about, "is_valid") ?? false))) || !R.same(R.s((R.at($about, "app_id") ?? "")), InstagramPlatform.appId()))) {
return InstagramLink.refused(F.__("رفض إنستقرام الربط: :why", R.m(["why", (R.t(_t1 = InstagramGraph.why($debug)) ? _t1 : F.__("جواب ناقص"))])));
}
$granted = InstagramLink.permissions((R.at($about, "scopes") ?? F.array_column(R.arr((R.at($about, "granular_scopes") ?? R.l())), "scope")));
$expires = ((R.int((R.at($about, "expires_at") ?? 0)) > 0) ? R.call(F.now(), "setTimestamp", [R.int(R.at($about, "expires_at"))]) : null);
$assigned = (await InstagramGraph.get("/me/assigned_instagram_accounts", R.m(["fields", "id,username"], ["access_token", $access])));
$accounts = F.array_values(R.arr((R.at(R.at($assigned, "body"), "data") ?? R.l())));
if ((R.t(R.at($assigned, "ok")) && R.same($accounts, R.l()))) {
return InstagramLink.refused(F.__("لم يصل من إنستقرام أي حساب احترافي. إن كان حسابك شخصيًا فحوّله إلى «أعمال» أو «صانع محتوى» من إعدادات إنستقرام، ثم أعد الربط واختره."));
}
if (!R.t(R.at($assigned, "ok"))) {
return InstagramLink.refused(F.__("لم نقرأ حساب إنستقرام: :why", R.m(["why", (R.t(_t2 = InstagramGraph.why($assigned)) ? _t2 : F.__("لم يُشارَك أي حساب"))])));
}
if ((F.count($accounts) > 1)) {
return InstagramLink.refused(F.__("شاركت أكثر من حساب إنستقرام — أعد الربط واختر حساب متجرك وحده."));
}
$igUserId = R.s((R.at(R.at($accounts, 0), "id") ?? ""));
if (($igUserId === "")) {
return InstagramLink.refused(F.__("لم نقرأ حساب إنستقرام: :why", R.m(["why", F.__("جواب ناقص")])));
}
$details = (await InstagramGraph.get(("/" + R.s($igUserId)), R.m(["fields", "username,name,profile_picture_url"], ["access_token", $access])));
$account = R.add((R.t(R.at($details, "ok")) ? R.at($details, "body") : R.l()), R.arr(R.at($accounts, 0)));
if (F.blank((R.at($account, "username") ?? null))) {
return InstagramLink.refused(F.__("لم نقرأ حساب إنستقرام: :why", R.m(["why", F.__("جواب ناقص")])));
}
$taken = (await R.call(R.call(R.call(InstagramConnection.query().where("ig_user_id", $igUserId), "where", ["business_id", "!=", R.prop($business, "id")]), "where", ["status", "!=", InstagramConnection.REVOKED]), "exists", []));
if (R.t($taken)) {
return InstagramLink.refused(InstagramLink.takenMessage());
}
$subscribed = (await InstagramLink.subscribe($igUserId, $access));
$connection = (await Contention.retry((async () => { let $rows: any, _t1c1: any, $mine: any, $others: any, $stub: any, $row: any; $rows = (await R.call(R.call(R.call(R.call(InstagramConnection.query().where("business_id", R.prop($business, "id")), "orWhere", ["ig_user_id", $igUserId]), "orderBy", ["id"]), "lockForUpdate", []), "get", []));
(_t1c1 = R.call($rows, "partition", [(($c: any): any => R.same(R.int(R.prop($c, "business_id")), R.int(R.prop($business, "id"))))]), $mine = R.at(_t1c1, 0), $others = R.at(_t1c1, 1), _t1c1);
if (R.t(R.call($others, "contains", [(($c: any): any => !R.same(R.prop($c, "status"), InstagramConnection.REVOKED))]))) {
return null;
}
L1: for (const [, v1] of R.each($others)) {
$stub = v1;
(await Activity.log("settings", (("إنستقرام: انتقل ربط الحساب @" + R.s(R.prop($stub, "username"))) + " بعد فصله"), R.m(["business_id", R.prop($stub, "business_id")], ["by", "النظام"])));
(await InstagramLink.forgetPeople(R.int(R.prop($stub, "business_id"))));
(await R.call($stub, "delete", []));
}
$row = ((await R.call($mine, "first", [])) ?? new InstagramConnection(R.m(["business_id", R.prop($business, "id")])));
if ((R.t(R.prop($row, "exists")) && !R.same(R.s(R.prop($row, "ig_user_id")), $igUserId))) {
(await InstagramLink.forget($row));
}
(await R.call(R.call($row, "forceFill", [R.m(["ig_user_id", $igUserId], ["ig_scoped_id", $igUserId], ["username", F.mb_substr(R.s(R.at($account, "username")), 0, 100)], ["name", (F.filled((R.at($account, "name") ?? null)) ? F.mb_substr(R.s(R.at($account, "name")), 0, 150) : null)], ["account_type", null], ["profile_picture_url", (F.filled((R.at($account, "profile_picture_url") ?? null)) ? R.s(R.at($account, "profile_picture_url")) : null)], ["access_token", $access], ["token_expires_at", $expires], ["permissions", $granted], ["subscribed_fields", R.at($subscribed, "fields")], ["status", InstagramConnection.ACTIVE], ["last_error", (R.t(R.at($subscribed, "ok")) ? null : F.mb_substr(F.__("لم يُشترك في الإشعارات: :why", R.m(["why", R.at($subscribed, "error")])), 0, 255))], ["connected_by", R.prop($user, "id")], ["connected_at", F.now()], ["refreshed_at", F.now()], ["revoked_at", null])]), "save", []));
return $row; })));
if (($connection == null)) {
return InstagramLink.refused(InstagramLink.takenMessage());
}
(await Activity.log("settings", ("إنستقرام: رُبط الحساب @" + R.s(R.prop($connection, "username"))), R.m(["subject_type", "App\\Models\\InstagramConnection"], ["subject_id", R.prop($connection, "id")])));
$missing = F.array_values(F.array_diff(InstagramLink.SCOPES, $granted));
if (!R.t(R.at($subscribed, "ok"))) {
return R.m(["ok", true], ["complete", false], ["connection", $connection], ["message", F.__("رُبط @:name — لكن لم يكتمل الاشتراك في الإشعارات، فلن يصل منه شيء بعد. أعد الربط.", R.m(["name", R.prop($connection, "username")]))]);
}
return R.m(["ok", true], ["complete", R.same($missing, R.l())], ["connection", $connection], ["message", (R.same($missing, R.l()) ? F.__("رُبط حساب إنستقرام @:name.", R.m(["name", R.prop($connection, "username")])) : F.__("رُبط @:name — لكن لم تُمنح كل الأذونات، فلن تعمل الأتمتة كلها. أعد الربط واسمح بها.", R.m(["name", R.prop($connection, "username")])))]);
  }

  static async disconnect($connection: any, $by: any = null): Promise<any> {
let _t1: any, $account: any, $token: any; void $by; 
(_t1 = R.l(R.s(R.prop($connection, "ig_user_id")), R.s(R.prop($connection, "access_token"))), $account = R.at(_t1, 0), $token = R.at(_t1, 1), _t1);
if ((R.t((await InstagramLink.release($connection, "فُصل من أبعاد"))) && ($token !== ""))) {
(await InstagramGraph.delete((("/" + R.s($account)) + "/subscribed_apps"), $token));
}
  }

  static async entitled($business: any): Promise<any> {

return (!R.t((await Agreement.strictIntegrations($business))) || R.t((await Entitlements.active($business, Catalog.INSTAGRAM))));
  }

  static async forBusiness($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await R.call(InstagramConnection.query().where("business_id", $businessId), "first", []));
  }

  static async forget($row: any): Promise<any> {

(await R.call(InstagramEvent.query().where("instagram_connection_id", R.prop($row, "id")), "delete", []));
(await InstagramLink.forgetPeople(R.int(R.prop($row, "business_id"))));
  }

  static async forgetPeople($businessId: any, $before: any = null, $sealedToo: any = true): Promise<any> {
if ($businessId != null) $businessId = R.int($businessId); $sealedToo = R.t($sealedToo); 
return (await R.call(R.call(R.call(R.call(R.call(ChannelAutomationRun.query().where("channel", ChannelAutomations.INSTAGRAM), "when", [!R.t($sealedToo), (($q: any): any => R.call($q, "where", ["recipient", "not like", (R.s(InstagramLink.SEALED) + "%")]))]), "when", [($businessId != null), (($q: any): any => R.call($q, "where", ["business_id", $businessId]))]), "when", [($before != null), (($q: any): any => R.call($q, "where", ["created_at", "<", $before]))]), "where", [(($q: any): any => R.call(R.call($q, "where", ["recipient", "!=", InstagramLink.FORGOTTEN]), "orWhereNotNull", ["message_id"]))]), "update", [R.m(["recipient", InstagramLink.FORGOTTEN], ["message_id", null], ["source_key", InstagramLink.forgottenKey()])]));
  }

  static async forgetSealed(): Promise<any> {

return (await R.call(R.call(R.call(ChannelAutomationRun.query().where("channel", ChannelAutomations.INSTAGRAM), "where", ["recipient", "like", (R.s(InstagramLink.SEALED) + "%")]), "where", ["created_at", "<", R.call(F.now(), "subDays", [InstagramLink.SEALED_DAYS])]), "update", [R.m(["recipient", InstagramLink.FORGOTTEN], ["source_key", InstagramLink.forgottenKey()])]));
  }

  static forgottenKey(): any {

return DB.raw((("case when source_key like 'ig:c:%' then 'ig:c:' else 'ig:m:' end || '" + R.s(InstagramLink.FORGOTTEN)) + ":' || id"));
  }

  static async held($business: any): Promise<any> {

return (($business != null) && R.t((await R.call(R.call(InstagramConnection.query().where("business_id", R.prop($business, "id")), "where", ["status", "!=", InstagramConnection.REVOKED]), "exists", []))));
  }

  static hmac($what: any, $businessId: any, $value: any): any {
$what = R.s($what); $businessId = R.int($businessId); $value = R.s($value); 
return F.hash_hmac("sha256", ("" + "instagram:" + R.s($what) + ":" + R.s($businessId) + ":" + R.s($value)), R.s(F.config("app.key")));
  }

  static async licensed($business: any): Promise<any> {

return (R.t((await PlanFeatures.allows($business, "integrations"))) || R.t((await Entitlements.active($business, Catalog.INSTAGRAM))));
  }

  static async needsRelink($connection: any, $error: any): Promise<any> {
$error = R.s($error); 
(await DB.transaction((async () => { let $row: any; $row = (await R.call(R.call(InstagramConnection.query().whereKey(R.prop($connection, "id")), "lockForUpdate", []), "first", []));
if ((((($row == null) || R.same(R.prop($row, "status"), InstagramConnection.REVOKED)) || !R.same(R.s(R.prop($row, "ig_user_id")), R.s(R.prop($connection, "ig_user_id")))) || !R.t(F.hash_equals(R.s(R.prop($row, "access_token")), R.s(R.prop($connection, "access_token")))))) {
return null;
}
(await R.call(R.call($row, "forceFill", [R.m(["status", InstagramConnection.NEEDS_RELINK], ["last_error", F.mb_substr((((R.s(F.__("انتهى إذن إنستقرام — أعد ربط الحساب.")) + " (") + R.s($error)) + ")"), 0, 255)])]), "save", [])); })));
  }

  static permissions($value: any): any {
let $list: any; 
$list = (F.is_array($value) ? $value : F.explode(",", R.s($value)));
return F.array_values(F.array_filter(F.array_map((($p: any): any => F.trim(R.s($p))), $list)));
  }

  static redirectUri(): any {

return F.route("admin.integrations.instagram.callback");
  }

  static refused($message: any): any {
$message = R.s($message); 
return R.m(["ok", false], ["complete", false], ["message", $message], ["connection", null]);
  }

  static async release($connection: any, $why: any): Promise<any> {
$why = R.s($why); 
return (await DB.transaction((async () => { let $row: any; $row = (await R.call(R.call(InstagramConnection.query().whereKey(R.prop($connection, "id")), "lockForUpdate", []), "first", []));
if ((($row == null) || !R.same(R.s(R.prop($row, "ig_user_id")), R.s(R.prop($connection, "ig_user_id"))))) {
return false;
}
(await R.call(InstagramEvent.query().where("instagram_connection_id", R.prop($row, "id")), "delete", []));
(await InstagramLink.seal(R.int(R.prop($row, "business_id"))));
(await InstagramLink.forgetPeople(R.int(R.prop($row, "business_id")), undefined, false));
(await InstagramLink.revoke($row, $why));
return true; })));
  }

  static async repliedBefore($automation: any, $recipient: any): Promise<any> {
$recipient = R.s($recipient); 
return (await R.call(R.call(R.call(R.call(R.call(ChannelAutomationRun.query().where("business_id", R.prop($automation, "business_id")), "where", ["automation_id", R.prop($automation, "id")]), "where", ["recipient", InstagramLink.sealedPerson(R.int(R.prop($automation, "business_id")), $recipient)]), "whereIn", ["status", R.l(ChannelAutomations.SENDING, ChannelAutomationRun.SENT)]), "where", ["created_at", ">", R.call(F.now(), "subMinutes", [F.max(1, R.int(R.prop($automation, "cooldown_minutes")))])]), "exists", []));
  }

  static async revoke($connection: any, $why: any): Promise<any> {
$why = R.s($why); 
(await R.call(R.call($connection, "forceFill", [R.m(["status", InstagramConnection.REVOKED], ["access_token", null], ["token_expires_at", null], ["subscribed_fields", R.l()], ["revoked_at", F.now()], ["last_error", null])]), "save", []));
(await Activity.log("settings", ((("إنستقرام: " + R.s($why)) + " @") + R.s(R.prop($connection, "username"))), R.m(["subject_type", "App\\Models\\InstagramConnection"], ["subject_id", R.prop($connection, "id")], ["business_id", R.prop($connection, "business_id")])));
  }

  static async seal($businessId: any): Promise<any> {
let $runs: any, _t1: any, $keys: any, $people: any, $run: any, $id: any; $businessId = R.int($businessId); 
L2: do {
$runs = (await R.call(R.call(R.call(R.call(R.call(R.call(R.call(R.call(ChannelAutomationRun.query().where("business_id", $businessId), "where", ["channel", ChannelAutomations.INSTAGRAM]), "whereIn", ["status", R.l(ChannelAutomations.SENDING, ChannelAutomationRun.SENT, ChannelAutomationRun.FAILED)]), "where", ["created_at", ">", R.call(F.now(), "subDays", [InstagramLink.SEALED_DAYS])]), "where", ["recipient", "!=", InstagramLink.FORGOTTEN]), "where", ["recipient", "not like", (R.s(InstagramLink.SEALED) + "%")]), "orderBy", ["id"]), "limit", [500]), "get", [R.l("id", "source_key", "recipient")]));
if (R.t(R.call($runs, "isEmpty", []))) {
return null;
}
(_t1 = R.l("", ""), $keys = R.at(_t1, 0), $people = R.at(_t1, 1), _t1);
L3: for (const [, v3] of R.each($runs)) {
$run = v3;
$id = R.int(R.prop($run, "id"));
$keys = R.s($keys) + ((("" + " when " + R.s($id) + " then '") + R.s(InstagramLink.sealedKey($businessId, R.s(R.prop($run, "source_key"))))) + "'");
$people = R.s($people) + ((("" + " when " + R.s($id) + " then '") + R.s(InstagramLink.sealedPerson($businessId, R.s(R.prop($run, "recipient"))))) + "'");
}
(await R.call(ChannelAutomationRun.query().whereIn("id", R.call((await R.call($runs, "pluck", ["id"])), "all", [])), "update", [R.m(["message_id", null], ["source_key", DB.raw(("" + "case id" + R.s($keys) + " end"))], ["recipient", DB.raw(("" + "case id" + R.s($people) + " end"))])]));
} while (R.t(true));
  }

  static sealedKey($businessId: any, $sourceKey: any): any {
$businessId = R.int($businessId); $sourceKey = R.s($sourceKey); 
return ((R.s((F.str_starts_with($sourceKey, "ig:c:") ? "ig:c:" : "ig:m:")) + R.s(InstagramLink.SEALED)) + R.s(InstagramLink.hmac("key", $businessId, $sourceKey)));
  }

  static sealedPerson($businessId: any, $recipient: any): any {
$businessId = R.int($businessId); $recipient = R.s($recipient); 
return (R.s(InstagramLink.SEALED) + F.substr(InstagramLink.hmac("person", $businessId, $recipient), 0, 48));
  }

  static stateKey($state: any): any {
$state = R.s($state); 
return ("instagram_oauth_state:" + R.s(F.hash("sha256", $state)));
  }

  static async still($connection: any): Promise<any> {

return (await R.call(R.call(R.call(R.call(InstagramConnection.query().whereKey(R.prop($connection, "id")), "where", ["ig_user_id", R.prop($connection, "ig_user_id")]), "where", ["status", InstagramConnection.ACTIVE]), "sharedLock", []), "exists", []));
  }

  static async subscribe($igUserId: any, $token: any): Promise<any> {
let $r: any, _t1: any; $igUserId = R.s($igUserId); $token = R.s($token); 
$r = (await InstagramGraph.form(InstagramGraph.url((("/" + R.s($igUserId)) + "/subscribed_apps")), R.m(["subscribed_fields", F.implode(",", InstagramLink.FIELDS)], ["access_token", $token])));
if ((R.t(R.at($r, "ok")) && ((R.at(R.at($r, "body"), "success") ?? false) === true))) {
return R.m(["ok", true], ["fields", InstagramLink.FIELDS], ["error", null]);
}
return R.m(["ok", false], ["fields", R.l()], ["error", (R.t(_t1 = InstagramGraph.why($r)) ? _t1 : F.__("جواب غير متوقع"))]);
  }

  static takenMessage(): any {

return F.__("حساب إنستقرام هذا مربوط بمتجر آخر في أبعاد — افصله من هناك أولًا.");
  }

  static view($c: any): any {
let $state: any; 
if (($c == null)) {
return null;
}
$state = ((R.same(R.prop($c, "status"), InstagramConnection.REVOKED)) ? "revoked" : ((R.same(R.prop($c, "status"), InstagramConnection.NEEDS_RELINK) || !R.t(R.call($c, "usable", [])))) ? "needs_relink" : "connected");
return R.m(["state", $state], ["username", R.prop($c, "username")], ["name", R.prop($c, "name")], ["account_type", R.prop($c, "account_type")], ["picture", R.prop($c, "profile_picture_url")], ["expires_at", R.call(R.prop($c, "token_expires_at"), "toIso8601String", [], true)], ["last_webhook_at", R.call(R.prop($c, "last_webhook_at"), "toIso8601String", [], true)], ["connected_at", R.call(R.prop($c, "connected_at"), "toIso8601String", [], true)], ["missing_permissions", F.array_values(F.array_diff(InstagramLink.SCOPES, R.arr((R.prop($c, "permissions") ?? R.l()))))], ["subscribed", R.same(F.array_values(F.array_intersect(InstagramLink.FIELDS, R.arr((R.prop($c, "subscribed_fields") ?? R.l())))), InstagramLink.FIELDS)], ["hears_phone", F.in_array("messages", R.arr((R.prop($c, "subscribed_fields") ?? R.l())), true)], ["error", R.prop($c, "last_error")]);
  }

  static async visible($business: any): Promise<any> {

return (R.t((await InstagramLink.available($business))) || R.t((await InstagramLink.held($business))));
  }
}
R.register(InstagramLink)

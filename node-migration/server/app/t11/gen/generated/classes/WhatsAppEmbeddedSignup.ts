// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (WhatsAppPhoneLink): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { WhatsAppMerchantLink } from './WhatsAppMerchantLink.js'
import { WhatsAppOnboarding } from './WhatsAppOnboarding.js'
import { WhatsAppPhoneLink } from './WhatsAppPhoneLink.js'
import { R, F, Http } from '../../runtime/index.js'

export class WhatsAppEmbeddedSignup {
  static fqcn = "App\\Support\\WhatsAppEmbeddedSignup"
  static get REQUIRED_SCOPES(): any { return R.once(this, 'REQUIRED_SCOPES', () => R.l("whatsapp_business_management", "whatsapp_business_messaging")) }
  static get PLATFORM_NOT_APPLICABLE(): any { return R.once(this, 'PLATFORM_NOT_APPLICABLE', () => "NOT_APPLICABLE") }
  static get PIN_MISMATCH(): any { return R.once(this, 'PIN_MISMATCH', () => "133005") }
  static get PLATFORM_SMB_APP(): any { return R.once(this, 'PLATFORM_SMB_APP', () => "SMB_APP") }

  static async appSubscription($appId: any = null, $appSecret: any = null): Promise<any> {
let $none: any, $response: any, $e: any, _t1: any, $code: any, $message: any, $data: any, $row: any, $fields: any; if ($appId != null) $appId = R.s($appId); if ($appSecret != null) $appSecret = R.s($appSecret); 
$none = R.m(["ok", false], ["callback_url", null], ["fields", R.l()], ["active", false]);
$appId ??= R.s(F.config("whatsapp.app_id"));
$appSecret ??= R.s(F.config("whatsapp.app_secret"));
if ((F.blank($appId) || F.blank($appSecret))) {
return R.add($none, R.m(["code", "not_configured"], ["message", "app id or app secret missing"]));
}
try {
$response = (await R.call(R.call(R.call(Http.withToken(((R.s($appId) + "|") + R.s($appSecret))), "timeout", [WhatsAppEmbeddedSignup.timeout()]), "acceptJson", []), "get", [(((R.s(WhatsAppEmbeddedSignup.base()) + "/") + R.s($appId)) + "/subscriptions")]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return R.add($none, R.m(["code", "network_error"], ["message", WhatsAppEmbeddedSignup.scrub(R.call($e, "getMessage", []))]));
}
}
if (!R.t(R.call($response, "successful", []))) {
(_t1 = WhatsAppEmbeddedSignup.error(R.call($response, "json", [])), $code = R.at(_t1, 0), $message = R.at(_t1, 1), _t1);
return R.add($none, R.m(["code", $code], ["message", $message]));
}
$data = R.call($response, "json", ["data"]);
if ((!F.is_array($data) || !R.t(F.array_is_list($data)))) {
return R.add($none, R.m(["code", "unreadable"], ["message", "subscriptions without a data list"]));
}
$row = (await R.call(F.collect($data), "first", [(($r: any): any => (F.is_array($r) && ((R.at($r, "object") ?? null) === "whatsapp_business_account")))]));
if (($row == null)) {
return R.m(["ok", true], ["callback_url", null], ["fields", R.l()], ["active", false], ["code", null], ["message", null]);
}
$fields = R.call(R.call(R.call(R.call(F.collect(R.arr((R.at($row, "fields") ?? R.l()))), "map", [(($f: any): any => (F.is_array($f) ? R.s((R.at($f, "name") ?? "")) : R.s($f)))]), "filter", []), "values", []), "all", []);
return R.m(["ok", true], ["callback_url", (F.filled((R.at($row, "callback_url") ?? null)) ? R.s(R.at($row, "callback_url")) : null)], ["fields", $fields], ["active", R.t((R.at($row, "active") ?? false))], ["code", null], ["message", null]);
  }

  static base(): any {

return ((F.rtrim(R.s(F.config("whatsapp.graph_url")), "/") + "/") + R.s(F.config("whatsapp.api_version")));
  }

  static async businessWabas($businessId: any, $edge: any, $token: any): Promise<any> {
let $ids: any, $url: any, $query: any, $page: any, $response: any, $row: any; $businessId = R.s($businessId); $edge = R.s($edge); $token = R.s($token); 
$ids = R.l();
$url = ((((R.s(WhatsAppEmbeddedSignup.base()) + "/") + R.s($businessId)) + "/") + R.s($edge));
$query = R.m(["fields", "id"], ["limit", 100]);
L1: for (($page = 0); ((R.cmp($page, 20) < 0) && R.t($url)); (($page = R.num($page) + 1) - 1)) {
try {
$response = (await R.call(R.call(R.call(Http.withToken($token), "timeout", [WhatsAppEmbeddedSignup.timeout()]), "acceptJson", []), "get", [$url, $query]));
} catch (err: any) {
R.fatal(err);
{
return null;
}
}
if (!R.t(R.call($response, "successful", []))) {
return null;
}
L2: for (const [, v2] of R.each(R.arr(R.call($response, "json", ["data"])))) {
$row = v2;
if (F.filled((R.at($row, "id") ?? null))) {
$ids = R.put($ids, [R.NEXT], R.s(R.at($row, "id")));
}
}
$url = R.call($response, "json", ["paging.next"]);
$query = R.l();
}
return (R.t($url) ? null : $ids);
  }

  static async configured(): Promise<any> {

return ((F.filled(F.config("whatsapp.app_id")) && F.filled(F.config("whatsapp.app_secret"))) && F.filled((await WhatsAppMerchantLink.configId())));
  }

  static error($payload: any): any {
let $error: any; 
$error = R.arr((R.at($payload, "error") ?? R.l()));
return R.l(R.s((R.at($error, "code") ?? "meta_error")), WhatsAppEmbeddedSignup.scrub(R.s((R.at($error, "message") ?? F.__("لم تقبل ميتا الطلب.")))));
  }

  /** `$redirect`: عنوانُ الرجوع لمن دخل من عنوانٍ كتبناه (الهاتف) — تطلبه Meta كما أُرسل. ونافذةُ الأداة بلا عنوان */
  static async exchange($code: any, $redirect: any = null): Promise<any> {
let $response: any, $e: any, $token: any, $seconds: any; $code = R.s($code); 
try {
$response = (await R.call(R.call(Http.timeout(WhatsAppEmbeddedSignup.timeout()), "acceptJson", []), "get", [(R.s(WhatsAppEmbeddedSignup.base()) + "/oauth/access_token"), R.m(["client_id", F.config("whatsapp.app_id")], ["client_secret", F.config("whatsapp.app_secret")], ["code", $code], ...($redirect == null ? [] : [["redirect_uri", $redirect]]))]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return WhatsAppEmbeddedSignup.no("network_error", WhatsAppEmbeddedSignup.scrub(R.call($e, "getMessage", [])));
}
}
if (!R.t(R.call($response, "successful", []))) {
return (WhatsAppEmbeddedSignup.no as any)(...R.vals(WhatsAppEmbeddedSignup.error(R.call($response, "json", []))));
}
$token = R.s((R.call($response, "json", ["access_token"]) ?? ""));
if (($token === "")) {
return WhatsAppEmbeddedSignup.no("no_token", F.__("لم تُعِد ميتا رمزًا."));
}
$seconds = R.int((R.call($response, "json", ["expires_in"]) ?? 0));
return R.m(["ok", true], ["token", $token], ["expires_at", ((R.cmp($seconds, 0) > 0) ? R.call(F.now(), "addSeconds", [$seconds]) : null)], ["code", null], ["message", null]);
  }

  static async funding($wabaId: any, $token: any): Promise<any> {
let $response: any, $id: any; $wabaId = R.s($wabaId); $token = R.s($token); 
try {
$response = (await R.call(R.call(R.call(Http.withToken($token), "timeout", [WhatsAppEmbeddedSignup.timeout()]), "acceptJson", []), "get", [((R.s(WhatsAppEmbeddedSignup.base()) + "/") + R.s($wabaId)), R.m(["fields", "primary_funding_id"])]));
} catch (err: any) {
R.fatal(err);
{
return R.m(["state", "unreadable"], ["mark", null], ["code", "network_error"]);
}
}
if (!R.t(R.call($response, "successful", []))) {
return R.m(["state", "unreadable"], ["mark", null], ["code", R.at(WhatsAppEmbeddedSignup.error(R.call($response, "json", [])), 0)]);
}
$id = R.call($response, "json", ["primary_funding_id"]);
return (F.filled($id) ? R.m(["state", "present"], ["mark", F.substr(F.hash("sha256", R.s($id)), 0, 16)], ["code", null]) : R.m(["state", "absent"], ["mark", null], ["code", null]));
  }

  static async inspect($token: any, $appId: any = null, $appSecret: any = null): Promise<any> {
let $app: any, $response: any, $e: any, _t1: any, $code: any, $message: any, $data: any, $granular: any, $scopes: any, $wabaIds: any, $messagingIds: any, $row: any, $scope: any, $id: any, $expires: any; $token = R.s($token); if ($appId != null) $appId = R.s($appId); if ($appSecret != null) $appSecret = R.s($appSecret); 
$app = ((R.s(($appId ?? F.config("whatsapp.app_id"))) + "|") + R.s(($appSecret ?? F.config("whatsapp.app_secret"))));
try {
$response = (await R.call(R.call(Http.timeout(WhatsAppEmbeddedSignup.timeout()), "acceptJson", []), "get", [(R.s(WhatsAppEmbeddedSignup.base()) + "/debug_token"), R.m(["input_token", $token], ["access_token", $app])]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return R.m(["ok", false], ["app_id", null], ["scopes", R.l()], ["waba_ids", R.l()], ["messaging_waba_ids", R.l()], ["expires_at", null], ["code", "network_error"], ["message", WhatsAppEmbeddedSignup.scrub(R.call($e, "getMessage", []))]);
}
}
if (!R.t(R.call($response, "successful", []))) {
(_t1 = WhatsAppEmbeddedSignup.error(R.call($response, "json", [])), $code = R.at(_t1, 0), $message = R.at(_t1, 1), _t1);
return R.m(["ok", false], ["app_id", null], ["scopes", R.l()], ["waba_ids", R.l()], ["messaging_waba_ids", R.l()], ["expires_at", null], ["code", $code], ["message", $message]);
}
$data = R.arr((R.call($response, "json", ["data"]) ?? R.l()));
$appId = (F.filled((R.at($data, "app_id") ?? null)) ? R.s(R.at($data, "app_id")) : null);
if (!R.t((R.at($data, "is_valid") ?? false))) {
return R.m(["ok", false], ["app_id", $appId], ["scopes", R.l()], ["waba_ids", R.l()], ["messaging_waba_ids", R.l()], ["expires_at", null], ["code", "invalid_token"], ["message", F.__("الرمز الذي أعادته ميتا غير صالح.")]);
}
$granular = R.arr((R.at($data, "granular_scopes") ?? R.l()));
$scopes = R.l();
$wabaIds = R.l();
$messagingIds = R.l();
L3: for (const [, v3] of R.each($granular)) {
$row = v3;
$scope = R.s((R.at($row, "scope") ?? ""));
if (($scope === "")) {
continue L3;
}
$scopes = R.put($scopes, [R.NEXT], R.cp($scope));
if (($scope === "whatsapp_business_management")) {
L4: for (const [, v4] of R.each(R.arr((R.at($row, "target_ids") ?? R.l())))) {
$id = v4;
$wabaIds = R.put($wabaIds, [R.NEXT], R.s($id));
}
}
if (($scope === "whatsapp_business_messaging")) {
L5: for (const [, v5] of R.each(R.arr((R.at($row, "target_ids") ?? R.l())))) {
$id = v5;
$messagingIds = R.put($messagingIds, [R.NEXT], R.s($id));
}
}
}
L6: for (const [, v6] of R.each(R.arr((R.at($data, "scopes") ?? R.l())))) {
$scope = v6;
$scopes = R.put($scopes, [R.NEXT], R.s($scope));
}
$expires = R.int((R.at($data, "expires_at") ?? 0));
return R.m(["ok", true], ["app_id", $appId], ["scopes", F.array_values(F.array_unique(R.cp($scopes)))], ["waba_ids", F.array_values(F.array_unique(R.cp($wabaIds)))], ["messaging_waba_ids", F.array_values(F.array_unique(R.cp($messagingIds)))], ["expires_at", ((R.cmp($expires, 0) > 0) ? R.call(F.now(), "setTimestamp", [$expires]) : null)], ["code", null], ["message", null]);
  }

  static async inspectNumber($phoneNumberId: any, $token: any): Promise<any> {
let $response: any, $e: any, _t1: any, $code: any, $message: any; $phoneNumberId = R.s($phoneNumberId); $token = R.s($token); 
try {
$response = (await R.call(R.call(R.call(Http.withToken($token), "timeout", [WhatsAppEmbeddedSignup.timeout()]), "acceptJson", []), "get", [((R.s(WhatsAppEmbeddedSignup.base()) + "/") + R.s($phoneNumberId)), R.m(["fields", "display_phone_number,verified_name,quality_rating,platform_type"])]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return R.m(["ok", false], ["display_phone_number", null], ["verified_name", null], ["quality_rating", null], ["code", "network_error"], ["message", WhatsAppEmbeddedSignup.scrub(R.call($e, "getMessage", []))]);
}
}
if (!R.t(R.call($response, "successful", []))) {
(_t1 = WhatsAppEmbeddedSignup.error(R.call($response, "json", [])), $code = R.at(_t1, 0), $message = R.at(_t1, 1), _t1);
return R.m(["ok", false], ["display_phone_number", null], ["verified_name", null], ["quality_rating", null], ["code", $code], ["message", $message]);
}
return R.m(["ok", true], ["display_phone_number", R.call($response, "json", ["display_phone_number"])], ["verified_name", R.call($response, "json", ["verified_name"])], ["quality_rating", R.call($response, "json", ["quality_rating"])], ["platform_type", R.call($response, "json", ["platform_type"])], ["code", null], ["message", null]);
  }

  static no($code: any, $message: any): any {
$code = R.s($code); $message = R.s($message); 
return R.m(["ok", false], ["token", null], ["expires_at", null], ["code", $code], ["message", $message]);
  }

  /**
   * أتشكو Meta من وسيلة الدفع؟ — من `health_status`، وهي مفتوحةٌ لكلّ تطبيق (و`primary_funding_id` تُردّ بـ`#10` لمن ليس «مزوّد حلول»).
   * `blocked`: قالت إنّ في الدفع مشكلة (141006). `clear`: أجابت عن الحساب ولا مشكلةَ فيه. و`unknown` لما لم يُقرأ
   */
  static async paymentHealth($phoneNumberId: any, $token: any): Promise<string> {
try {
const $r = (await R.call(R.call(R.call(Http.withToken(R.s($token)), "timeout", [WhatsAppEmbeddedSignup.timeout()]), "acceptJson", []), "get", [((R.s(WhatsAppEmbeddedSignup.base()) + "/") + R.s($phoneNumberId)), R.m(["fields", "health_status"])]));
if (!R.t(R.call($r, "successful", []))) return "unknown";
let $account = false;
for (const [, $e] of R.each(R.arr(R.call($r, "json", ["health_status.entities"])))) {
if (!F.is_array($e)) continue;
for (const [, $x] of R.each(R.arr((R.at($e, "errors") ?? R.l())))) if (R.s(R.at($x, "error_code") ?? "") === "141006") return "blocked";
if (R.s(R.at($e, "entity_type") ?? "") === "WABA" && ["AVAILABLE", "LIMITED"].includes(R.s(R.at($e, "can_send_message") ?? "").toUpperCase())) $account = true;
}
return $account ? "clear" : "unknown";
} catch (err: any) { R.fatal(err); return "unknown"; }
  }

  static async numberState($phoneNumberId: any, $token: any): Promise<any> {
let $none: any, $response: any, $e: any, _t1: any, $code: any, $message: any, $word: any, $blocked: any, $error: any, $why: any; $phoneNumberId = R.s($phoneNumberId); $token = R.s($token); 
$none = R.m(["ok", false], ["status", null], ["can_send", null], ["why", null]);
try {
$response = (await R.call(R.call(R.call(Http.withToken($token), "timeout", [WhatsAppEmbeddedSignup.timeout()]), "acceptJson", []), "get", [((R.s(WhatsAppEmbeddedSignup.base()) + "/") + R.s($phoneNumberId)), R.m(["fields", "status,health_status"])]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return R.add($none, R.m(["code", "network_error"], ["message", WhatsAppEmbeddedSignup.scrub(R.call($e, "getMessage", []))]));
}
}
if (!R.t(R.call($response, "successful", []))) {
(_t1 = WhatsAppEmbeddedSignup.error(R.call($response, "json", [])), $code = R.at(_t1, 0), $message = R.at(_t1, 1), _t1);
return R.add($none, R.m(["code", $code], ["message", $message]));
}
$word = (($v: any): any => ((F.is_string($v) && ($v !== "")) ? F.strtoupper($v) : null));
$blocked = (await R.call(F.collect(R.arr(R.call($response, "json", ["health_status.entities"]))), "first", [(($e: any): any => (F.is_array($e) && ($word((R.at($e, "can_send_message") ?? null)) === "BLOCKED")))]));
$error = R.arr((R.at(R.arr((R.at($blocked, "errors") ?? R.l())), 0) ?? R.l()));
$why = F.trim(F.implode(" ", F.array_filter(R.l((F.is_string((R.at($error, "error_description") ?? null)) ? R.at($error, "error_description") : null), (F.is_string((R.at($error, "possible_solution") ?? null)) ? R.at($error, "possible_solution") : null)))));
return R.m(["ok", true], ["status", $word(R.call($response, "json", ["status"]))], ["can_send", $word(R.call($response, "json", ["health_status.can_send_message"]))], ["why", (($why !== "") ? F.mb_substr(WhatsAppEmbeddedSignup.scrub($why), 0, 240) : null)], ["code", ((R.at($error, "error_code") != null) ? R.s(R.at($error, "error_code")) : null)], ["message", null]);
  }

  static async onBusinessApp($phoneNumberId: any, $token: any): Promise<any> {
let $response: any, $flag: any; $phoneNumberId = R.s($phoneNumberId); $token = R.s($token); 
try {
$response = (await R.call(R.call(R.call(Http.withToken($token), "timeout", [WhatsAppEmbeddedSignup.timeout()]), "acceptJson", []), "get", [((R.s(WhatsAppEmbeddedSignup.base()) + "/") + R.s($phoneNumberId)), R.m(["fields", "is_on_biz_app,platform_type"])]));
} catch (err: any) {
R.fatal(err);
{
return null;
}
}
if (!R.t(R.call($response, "successful", []))) {
return null;
}
if (R.same(R.call($response, "json", ["platform_type"]), WhatsAppEmbeddedSignup.PLATFORM_SMB_APP)) {
return true;
}
$flag = R.call($response, "json", ["is_on_biz_app"]);
return (R.t((await F.is_bool($flag))) ? $flag : null);
  }

  static async ownerBusinessId($wabaId: any, $token: any): Promise<any> {
let $response: any, $id: any; $wabaId = R.s($wabaId); $token = R.s($token); 
try {
$response = (await R.call(R.call(R.call(Http.withToken($token), "timeout", [WhatsAppEmbeddedSignup.timeout()]), "acceptJson", []), "get", [((R.s(WhatsAppEmbeddedSignup.base()) + "/") + R.s($wabaId)), R.m(["fields", "id,name,owner_business_info"])]));
} catch (err: any) {
R.fatal(err);
{
return null;
}
}
$id = R.call($response, "json", ["owner_business_info.id"]);
return (F.filled($id) ? R.s($id) : null);
  }

  static async phoneNumbers($wabaId: any, $token: any): Promise<any> {
let $response: any, $e: any, _t1: any, $code: any, $message: any; $wabaId = R.s($wabaId); $token = R.s($token); 
try {
$response = (await R.call(R.call(R.call(Http.withToken($token), "timeout", [WhatsAppEmbeddedSignup.timeout()]), "acceptJson", []), "get", [(((R.s(WhatsAppEmbeddedSignup.base()) + "/") + R.s($wabaId)) + "/phone_numbers"), R.m(["fields", "id,display_phone_number,verified_name,platform_type,code_verification_status,quality_rating"], ["limit", 50])]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return R.m(["ok", false], ["numbers", R.l()], ["code", "network_error"], ["message", WhatsAppEmbeddedSignup.scrub(R.call($e, "getMessage", []))]);
}
}
if (!R.t(R.call($response, "successful", []))) {
(_t1 = WhatsAppEmbeddedSignup.error(R.call($response, "json", [])), $code = R.at(_t1, 0), $message = R.at(_t1, 1), _t1);
return R.m(["ok", false], ["numbers", R.l()], ["code", $code], ["message", $message]);
}
return R.m(["ok", true], ["numbers", R.arr((R.call($response, "json", ["data"]) ?? R.l()))], ["code", null], ["message", null]);
  }

  static async publicConfig(): Promise<any> {

return R.m(["configured", (await WhatsAppEmbeddedSignup.configured())], ["app_id", R.s(F.config("whatsapp.app_id"))], ["config_id", (await WhatsAppMerchantLink.configId())], ["graph_version", R.s(F.config("whatsapp.api_version"))], ["feature_type", R.s(F.config("whatsapp.feature_type"))], ["session_info_version", R.s(F.config("whatsapp.session_info_version"))], ["version", F.config("whatsapp.es_version")], ["coexistence_open", (await WhatsAppOnboarding.coexistenceOpen())], ["phone_open", (await WhatsAppPhoneLink.open())]);
  }

  static async register($phoneNumberId: any, $token: any, $pin: any): Promise<any> {
let $response: any, $e: any, _t1: any, $code: any, $message: any; $phoneNumberId = R.s($phoneNumberId); $token = R.s($token); $pin = R.s($pin); 
try {
$response = (await R.call(R.call(R.call(Http.withToken($token), "timeout", [WhatsAppEmbeddedSignup.timeout()]), "acceptJson", []), "post", [(((R.s(WhatsAppEmbeddedSignup.base()) + "/") + R.s($phoneNumberId)) + "/register"), R.m(["messaging_product", "whatsapp"], ["pin", $pin])]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return R.m(["ok", false], ["code", "network_error"], ["message", WhatsAppEmbeddedSignup.scrub(R.call($e, "getMessage", []))]);
}
}
if ((!R.t(R.call($response, "successful", [])) || (R.call($response, "json", ["success"]) !== true))) {
(_t1 = WhatsAppEmbeddedSignup.error(R.call($response, "json", [])), $code = R.at(_t1, 0), $message = R.at(_t1, 1), _t1);
return R.m(["ok", false], ["code", $code], ["message", $message]);
}
return R.m(["ok", true], ["code", null], ["message", null]);
  }

  static async routingRoles($phoneNumberId: any, $token: any): Promise<any> {
let $none: any, $response: any, $e: any, _t1: any, $code: any, $message: any, $roles: any; $phoneNumberId = R.s($phoneNumberId); $token = R.s($token); 
$none = R.m(["enabled", null], ["roles", R.l()], ["standby", false]);
try {
$response = (await R.call(R.call(R.call(Http.withToken($token), "timeout", [WhatsAppEmbeddedSignup.timeout()]), "acceptJson", []), "get", [(((R.s(WhatsAppEmbeddedSignup.base()) + "/") + R.s($phoneNumberId)) + "/routing_roles")]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return R.add(R.add(R.m(["ok", false]), $none), R.m(["code", "network_error"], ["message", WhatsAppEmbeddedSignup.scrub(R.call($e, "getMessage", []))]));
}
}
if (!R.t(R.call($response, "successful", []))) {
(_t1 = WhatsAppEmbeddedSignup.error(R.call($response, "json", [])), $code = R.at(_t1, 0), $message = R.at(_t1, 1), _t1);
if ((($code === "100") && F.str_contains(F.mb_strtolower($message), "not enabled"))) {
return R.m(["ok", true], ["enabled", false], ["roles", R.l()], ["standby", false], ["code", null], ["message", null]);
}
return R.add(R.add(R.m(["ok", false]), $none), R.m(["code", $code], ["message", $message]));
}
$roles = R.call($response, "json", ["roles"]);
if ((!F.is_array($roles) || !R.t(F.array_is_list($roles)))) {
return R.add(R.add(R.m(["ok", false]), $none), R.m(["code", "unreadable"], ["message", "routing_roles without a roles list"]));
}
return R.m(["ok", true], ["enabled", true], ["roles", F.array_values(F.array_map("strval", F.array_filter($roles, "is_scalar")))], ["standby", R.t(R.call($response, "json", ["is_standby", false]))], ["code", null], ["message", null]);
  }

  static scrub($message: any): any {
let $clean: any, $secret: any; $message = R.s($message); 
$clean = (F.preg_replace("~(https?://[^\\s?#]+)\\?\\S*~u", "$1?[redacted]", $message) ?? "");
$clean = (F.preg_replace("~\\b(access_token|input_token|client_secret|appsecret_proof|code)=[^&\\s]+~u", "$1=[redacted]", $clean) ?? "");
$clean = (F.preg_replace("~\\b(Bearer|OAuth)\\s+\\S{16,}~u", "$1 [redacted]", $clean) ?? "");
$clean = (F.preg_replace("~\\bEAA[A-Za-z0-9]{10,}~", "[redacted]", $clean) ?? "");
$secret = R.s(F.config("whatsapp.app_secret"));
if (($secret !== "")) {
$clean = F.str_replace(R.l($secret, F.rawurlencode($secret)), "[redacted]", $clean);
}
return F.mb_substr($clean, 0, 500);
  }

  static async smbAppData($phoneNumberId: any, $token: any, $syncType: any): Promise<any> {
let $response: any, $e: any, _t1: any, $code: any, $message: any; $phoneNumberId = R.s($phoneNumberId); $token = R.s($token); $syncType = R.s($syncType); 
try {
$response = (await R.call(R.call(R.call(Http.withToken($token), "timeout", [WhatsAppEmbeddedSignup.timeout()]), "acceptJson", []), "post", [(((R.s(WhatsAppEmbeddedSignup.base()) + "/") + R.s($phoneNumberId)) + "/smb_app_data"), R.m(["messaging_product", "whatsapp"], ["sync_type", $syncType])]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return R.m(["ok", false], ["request_id", null], ["code", "network_error"], ["message", WhatsAppEmbeddedSignup.scrub(R.call($e, "getMessage", []))]);
}
}
if ((!R.t(R.call($response, "successful", [])) || F.blank(R.call($response, "json", ["request_id"])))) {
(_t1 = WhatsAppEmbeddedSignup.error(R.call($response, "json", [])), $code = R.at(_t1, 0), $message = R.at(_t1, 1), _t1);
return R.m(["ok", false], ["request_id", null], ["code", $code], ["message", $message]);
}
return R.m(["ok", true], ["request_id", F.mb_substr(R.s(R.call($response, "json", ["request_id"])), 0, 120)], ["code", null], ["message", null]);
  }

  static async subscribe($wabaId: any, $token: any): Promise<any> {
let $response: any, $e: any, _t1: any, $code: any, $message: any; $wabaId = R.s($wabaId); $token = R.s($token); 
try {
$response = (await R.call(R.call(R.call(Http.withToken($token), "timeout", [WhatsAppEmbeddedSignup.timeout()]), "acceptJson", []), "post", [(((R.s(WhatsAppEmbeddedSignup.base()) + "/") + R.s($wabaId)) + "/subscribed_apps")]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return R.m(["ok", false], ["code", "network_error"], ["message", WhatsAppEmbeddedSignup.scrub(R.call($e, "getMessage", []))]);
}
}
if (!R.t(R.call($response, "successful", []))) {
(_t1 = WhatsAppEmbeddedSignup.error(R.call($response, "json", [])), $code = R.at(_t1, 0), $message = R.at(_t1, 1), _t1);
return R.m(["ok", false], ["code", $code], ["message", $message]);
}
return R.m(["ok", true], ["code", null], ["message", null]);
  }

  static async subscribedApps($wabaId: any, $token: any): Promise<any> {
let $response: any, $e: any, _t1: any, $code: any, $message: any, $data: any, $apps: any, $row: any, $app: any, $id: any; $wabaId = R.s($wabaId); $token = R.s($token); 
try {
$response = (await R.call(R.call(R.call(Http.withToken($token), "timeout", [WhatsAppEmbeddedSignup.timeout()]), "acceptJson", []), "get", [(((R.s(WhatsAppEmbeddedSignup.base()) + "/") + R.s($wabaId)) + "/subscribed_apps")]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return R.m(["ok", false], ["apps", R.l()], ["code", "network_error"], ["message", WhatsAppEmbeddedSignup.scrub(R.call($e, "getMessage", []))]);
}
}
if (!R.t(R.call($response, "successful", []))) {
(_t1 = WhatsAppEmbeddedSignup.error(R.call($response, "json", [])), $code = R.at(_t1, 0), $message = R.at(_t1, 1), _t1);
return R.m(["ok", false], ["apps", R.l()], ["code", $code], ["message", $message]);
}
$data = R.call($response, "json", ["data"]);
if ((!F.is_array($data) || !R.t(F.array_is_list($data)))) {
return R.m(["ok", false], ["apps", R.l()], ["code", "unreadable"], ["message", "subscribed_apps without a data list"]);
}
$apps = R.l();
L7: for (const [, v7] of R.each($data)) {
$row = v7;
$app = (F.is_array($row) ? (R.at($row, "whatsapp_business_api_data") ?? null) : null);
$id = (F.is_array($app) ? (R.at($app, "id") ?? null) : null);
if ((!R.t(F.is_scalar($id)) || (R.s($id) === ""))) {
return R.m(["ok", false], ["apps", R.l()], ["code", "unreadable"], ["message", "subscribed_apps row without an app id"]);
}
$apps = R.put($apps, [R.NEXT], R.m(["app_id", R.s($id)], ["name", (R.at($app, "name") ?? null)], ["override", (F.filled((R.at($row, "override_callback_uri") ?? null)) ? R.s(R.at($row, "override_callback_uri")) : null)]));
}
return R.m(["ok", true], ["apps", R.cp($apps)], ["code", null], ["message", null]);
  }

  static timeout(): any {

return R.int(F.config("whatsapp.timeout", 15));
  }

  static async wabaOwnership($wabaId: any, $token: any): Promise<any> {
let $none: any, $response: any, $e: any, _t1: any, $code: any, $message: any, $text: any; $wabaId = R.s($wabaId); $token = R.s($token); 
$none = R.m(["ok", false], ["owner_id", null], ["owner_name", null], ["on_behalf_id", null], ["on_behalf_type", null], ["ownership_type", null]);
try {
$response = (await R.call(R.call(R.call(Http.withToken($token), "timeout", [WhatsAppEmbeddedSignup.timeout()]), "acceptJson", []), "get", [((R.s(WhatsAppEmbeddedSignup.base()) + "/") + R.s($wabaId)), R.m(["fields", "owner_business_info,on_behalf_of_business_info,ownership_type"])]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return R.add($none, R.m(["code", "network_error"], ["message", WhatsAppEmbeddedSignup.scrub(R.call($e, "getMessage", []))]));
}
}
if (!R.t(R.call($response, "successful", []))) {
(_t1 = WhatsAppEmbeddedSignup.error(R.call($response, "json", [])), $code = R.at(_t1, 0), $message = R.at(_t1, 1), _t1);
return R.add($none, R.m(["code", $code], ["message", $message]));
}
$text = (($key: any): any => { $key = R.s($key); return (F.filled(R.call($response, "json", [$key])) ? R.s(R.call($response, "json", [$key])) : null) });
return R.m(["ok", true], ["owner_id", $text("owner_business_info.id")], ["owner_name", $text("owner_business_info.name")], ["on_behalf_id", $text("on_behalf_of_business_info.id")], ["on_behalf_type", $text("on_behalf_of_business_info.type")], ["ownership_type", $text("ownership_type")], ["code", null], ["message", null]);
  }
}
R.register(WhatsAppEmbeddedSignup)

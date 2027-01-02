// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (WhatsAppBillingFree): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { WhatsAppLinkCheck } from './WhatsAppLinkCheck.js'
import { WhatsAppBillingFree } from './WhatsAppBillingFree.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppBillingTrials } from './WhatsAppBillingTrials.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { R, F, Http } from '../../runtime/index.js'

export class MetaWhatsAppClient {
  static fqcn = "App\\Support\\MetaWhatsAppClient"

  /** ‎$reply‎: نصٌّ أو ملفٌّ حرّ لا قالب — وحده يجوز في البداية المجانيّة */
  static async account($connection: any, $to: any, $reply: any = false): Promise<any> {
let $bind: any, $problem: any, $says: any; $to = R.s($to); 
const $free = $reply && (await WhatsAppBillingFree.using($connection));
$bind = (await WhatsAppOwnApp.sendAccount($connection, $free));
$problem = (R.at($bind, "problem") ?? ((await WhatsAppBillingTrials.recipient($connection, $to)) ?? ($free ? ((await WhatsAppBillingFree.take($connection)) ? null : WhatsAppBillingFree.SPENT) : (await WhatsAppBillingTrials.spend($connection)))));
$says = (R.t(WhatsAppOwnApp.is($connection)) && !F.in_array($problem, WhatsAppBillingTrials.RECIPIENT_CODES, true));
return R.m(["refusal", (($problem == null) ? null : MetaWhatsAppClient.failure($problem, (R.t($says) ? WhatsAppOwnApp.say($problem) : R.at(WhatsAppBillingLock.says($problem), "text")), false))], ["field", ((R.at($bind, "account") == null) ? R.l() : R.m(["messaging_account_id", R.at($bind, "account")]))]);
  }

  static async answered($connection: any, $result: any): Promise<any> {

if (!R.t(R.at($result, "ok"))) {
(await WhatsAppBillingLock.observe($connection, R.at($result, "code")));
}
return $result;
  }

  static async createTemplate($connection: any, $template: any): Promise<any> {
let $r: any; 
$r = (await MetaWhatsAppClient.graph($connection, "post", (R.s(R.prop($connection, "waba_id")) + "/message_templates"), $template));
return R.m(["ok", (R.t(R.at($r, "ok")) && F.filled((R.at(R.at($r, "body"), "id") ?? null)))], ["id", (F.filled((R.at(R.at($r, "body"), "id") ?? null)) ? R.s(R.at(R.at($r, "body"), "id")) : null)], ["status", (F.filled((R.at(R.at($r, "body"), "status") ?? null)) ? R.s(R.at(R.at($r, "body"), "status")) : null)], ["category", (F.filled((R.at(R.at($r, "body"), "category") ?? null)) ? R.s(R.at(R.at($r, "body"), "category")) : null)], ["code", R.at($r, "code")], ["message", R.at($r, "message")]);
  }

  static failure($code: any, $message: any, $retryable: any): any {
$code = R.s($code); $message = R.s($message); $retryable = R.t($retryable); 
return R.m(["ok", false], ["id", null], ["code", $code], ["message", $message], ["retryable", $retryable]);
  }

  static async graph($connection: any, $method: any, $path: any, $data: any = R.l()): Promise<any> {
let $url: any, $response: any, $e: any, $body: any, $error: any; void $e; $method = R.s($method); $path = R.s($path); 
$url = ((((F.rtrim(R.s(F.config("whatsapp.graph_url")), "/") + "/") + R.s(F.config("whatsapp.api_version"))) + "/") + R.s($path));
try {
$response = (await R.calld(R.call(R.call(Http.withToken(R.prop($connection, "access_token")), "timeout", [R.int(F.config("whatsapp.timeout", 15))]), "acceptJson", []), $method, [$url, $data]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return R.m(["ok", false], ["body", R.l()], ["code", "network_error"], ["message", F.__("تعذّر الاتصال بواتساب — حاول بعد قليل.")]);
}
}
$body = R.arr((R.call($response, "json", []) ?? R.l()));
$error = R.arr((R.at($body, "error") ?? R.l()));
return R.m(["ok", (R.t(R.call($response, "successful", [])) && R.same($error, R.l()))], ["body", $body], ["code", ((R.same($error, R.l()) && R.t(R.call($response, "successful", []))) ? null : R.s((R.at($error, "code") ?? (await R.call($response, "status", [])))))], ["message", ((R.same($error, R.l()) && R.t(R.call($response, "successful", []))) ? null : F.mb_substr(R.s((R.at($error, "error_user_msg") ?? (R.at($error, "message") ?? ("HTTP " + R.s((await R.call($response, "status", []))))))), 0, 300))]);
  }

  static async interpret($response: any): Promise<any> {
let $payload: any, $id: any, $error: any; 
$payload = (R.call($response, "json", []) ?? R.l());
if (R.t(R.call($response, "successful", []))) {
$id = (R.at(R.at(R.at($payload, "messages"), 0), "id") ?? null);
return (R.t($id) ? R.m(["ok", true], ["id", $id], ["code", null], ["message", null], ["retryable", false]) : MetaWhatsAppClient.failure("no_message_id", F.__("لم يُعِد المزوّد معرّفًا للرسالة."), false));
}
$error = (R.at($payload, "error") ?? R.l());
return MetaWhatsAppClient.failure(R.s((R.at($error, "code") ?? (await R.call($response, "status", [])))), R.s((R.at($error, "message") ?? F.__("تعذّر الإرسال."))), (((await R.call($response, "status", [])) === 429) || R.t(R.call($response, "serverError", []))));
  }

  static async limits($connection: any): Promise<any> {
let $r: any; 
$r = (await MetaWhatsAppClient.graph($connection, "get", R.s(R.prop($connection, "phone_number_id")), R.m(["fields", "whatsapp_business_manager_messaging_limit,quality_rating"])));
return R.m(["tier", ((R.t(R.at($r, "ok")) && F.filled((R.at(R.at($r, "body"), "whatsapp_business_manager_messaging_limit") ?? null))) ? R.s(R.at(R.at($r, "body"), "whatsapp_business_manager_messaging_limit")) : null)], ["quality", ((R.t(R.at($r, "ok")) && F.filled((R.at(R.at($r, "body"), "quality_rating") ?? null))) ? R.s(R.at(R.at($r, "body"), "quality_rating")) : null)]);
  }

  static async pricingAnalytics($connection: any, $from: any, $to: any): Promise<any> {
let $r: any, $points: any, $set: any, $p: any; $from = R.int($from); $to = R.int($to); 
$r = (await MetaWhatsAppClient.graph($connection, "get", R.s(R.prop($connection, "waba_id")), R.m(["fields", (((("pricing_analytics.start(" + R.s($from)) + ").end(") + R.s($to)) + ").granularity(DAILY).dimensions(PRICING_CATEGORY,PRICING_TYPE)")])));
$points = R.l();
L1: for (const [, v1] of R.each(R.arr((R.at(R.at(R.at($r, "body"), "pricing_analytics"), "data") ?? R.l())))) {
$set = v1;
L2: for (const [, v2] of R.each(R.arr((R.at(R.arr($set), "data_points") ?? R.l())))) {
$p = v2;
$p = R.arr($p);
$points = R.put($points, [R.NEXT], R.m(["category", (F.is_string((R.at($p, "pricing_category") ?? null)) ? F.mb_substr(R.at($p, "pricing_category"), 0, 40) : null)], ["type", (F.is_string((R.at($p, "pricing_type") ?? null)) ? F.mb_substr(R.at($p, "pricing_type"), 0, 40) : null)], ["volume", (F.is_numeric((R.at($p, "volume") ?? null)) ? R.int(R.at($p, "volume")) : 0)], ["cost", (F.is_numeric((R.at($p, "cost") ?? null)) ? R.num(R.at($p, "cost")) : null)]));
}
}
return R.m(["ok", R.at($r, "ok")], ["code", R.at($r, "code")], ["points", R.cp($points)]);
  }

  static async sendInteractive($connection: any, $to: any, $interactive: any): Promise<any> {
let $account: any, $url: any, $response: any, $e: any; $to = R.s($to); 
$account = (await MetaWhatsAppClient.account($connection, $to, true));
if ((R.at($account, "refusal") != null)) {
return R.at($account, "refusal");
}
$url = (((((F.rtrim(R.s(F.config("whatsapp.graph_url")), "/") + "/") + R.s(F.config("whatsapp.api_version"))) + "/") + R.s(R.prop($connection, "phone_number_id"))) + "/messages");
try {
$response = (await R.call(R.call(R.call(Http.withToken(R.prop($connection, "access_token")), "timeout", [R.int(F.config("whatsapp.timeout", 15))]), "acceptJson", []), "post", [$url, R.add(R.m(["messaging_product", "whatsapp"], ["recipient_type", "individual"], ["to", $to], ["type", "interactive"], ["interactive", $interactive]), R.at($account, "field"))]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return MetaWhatsAppClient.failure("network_error", R.call($e, "getMessage", []), true);
}
}
return (await MetaWhatsAppClient.answered($connection, (await MetaWhatsAppClient.interpret($response))));
  }

  static async sendMedia($connection: any, $to: any, $kind: any, $mediaId: any, $caption: any = null, $filename: any = null): Promise<any> {
let $account: any, $media: any, $url: any, $response: any, $e: any; $to = R.s($to); $kind = R.s($kind); $mediaId = R.s($mediaId); if ($caption != null) $caption = R.s($caption); if ($filename != null) $filename = R.s($filename); 
$account = (await MetaWhatsAppClient.account($connection, $to, true));
if ((R.at($account, "refusal") != null)) {
return R.at($account, "refusal");
}
if (!F.in_array($kind, R.l("image", "document"), true)) {
return MetaWhatsAppClient.failure("unsupported_kind", F.__("نوعٌ لا يُرسَل."), false);
}
$media = R.m(["id", $mediaId]);
if (F.filled($caption)) {
$media = R.put($media, ["caption"], R.cp(F.mb_substr(R.s($caption), 0, 1024)));
}
if ((($kind === "document") && F.filled($filename))) {
$media = R.put($media, ["filename"], R.cp(F.mb_substr(R.s($filename), 0, 240)));
}
$url = (((((F.rtrim(R.s(F.config("whatsapp.graph_url")), "/") + "/") + R.s(F.config("whatsapp.api_version"))) + "/") + R.s(R.prop($connection, "phone_number_id"))) + "/messages");
try {
$response = (await R.call(R.call(R.call(Http.withToken(R.prop($connection, "access_token")), "timeout", [R.int(F.config("whatsapp.timeout", 15))]), "acceptJson", []), "post", [$url, R.add(R.m(["messaging_product", "whatsapp"], ["recipient_type", "individual"], ["to", $to], ["type", $kind], [$kind, R.cp($media)]), R.at($account, "field"))]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return MetaWhatsAppClient.failure("network_error", R.call($e, "getMessage", []), true);
}
}
return (await MetaWhatsAppClient.answered($connection, (await MetaWhatsAppClient.interpret($response))));
  }

  static async sendTemplate($connection: any, $to: any, $template: any, $language: any, $variables: any = R.l(), $document: any = null): Promise<any> {
let $account: any, $url: any, $payload: any, $components: any, $response: any, $e: any; $to = R.s($to); $template = R.s($template); $language = R.s($language); 
$account = (await MetaWhatsAppClient.account($connection, $to));
if ((R.at($account, "refusal") != null)) {
return R.at($account, "refusal");
}
$url = (((((F.rtrim(R.s(F.config("whatsapp.graph_url")), "/") + "/") + R.s(F.config("whatsapp.api_version"))) + "/") + R.s(R.prop($connection, "phone_number_id"))) + "/messages");
$payload = R.m(["messaging_product", "whatsapp"], ["recipient_type", "individual"], ["to", $to], ["type", "template"], ["template", R.m(["name", $template], ["language", R.m(["code", $language])])]);
$components = R.l();
if (($document != null)) {
$components = R.put($components, [R.NEXT], R.m(["type", "header"], ["parameters", R.l(R.m(["type", "document"], ["document", R.m(["id", R.at($document, "id")], ["filename", R.at($document, "filename")])]))]));
}
if (!R.same($variables, R.l())) {
$components = R.put($components, [R.NEXT], R.m(["type", "body"], ["parameters", F.array_map((($v: any): any => R.m(["type", "text"], ["text", R.s($v)])), F.array_values($variables))]));
}
if (!R.same($components, R.l())) {
$payload = R.put($payload, ["template", "components"], R.cp($components));
}
try {
$response = (await R.call(R.call(R.call(Http.withToken(R.prop($connection, "access_token")), "timeout", [R.int(F.config("whatsapp.timeout", 15))]), "acceptJson", []), "post", [$url, R.add($payload, R.at($account, "field"))]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return MetaWhatsAppClient.failure("network_error", R.call($e, "getMessage", []), true);
}
}
return (await MetaWhatsAppClient.answered($connection, (await MetaWhatsAppClient.interpret($response))));
  }

  static async sendText($connection: any, $to: any, $body: any): Promise<any> {
let $account: any, $url: any, $response: any, $e: any; $to = R.s($to); $body = R.s($body); 
$account = (await MetaWhatsAppClient.account($connection, $to, true));
if ((R.at($account, "refusal") != null)) {
return R.at($account, "refusal");
}
$url = (((((F.rtrim(R.s(F.config("whatsapp.graph_url")), "/") + "/") + R.s(F.config("whatsapp.api_version"))) + "/") + R.s(R.prop($connection, "phone_number_id"))) + "/messages");
try {
$response = (await R.call(R.call(R.call(Http.withToken(R.prop($connection, "access_token")), "timeout", [R.int(F.config("whatsapp.timeout", 15))]), "acceptJson", []), "post", [$url, R.add(R.m(["messaging_product", "whatsapp"], ["recipient_type", "individual"], ["to", $to], ["type", "text"], ["text", R.m(["preview_url", false], ["body", $body])]), R.at($account, "field"))]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return MetaWhatsAppClient.failure("network_error", R.call($e, "getMessage", []), true);
}
}
return (await MetaWhatsAppClient.answered($connection, (await MetaWhatsAppClient.interpret($response))));
  }

  static async templateRows($connection: any, $pages: any = 35): Promise<any> {
let $rows: any, $after: any, $i: any, $r: any; $pages = R.int($pages); 
$rows = R.l();
$after = null;
L3: for (($i = 0); (R.cmp($i, $pages) < 0); (($i = R.num($i) + 1) - 1)) {
$r = (await MetaWhatsAppClient.graph($connection, "get", (R.s(R.prop($connection, "waba_id")) + "/message_templates"), F.array_filter(R.m(["fields", "id,name,status,category,language,rejected_reason,quality_score,components"], ["limit", 200], ["after", $after]))));
if (!R.t(R.at($r, "ok"))) {
return R.m(["ok", false], ["rows", $rows], ["message", R.at($r, "message")]);
}
// 200 بلا قائمة (صفحةُ وسيطٍ أو جسمٌ مبتور) ليست «لا قوالب»: من يقرأها كذلك يحسب المعتمدَ محذوفًا
if (!R.t(F.is_array(R.at(R.at($r, "body"), "data") ?? null))) {
return R.m(["ok", false], ["rows", $rows], ["message", F.__("تعذّر الاتصال بواتساب — حاول بعد قليل.")]);
}
$rows = R.m(R.spread($rows), R.spread(F.array_values(R.arr((R.at(R.at($r, "body"), "data") ?? R.l())))));
$after = (F.filled((R.at(R.at(R.at($r, "body"), "paging"), "next") ?? null)) ? (R.at(R.at(R.at(R.at($r, "body"), "paging"), "cursors"), "after") ?? null) : null);
if (($after == null)) {
break L3;
}
}
if (($after != null)) {
return R.m(["ok", false], ["rows", $rows], ["message", F.__("تعذّر الاتصال بواتساب — حاول بعد قليل.")]);
}
return R.m(["ok", true], ["rows", $rows], ["message", null]);
  }

  static async templates($connection: any): Promise<any> {
// القراءةُ نفسُها التي للحملات والأتمتة: كلُّ الصفحات لا أوّلُها، ومعها الفئةُ وسببُ الرفض. وما لم يُقرأ كلُّه ليس قراءة
let $r: any, $out: any, $bodies: any, $row: any, $language: any, $component: any; 
if (F.blank(R.prop($connection, "waba_id"))) {
return R.m(["ok", false], ["templates", R.l()], ["bodies", R.l()], ["rows", R.l()], ["message", F.__("لا معرّف حساب أعمال على هذه الوصلة.")]);
}
$r = (await MetaWhatsAppClient.templateRows($connection));
if (!R.t(R.at($r, "ok"))) {
return R.m(["ok", false], ["templates", R.l()], ["bodies", R.l()], ["rows", R.l()], ["message", R.at($r, "message")]);
}
$out = R.l();
$bodies = R.l();
L4: for (const [, v4] of R.each(R.at($r, "rows"))) {
$row = v4;
if (F.filled((R.at($row, "name") ?? null))) {
$language = R.s((R.at($row, "language") ?? "*"));
$out = R.put($out, [R.s(R.at($row, "name")), $language], R.s((R.at($row, "status") ?? "")));
L5: for (const [, v5] of R.each(R.arr((R.at($row, "components") ?? R.l())))) {
$component = v5;
if (((F.strtoupper(R.s((R.at($component, "type") ?? ""))) === "BODY") && F.filled((R.at($component, "text") ?? null)))) {
$bodies = R.put($bodies, [R.s(R.at($row, "name")), $language], R.s(R.at($component, "text")));
}
}
}
}
return R.m(["ok", true], ["templates", R.cp($out)], ["bodies", R.cp($bodies)], ["rows", R.at($r, "rows")], ["message", null]);
  }

  static async uploadSample($connection: any, $name: any, $bytes: any, $mime: any): Promise<any> {
// بتطبيق المفتاح: من ربط بتطبيقه هو لا يُرفع له على تطبيق أبعاد
let $no: any, $session: any, $id: any, $response: any, $e: any, $handle: any; void $e; $name = R.s($name); $bytes = R.s($bytes); $mime = R.s($mime); 
$no = (($code: any, $message: any): any => { if ($code != null) $code = R.s($code); if ($message != null) $message = R.s($message); return R.m(["ok", false], ["handle", null], ["code", $code], ["message", $message]) });
$session = (await MetaWhatsAppClient.graph($connection, "post", ((R.s(R.at(WhatsAppLinkCheck.expectedApp($connection), "id")) + "/uploads?") + R.s(F.http_build_query(R.m(["file_name", $name], ["file_length", F.strlen($bytes)], ["file_type", $mime]))))));
$id = R.s((R.at(R.at($session, "body"), "id") ?? ""));
if ((!R.t(R.at($session, "ok")) || ($id === ""))) {
return $no((R.at($session, "code") ?? "no_session"), R.at($session, "message"));
}
try {
$response = (await R.call(R.call(R.call(R.call(Http.withHeaders(R.m(["Authorization", ("OAuth " + R.s(R.prop($connection, "access_token")))], ["file_offset", "0"])), "timeout", [R.int(F.config("whatsapp.timeout", 15))]), "acceptJson", []), "withBody", [$bytes, $mime]), "post", [((((F.rtrim(R.s(F.config("whatsapp.graph_url")), "/") + "/") + R.s(F.config("whatsapp.api_version"))) + "/") + R.s($id))]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return $no("network_error", F.__("تعذّر الاتصال بواتساب — حاول بعد قليل."));
}
}
$handle = (R.t(R.call($response, "successful", [])) ? R.s(R.call($response, "json", ["h"])) : "");
return (($handle !== "") ? R.m(["ok", true], ["handle", $handle], ["code", null], ["message", null]) : $no(R.s((R.call($response, "json", ["error.code"]) ?? (await R.call($response, "status", [])))), F.mb_substr(R.s(R.call($response, "json", ["error.message"])), 0, 300)));
  }

  static verifySignature($header: any, $rawBody: any, $secret: any = null): any {
let $expected: any; if ($header != null) $header = R.s($header); $rawBody = R.s($rawBody); if ($secret != null) $secret = R.s($secret); 
$secret ??= R.s(F.config("whatsapp.app_secret"));
if ((($secret === "") || F.blank($header))) {
return false;
}
$expected = ("sha256=" + R.s(F.hash_hmac("sha256", $rawBody, $secret)));
return F.hash_equals($expected, $header);
  }
}
R.register(MetaWhatsAppClient)

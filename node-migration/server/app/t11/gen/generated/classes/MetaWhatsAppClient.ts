// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppBillingTrials } from './WhatsAppBillingTrials.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { R, F, Http } from '../../runtime/index.js'

export class MetaWhatsAppClient {
  static fqcn = "App\\Support\\MetaWhatsAppClient"

  static async account($connection: any, $to: any): Promise<any> {
let $bind: any, $problem: any, $says: any; $to = R.s($to); 
$bind = (await WhatsAppOwnApp.sendAccount($connection));
$problem = (R.at($bind, "problem") ?? ((await WhatsAppBillingTrials.recipient($connection, $to)) ?? (await WhatsAppBillingTrials.spend($connection))));
$says = (R.t(WhatsAppOwnApp.is($connection)) && !F.in_array($problem, WhatsAppBillingTrials.RECIPIENT_CODES, true));
return R.m(["refusal", (($problem == null) ? null : MetaWhatsAppClient.failure($problem, (R.t($says) ? WhatsAppOwnApp.say($problem) : R.at(WhatsAppBillingLock.says($problem), "text")), false))], ["field", ((R.at($bind, "account") == null) ? R.l() : R.m(["messaging_account_id", R.at($bind, "account")]))]);
  }

  static async answered($connection: any, $result: any): Promise<any> {

if (!R.t(R.at($result, "ok"))) {
(await WhatsAppBillingLock.observe($connection, R.at($result, "code")));
}
return $result;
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
$account = (await MetaWhatsAppClient.account($connection, $to));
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
$account = (await MetaWhatsAppClient.account($connection, $to));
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
$account = (await MetaWhatsAppClient.account($connection, $to));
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

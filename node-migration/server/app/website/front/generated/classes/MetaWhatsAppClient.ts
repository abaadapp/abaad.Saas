// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, Http } from '../../runtime/index.js'

export class MetaWhatsAppClient {
  static fqcn = "App\\Support\\MetaWhatsAppClient"

  static async createTemplate($connection: any, $template: any): Promise<any> {
let $r: any; 
$r = (await MetaWhatsAppClient.graph($connection, "post", (R.s(R.prop($connection, "waba_id")) + "/message_templates"), $template));
return R.m(["ok", (R.t(R.at($r, "ok")) && F.filled((R.at(R.at($r, "body"), "id") ?? null)))], ["id", (F.filled((R.at(R.at($r, "body"), "id") ?? null)) ? R.s(R.at(R.at($r, "body"), "id")) : null)], ["status", (F.filled((R.at(R.at($r, "body"), "status") ?? null)) ? R.s(R.at(R.at($r, "body"), "status")) : null)], ["category", (F.filled((R.at(R.at($r, "body"), "category") ?? null)) ? R.s(R.at(R.at($r, "body"), "category")) : null)], ["code", R.at($r, "code")], ["message", R.at($r, "message")]);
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
return R.m(["ok", (R.t(R.call($response, "successful", [])) && R.same($error, R.l()))], ["body", $body], ["code", ((R.same($error, R.l()) && R.t(R.call($response, "successful", []))) ? null : R.s((R.at($error, "code") ?? R.call($response, "status", []))))], ["message", ((R.same($error, R.l()) && R.t(R.call($response, "successful", []))) ? null : F.mb_substr(R.s((R.at($error, "error_user_msg") ?? (R.at($error, "message") ?? ("HTTP " + R.s(R.call($response, "status", [])))))), 0, 300))]);
  }

  static async limits($connection: any): Promise<any> {
let $r: any; 
$r = (await MetaWhatsAppClient.graph($connection, "get", R.s(R.prop($connection, "phone_number_id")), R.m(["fields", "whatsapp_business_manager_messaging_limit,quality_rating"])));
return R.m(["tier", ((R.t(R.at($r, "ok")) && F.filled((R.at(R.at($r, "body"), "whatsapp_business_manager_messaging_limit") ?? null))) ? R.s(R.at(R.at($r, "body"), "whatsapp_business_manager_messaging_limit")) : null)], ["quality", ((R.t(R.at($r, "ok")) && F.filled((R.at(R.at($r, "body"), "quality_rating") ?? null))) ? R.s(R.at(R.at($r, "body"), "quality_rating")) : null)]);
  }

  static async removeTemplate($connection: any, $name: any): Promise<any> {
let $r: any; $name = R.s($name); 
$r = (await MetaWhatsAppClient.graph($connection, "delete", ((R.s(R.prop($connection, "waba_id")) + "/message_templates?") + R.s(F.http_build_query(R.m(["name", $name]))))));
return R.m(["ok", R.at($r, "ok")], ["code", R.at($r, "code")], ["message", R.at($r, "message")]);
  }

  static async templateRows($connection: any, $pages: any = 5): Promise<any> {
let $rows: any, $after: any, $i: any, $r: any; $pages = R.int($pages); 
$rows = R.l();
$after = null;
L1: for (($i = 0); (R.cmp($i, $pages) < 0); (($i = R.num($i) + 1) - 1)) {
$r = (await MetaWhatsAppClient.graph($connection, "get", (R.s(R.prop($connection, "waba_id")) + "/message_templates"), F.array_filter(R.m(["fields", "id,name,status,category,language,rejected_reason,quality_score"], ["limit", 200], ["after", $after]))));
if (!R.t(R.at($r, "ok"))) {
return R.m(["ok", false], ["rows", $rows], ["message", R.at($r, "message")]);
}
$rows = R.m(R.spread($rows), R.spread(F.array_values(R.arr((R.at(R.at($r, "body"), "data") ?? R.l())))));
$after = (F.filled((R.at(R.at(R.at($r, "body"), "paging"), "next") ?? null)) ? (R.at(R.at(R.at(R.at($r, "body"), "paging"), "cursors"), "after") ?? null) : null);
if (($after == null)) {
break L1;
}
}
return R.m(["ok", true], ["rows", $rows], ["message", null]);
  }
}
R.register(MetaWhatsAppClient)

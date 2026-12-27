// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, Http } from '../../runtime/index.js'

export class InstagramGraph {
  static fqcn = "App\\Support\\InstagramGraph"
  static get TOKEN_ERROR(): any { return R.once(this, 'TOKEN_ERROR', () => 190) }
  static get RATE_LIMITED(): any { return R.once(this, 'RATE_LIMITED', () => R.l(4, 17, 32, 613, 80002, 80006)) }

  static async call($request: any): Promise<any> {
let $e: any; void $e; 
try {
return (await InstagramGraph.read((await R.fn($request)())));
} catch (err: any) {
R.fatal(err);
{
$e = err;
return R.m(["ok", false], ["status", 0], ["body", R.l()], ["error", "network_error"], ["code", null], ["type", null], ["later", false]);
}
}
  }

  static async delete($path: any, $token: any): Promise<any> {
$path = R.s($path); $token = R.s($token); 
(await InstagramGraph.call((async () => (await R.call(R.call(R.call(Http.timeout(InstagramGraph.timeout()), "acceptJson", []), "withToken", [$token]), "delete", [InstagramGraph.url($path)])))));
  }

  static async form($url: any, $form: any): Promise<any> {
$url = R.s($url); 
return (await InstagramGraph.call((async () => (await R.call(R.call(R.call(Http.timeout(InstagramGraph.timeout()), "acceptJson", []), "asForm", []), "post", [$url, $form])))));
  }

  static async get($path: any, $query: any, $versioned: any = true): Promise<any> {
$path = R.s($path); $versioned = R.t($versioned); 
return (await InstagramGraph.call((async () => (await R.call(R.call(Http.timeout(InstagramGraph.timeout()), "acceptJson", []), "get", [InstagramGraph.url($path, $versioned), $query])))));
  }

  static async json($path: any, $token: any, $body: any): Promise<any> {
$path = R.s($path); $token = R.s($token); 
return (await InstagramGraph.call((async () => (await R.call(R.call(R.call(R.call(Http.timeout(InstagramGraph.timeout()), "acceptJson", []), "withToken", [$token]), "asJson", []), "post", [InstagramGraph.url($path), $body])))));
  }

  static async read($r: any): Promise<any> {
let $body: any, $err: any, $message: any, $code: any, $type: any, _t1: any; 
$body = R.arr((R.call($r, "json", []) ?? R.l()));
$err = R.arr((R.at($body, "error") ?? R.l()));
$message = R.s((R.at($err, "message") ?? (R.at($body, "error_message") ?? "")));
$code = (R.at($err, "code") ?? (R.at($body, "code") ?? null));
$type = (R.at($err, "type") ?? (R.at($body, "error_type") ?? null));
$code = (F.is_numeric($code) ? R.int($code) : null);
return R.m(["ok", ((R.t(R.call($r, "successful", [])) && R.same($err, R.l())) && !(R.at($body, "error_type") != null))], ["status", (await R.call($r, "status", []))], ["body", $body], ["error", F.mb_substr((R.t(_t1 = F.trim((R.s((($code != null) ? (R.s($code) + " · ") : "")) + R.s($message)))) ? _t1 : (R.t(R.call($r, "successful", [])) ? "" : ("HTTP " + R.s((await R.call($r, "status", [])))))), 0, 160)], ["code", $code], ["type", (F.is_string($type) ? $type : null)], ["later", (((await R.call($r, "status", [])) === 429) || F.in_array($code, InstagramGraph.RATE_LIMITED, true))]);
  }

  static timeout(): any {

return R.int(F.config("services.instagram.timeout", 15));
  }

  static url($path: any, $versioned: any = true): any {
$path = R.s($path); $versioned = R.t($versioned); 
return ((F.rtrim(R.s(F.config("services.instagram.unified_graph_url")), "/") + R.s((R.t($versioned) ? ("/" + R.s(F.config("services.instagram.api_version"))) : ""))) + R.s($path));
  }

  static why($r: any): any {

return ((R.at($r, "error") === "network_error") ? F.__("تعذّر الوصول إلى إنستقرام — حاول بعد قليل") : R.s(R.at($r, "error")));
  }
}
R.register(InstagramGraph)

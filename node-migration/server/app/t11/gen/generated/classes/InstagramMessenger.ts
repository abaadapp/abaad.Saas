// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { InstagramGraph } from './InstagramGraph.js'
import { InstagramLink } from './InstagramLink.js'
import { R, F, Cache } from '../../runtime/index.js'

export class InstagramMessenger {
  static fqcn = "App\\Support\\InstagramMessenger"
  static get COMMENT_TEXT(): any { return R.once(this, 'COMMENT_TEXT', () => 300) }
  static get TEXT_BYTES(): any { return R.once(this, 'TEXT_BYTES', () => 1000) }
  static get PICKER_POSTS(): any { return R.once(this, 'PICKER_POSTS', () => 50) }
  static get PICKER_TTL_SECONDS(): any { return R.once(this, 'PICKER_TTL_SECONDS', () => 120) }
  static get BUTTON_TEXT(): any { return R.once(this, 'BUTTON_TEXT', () => 640) }

  static code($r: any): any {

return ((R.at($r, "code") != null) ? ("meta_" + R.s(R.at($r, "code"))) : ((R.at($r, "error") === "network_error") ? "network_error" : ("http_" + R.s(R.at($r, "status")))));
  }

  static cut($text: any): any {
$text = R.s($text); 
return F.rtrim(F.mb_strcut($text, 0, InstagramMessenger.TEXT_BYTES, "UTF-8"));
  }

  static async dead($c: any, $r: any): Promise<any> {

if (R.same(R.at($r, "code"), InstagramGraph.TOKEN_ERROR)) {
(await InstagramLink.needsRelink($c, R.at($r, "error")));
}
  }

  static payload($message: any): any {
let $body: any, _t1: any; 
$body = R.s((R.at($message, "body") ?? ""));
return (_t1 = (R.at($message, "kind") ?? "text"), (_t1 === "buttons") ? R.m(["text", InstagramMessenger.cut($body)], ["quick_replies", F.array_map((($b: any): any => R.m(["content_type", "text"], ["title", F.mb_substr(R.s(R.at($b, 1)), 0, 20)], ["payload", R.s(R.at($b, 0))])), F.array_values(R.arr(R.at($message, "buttons"))))]) : (_t1 === "cta") ? R.m(["attachment", R.m(["type", "template"], ["payload", R.m(["template_type", "button"], ["text", F.mb_substr($body, 0, InstagramMessenger.BUTTON_TEXT)], ["buttons", R.l(R.m(["type", "web_url"], ["url", R.s(R.at($message, "url"))], ["title", F.mb_substr(R.s(R.at($message, "label")), 0, 20)]))])])]) : R.m(["text", InstagramMessenger.cut($body)]));
  }

  static async post($c: any, $recipient: any, $message: any): Promise<any> {
let $r: any; 
$r = (await InstagramGraph.json((("/" + R.s(R.prop($c, "ig_user_id"))) + "/messages"), R.s(R.prop($c, "access_token")), R.m(["recipient", $recipient], ["message", $message])));
if ((R.t(R.at($r, "ok")) && F.filled((R.at(R.at($r, "body"), "message_id") ?? null)))) {
return R.m(["ok", true], ["later", false], ["message_id", F.mb_substr(R.s(R.at(R.at($r, "body"), "message_id")), 0, 191)], ["code", null]);
}
(await InstagramMessenger.dead($c, $r));
return R.m(["ok", false], ["later", R.at($r, "later")], ["message_id", null], ["code", InstagramMessenger.code($r)]);
  }

  static async posts($c: any): Promise<any> {
let $key: any, $cached: any, $r: any, $posts: any; 
if (!R.t(R.call($c, "usable", []))) {
return R.m(["ok", false], ["posts", R.l()], ["error", F.__("حساب إنستقرام غير مربوط الآن — أعد ربطه.")]);
}
$key = ((("instagram_posts:" + R.s(R.prop($c, "id"))) + ":") + R.s(R.prop($c, "ig_user_id")));
$cached = (await Cache.get($key));
if (F.is_array($cached)) {
return R.m(["ok", true], ["posts", $cached], ["error", null]);
}
$r = (await InstagramGraph.get((("/" + R.s(R.prop($c, "ig_user_id"))) + "/media"), R.m(["fields", "id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp"], ["limit", InstagramMessenger.PICKER_POSTS], ["access_token", R.s(R.prop($c, "access_token"))])));
if (!R.t(R.at($r, "ok"))) {
(await InstagramMessenger.dead($c, $r));
return R.m(["ok", false], ["posts", R.l()], ["error", F.__("لم نقرأ منشورات إنستقرام: :why", R.m(["why", InstagramGraph.why($r)]))]);
}
$posts = F.array_values(F.array_map((($m: any): any => { let _t1c1: any; return R.m(["id", R.s((R.at($m, "id") ?? ""))], ["caption", F.mb_substr(F.trim(R.s((R.at($m, "caption") ?? ""))), 0, 120)], ["image", (R.t(_t1c1 = R.s((R.at($m, "thumbnail_url") ?? (((R.at($m, "media_type") ?? "") === "VIDEO") ? "" : (R.at($m, "media_url") ?? ""))))) ? _t1c1 : null)], ["reel", ((R.at($m, "media_product_type") ?? "") === "REELS")], ["link", (F.filled((R.at($m, "permalink") ?? null)) ? R.s(R.at($m, "permalink")) : null)], ["at", (F.filled((R.at($m, "timestamp") ?? null)) ? R.s(R.at($m, "timestamp")) : null)]) }), F.array_filter(R.arr((R.at(R.at($r, "body"), "data") ?? R.l())), (($m: any): any => F.filled((R.at($m, "id") ?? null))))));
(await Cache.put($key, $posts, InstagramMessenger.PICKER_TTL_SECONDS));
return R.m(["ok", true], ["posts", $posts], ["error", null]);
  }

  static async privateReply($c: any, $commentId: any, $text: any): Promise<any> {
$commentId = R.s($commentId); $text = R.s($text); 
return (await InstagramMessenger.post($c, R.m(["comment_id", $commentId]), R.m(["text", InstagramMessenger.cut($text)])));
  }

  static async publicReply($c: any, $commentId: any, $text: any): Promise<any> {
let $r: any; $commentId = R.s($commentId); $text = R.s($text); 
$r = (await InstagramGraph.json((("/" + R.s(F.rawurlencode($commentId))) + "/replies"), R.s(R.prop($c, "access_token")), R.m(["message", F.mb_substr($text, 0, InstagramMessenger.COMMENT_TEXT)])));
(await InstagramMessenger.dead($c, $r));
return R.m(["ok", R.at($r, "ok")], ["code", (R.t(R.at($r, "ok")) ? null : InstagramMessenger.code($r))]);
  }

  static async send($c: any, $to: any, $message: any): Promise<any> {
$to = R.s($to); 
return (await InstagramMessenger.post($c, R.m(["id", $to]), InstagramMessenger.payload($message)));
  }
}
R.register(InstagramMessenger)

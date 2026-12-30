// كُتب أوّلَ مرّةٍ مولَّدًا من Laravel، ثمّ عُدّل باليد (30 ديسمبر 2026: الأزرارُ والردُّ العلنيُّ بلغتين) — فلا يُعاد توليدُه فوقه
/* eslint-disable */
import { InstagramEvent } from './InstagramEvent.js'
import { InstagramLink } from './InstagramLink.js'
import { InstagramAutomationsSwitch } from './InstagramAutomationsSwitch.js'
import { ChannelAutomations } from './ChannelAutomations.js'
import { InstagramMessenger } from './InstagramMessenger.js'
import { ChannelAutomationRun } from './ChannelAutomationRun.js'
import { Business } from './Business.js'
import { AutomationAccounts } from './AutomationAccounts.js'
import { Tenancy } from './Tenancy.js'
import { AnswerInstagramEvent } from './AnswerInstagramEvent.js'
import { InstagramWebhooks } from './InstagramWebhooks.js'
import { InstagramConnection } from './InstagramConnection.js'
import { R, F, Log, Carbon, DB } from '../../runtime/index.js'

export class InstagramAutomations {
  static fqcn = "App\\Support\\InstagramAutomations"
  static get COMMENT(): any { return R.once(this, 'COMMENT', () => "comment") }
  static get MESSAGE(): any { return R.once(this, 'MESSAGE', () => "message") }
  static get TAKEN(): any { return R.once(this, 'TAKEN', () => "taken") }
  static get WINDOW_HOURS(): any { return R.once(this, 'WINDOW_HOURS', () => 24) }
  static get SWEEP_LIMIT(): any { return R.once(this, 'SWEEP_LIMIT', () => 200) }
  static get MAX_ATTEMPTS(): any { return R.once(this, 'MAX_ATTEMPTS', () => 5) }
  static get ANSWERED(): any { return R.once(this, 'ANSWERED', () => R.l("comments", "messages", "messaging_postbacks")) }
  static get LATER(): any { return R.once(this, 'LATER', () => "later") }
  static get FAILED(): any { return R.once(this, 'FAILED', () => "failed") }
  static get OFF(): any { return R.once(this, 'OFF', () => "off") }
  static get IGNORED(): any { return R.once(this, 'IGNORED', () => "ignored") }
  static get NO_MATCH(): any { return R.once(this, 'NO_MATCH', () => "no_match") }
  static get SKIPPED(): any { return R.once(this, 'SKIPPED', () => "skipped") }
  static get SKIP_WINDOW(): any { return R.once(this, 'SKIP_WINDOW', () => "outside_window") }
  static get SENT(): any { return R.once(this, 'SENT', () => "sent") }
  static get PRIVATE_REPLIES_PER_HOUR(): any { return R.once(this, 'PRIVATE_REPLIES_PER_HOUR', () => 700) }
  static get ECHO_GRACE_SECONDS(): any { return R.once(this, 'ECHO_GRACE_SECONDS', () => 120) }

  static async answer($event: any): Promise<any> {
let $claimed: any, $e: any; 
$claimed = (await R.call(R.call(InstagramEvent.query().whereKey(R.prop($event, "id")), "whereNull", ["processed_at"]), "update", [R.m(["processed_at", F.now()])]));
if (($claimed !== 1)) {
return InstagramAutomations.TAKEN;
}
try {
return (await InstagramAutomations.take($event));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
return (await InstagramAutomations.retryUnsent($event, $e));
}
}
  }

  static answers($field: any, $listening: any): any {
$field = R.s($field); $listening = R.t($listening); 
return (R.t($listening) && F.in_array($field, InstagramAutomations.ANSWERED, true));
  }

  static async available($business: any): Promise<any> {

return (R.t((await InstagramLink.available($business))) && R.t((await InstagramAutomationsSwitch.allows(R.int(R.prop($business, "id"))))));
  }

  static async blocked($business: any, $event: any, $from: any, $body: any): Promise<any> {
$from = R.s($from); $body = R.s($body); 
if (R.t(R.call(InstagramAutomations.happenedAt($event), "lt", [R.call(F.now(), "subHours", [InstagramAutomations.WINDOW_HOURS])], true))) {
return InstagramAutomations.SKIP_WINDOW;
}
if ((F.trim($body) === "")) {
return ChannelAutomations.SKIP_EMPTY;
}
return (R.t((await InstagramAutomations.merchantIsTalking(R.int(R.prop($business, "id")), $from))) ? ChannelAutomations.SKIP_STAFF : null);
  }

  static counterpart($field: any, $body: any): any {
let $id: any; $field = R.s($field); 
$id = ((($field === "message_echoes")) ? (R.at(R.at($body, "recipient"), "id") ?? null) : ((R.at($body, "sender") != null)) ? (R.at(R.at($body, "sender"), "id") ?? null) : (R.at(R.at(R.at($body, "value"), "from"), "id") ?? null));
return (F.blank($id) ? null : F.mb_substr(R.s($id), 0, 64));
  }

  static async defer($event: any, $counted: any): Promise<any> {
$counted = R.t($counted); 
(await R.call(InstagramEvent.query().whereKey(R.prop($event, "id")), "update", [R.m(["processed_at", null], ["attempts", R.add(R.int(R.prop($event, "attempts")), (R.t($counted) ? 1 : 0))])]));
return InstagramAutomations.LATER;
  }

  static async deliver($business: any, $connection: any, $automation: any, $event: any, $run: any, $in: any, $body: any): Promise<any> {
let $sent: any, $reason: any, $text: any, $public: any; $body = R.s($body); 
$sent = (R.same(R.at($in, "trigger"), InstagramAutomations.COMMENT) ? (await InstagramMessenger.privateReply($connection, R.at($in, "comment"), $body)) : (await InstagramMessenger.send($connection, R.at($in, "from"), (await ChannelAutomations.message($automation, $business, $body, InstagramAutomations.languageOf(R.at($in, "text"), $automation))))));
if (((!R.t(R.at($sent, "ok")) && R.t(R.at($sent, "later"))) && (R.int(R.prop($event, "attempts")) < (R.num(InstagramAutomations.MAX_ATTEMPTS) - 1)))) {
(await R.call($run, "delete", []));
return (await InstagramAutomations.defer($event, true));
}
$reason = R.at($sent, "code");
if (((R.t(R.at($sent, "ok")) && R.same(R.at($in, "trigger"), InstagramAutomations.COMMENT)) && (($text = InstagramAutomations.publicText($automation, $in)) != null))) {
$public = (await InstagramMessenger.publicReply($connection, R.at($in, "comment"), $text));
$reason = (R.t(R.at($public, "ok")) ? null : ("public_" + R.s(R.at($public, "code"))));
}
(await R.call(R.call($run, "forceFill", [R.m(["status", (R.t(R.at($sent, "ok")) ? ChannelAutomationRun.SENT : ChannelAutomationRun.FAILED)], ["reason", (($reason == null) ? null : F.mb_substr($reason, 0, 60))])]), "save", []));
(await R.call(R.call(ChannelAutomationRun.query().whereKey(R.prop($run, "id")), "where", ["recipient", R.at($in, "from")]), "update", [R.m(["message_id", R.at($sent, "message_id")])]));
if (($reason != null)) {
Log.warning("instagram.automation_failed", R.m(["business_id", R.prop($business, "id")], ["automation_id", R.prop($automation, "id")], ["code", $reason]));
}
return (R.t(R.at($sent, "ok")) ? InstagramAutomations.SENT : InstagramAutomations.FAILED);
  }

  static happenedAt($event: any): any {
let $raw: any, $seconds: any, $at: any; 
$raw = (R.at(R.prop($event, "payload"), "timestamp") ?? (R.at(R.prop($event, "payload"), "time") ?? null));
$seconds = (F.is_numeric($raw) ? R.int(((R.num($raw) > 100000000000) ? R.div(R.num($raw), 1000) : R.num($raw))) : 0);
$at = ((R.cmp($seconds, 0) > 0) ? Carbon.createFromTimestamp($seconds) : null);
return ((($at == null) || ((R.prop($event, "received_at") != null) && R.t(R.call($at, "gt", [R.prop($event, "received_at")])))) ? R.prop($event, "received_at") : $at);
  }

  static async hourIsFull($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (R.cmp((await R.call(R.call(R.call(R.call(R.call(ChannelAutomationRun.query().where("business_id", $businessId), "where", ["channel", ChannelAutomations.INSTAGRAM]), "where", ["source_key", "like", "ig:c:%"]), "whereIn", ["status", R.l(ChannelAutomations.SENDING, ChannelAutomationRun.SENT, ChannelAutomationRun.FAILED)]), "where", ["created_at", ">", R.call(F.now(), "subHour", [])]), "count", [])), InstagramAutomations.PRIVATE_REPLIES_PER_HOUR) >= 0);
  }

  static isBeforeLink($event: any, $connection: any): any {

return (((R.prop($connection, "connected_at") != null) && R.t(R.call(R.prop($event, "received_at"), "gte", [R.prop($connection, "connected_at")], true))) && R.t(R.call(InstagramAutomations.happenedAt($event), "lt", [R.call(R.call(R.prop($connection, "connected_at"), "copy", []), "subMinute", [])], true)));
  }

  static isSelf($c: any, $from: any, $username: any): any {
$from = R.s($from); if ($username != null) $username = R.s($username); 
return (F.in_array($from, F.array_filter(R.l(R.s(R.prop($c, "ig_user_id")), R.s(R.prop($c, "ig_scoped_id")))), true) || (F.filled($username) && R.same(F.mb_strtolower(R.s($username)), F.mb_strtolower(R.s(R.prop($c, "username"))))));
  }

  static languageOf($text: any, $automation: any): any {
let $latin: any; $text = R.s($text); 
$latin = (!R.t(F.preg_match("/\\p{Arabic}/u", $text)) && R.t(F.preg_match("/\\p{Latin}/u", $text)));
return ((R.t($latin) && F.filled(R.prop($automation, "reply_en"))) ? "en" : "ar");
  }

  static async listening($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (R.t((await InstagramAutomations.open((await Business.query().find($businessId))))) && (R.cmp(R.at((await AutomationAccounts.counts($businessId, ChannelAutomations.INSTAGRAM)), "published"), 0) > 0));
  }

  static async merchantIsTalking($businessId: any, $from: any): Promise<any> {
let $since: any, $echoes: any, $runs: any, $ours: any; $businessId = R.int($businessId); $from = R.s($from); 
$since = R.call(F.now(), "subMinutes", [ChannelAutomations.HANDOFF_MINUTES]);
$echoes = (await R.call(R.call(R.call(R.call(R.call(R.call(InstagramEvent.query().where("business_id", $businessId), "where", ["counterpart", $from]), "where", ["field", "message_echoes"]), "where", ["received_at", ">", $since]), "orderByDesc", ["id"]), "limit", [50]), "get", [R.l("id", "payload", "received_at")]));
if (R.t(R.call($echoes, "isEmpty", []))) {
return false;
}
$runs = (await R.call(R.call(R.call(R.call(R.call(ChannelAutomationRun.query().where("business_id", $businessId), "where", ["channel", ChannelAutomations.INSTAGRAM]), "where", ["recipient", $from]), "whereIn", ["status", R.l(ChannelAutomations.SENDING, ChannelAutomationRun.SENT)]), "where", ["created_at", ">", R.call(R.call($since, "copy", []), "subSeconds", [InstagramAutomations.ECHO_GRACE_SECONDS])]), "get", [R.l("message_id", "created_at")]));
$ours = R.call(R.call((await R.call($runs, "pluck", ["message_id"])), "filter", []), "all", []);
return R.call($echoes, "contains", [(($e: any): any => { if (F.in_array(R.s((R.at(R.at(R.prop($e, "payload"), "message"), "mid") ?? "")), $ours, true)) {
return false;
}
return !R.t(R.call($runs, "contains", [(($r: any): any => (((R.prop($r, "created_at") != null) && R.t(R.call(R.prop($e, "received_at"), "gte", [R.call(R.call(R.prop($r, "created_at"), "copy", []), "subSeconds", [5])]))) && R.t(R.call(R.prop($e, "received_at"), "lte", [R.call(R.call(R.prop($r, "created_at"), "copy", []), "addSeconds", [InstagramAutomations.ECHO_GRACE_SECONDS])]))))])); })]);
  }

  static async open($business: any): Promise<any> {

return (((R.t((await InstagramAutomations.available($business))) && !F.in_array(R.s(R.prop($business, "status")), R.l("معطل", "معطّل", Business.AWAITING_PAYMENT), true)) && !R.t((await Tenancy.locked($business)))) && R.t((await InstagramLink.licensed($business))));
  }

  /** ‏‏من علّق بالإنجليزيّة تُختار له صيغةٌ إنجليزيّة إن كُتبت، ومن علّق بغيرها العربيّة — وبلا صيغةٍ بلغته تبقى كلُّها كما كانت */
  static inTongue($replies: any, $text: any): any {
const $arabic = (s: any): any => R.t(F.preg_match("/\\p{Arabic}/u", R.s(s))), $latin = (s: any): any => R.t(F.preg_match("/\\p{Latin}/u", R.s(s)));
const $english = !$arabic($text) && $latin($text);
// ‏‏والمتغيّرُ ليس من لغة الصيغة: «{الاسم} check your messages» إنجليزيّة
const $said = (r: any): any => F.preg_replace("/\\{[^}]*\\}/u", "", R.s(r));
const $mine = F.array_values(F.array_filter($replies, (($r: any): any => ($english ? !$arabic($said($r)) : ($arabic($said($r)) || !$latin($said($r)))))));
return (R.same($mine, R.l()) ? $replies : $mine);
  }

  static publicText($automation: any, $in: any): any {
let $replies: any, $text: any; 
$replies = F.array_values(F.array_filter(F.array_map("strval", R.arr((R.prop($automation, "public_replies") ?? R.l()))), (($r: any): any => (F.trim($r) !== ""))));
if (R.same($replies, R.l())) {
return null;
}
$replies = InstagramAutomations.inTongue($replies, R.at($in, "text"));
$text = ChannelAutomations.renderPublic(R.at($replies, (R.int(F.crc32(R.s(R.at($in, "comment")))) % R.int(F.count($replies)))), R.at($in, "name"));
return (($text === "") ? null : $text);
  }

  static async queue($event: any): Promise<any> {
let $e: any; 
try {
(await R.dispatch(new AnswerInstagramEvent(R.int(R.prop($event, "id"))), [["onQueue", ["default"]], ["afterCommit", []]]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
}
}
  }

  static async read($event: any, $connection: any): Promise<any> {
let $p: any, $v: any, $media: any, $id: any, $from: any, $name: any, $message: any, $postback: any, $text: any, $mid: any; 
$p = R.arr(R.prop($event, "payload"));
if (((await R.prop($event, "field")) === "comments")) {
$v = R.arr((R.at($p, "value") ?? R.l()));
$media = R.arr((R.at($v, "media") ?? R.l()));
$id = R.s((R.at($v, "id") ?? (R.at($v, "comment_id") ?? "")));
$from = R.s((R.at(R.at($v, "from"), "id") ?? ""));
$name = F.trim(R.s((R.at(R.at($v, "from"), "username") ?? "")));
if (((($id === "") || ($from === "")) || R.t(InstagramAutomations.isSelf($connection, $from, $name)))) {
return null;
}
return R.m(["trigger", InstagramAutomations.COMMENT], ["text", F.trim(R.s((R.at($v, "text") ?? "")))], ["from", F.mb_substr($from, 0, 64)], ["name", (($name === "") ? null : $name)], ["key", F.mb_substr(("ig:c:" + R.s($id)), 0, 191)], ["comment", $id], ["posts", F.array_values(F.array_filter(F.array_map("strval", R.l((R.at($media, "id") ?? ""), (R.at($media, "original_media_id") ?? "")))))]);
}
$from = R.s((R.at(R.at($p, "sender"), "id") ?? ""));
$message = R.arr((R.at($p, "message") ?? R.l()));
$postback = R.arr((R.at($p, "postback") ?? R.l()));
if ((((((($from === "") || R.t(InstagramAutomations.isSelf($connection, $from, null))) || R.t((R.at($message, "is_echo") ?? false))) || R.t((R.at($message, "is_self") ?? false))) || R.t((R.at($message, "is_deleted") ?? false))) || R.t((R.at($message, "is_unsupported") ?? false)))) {
return null;
}
$text = F.trim(R.s((R.at($message, "text") ?? (R.at($postback, "title") ?? ""))));
$mid = R.s((R.at($message, "mid") ?? (R.at($postback, "mid") ?? "")));
if (($text === "")) {
return null;
}
return R.m(["trigger", InstagramAutomations.MESSAGE], ["text", $text], ["from", F.mb_substr($from, 0, 64)], ["name", null], ["key", F.mb_substr(("ig:m:" + R.s((($mid !== "") ? $mid : R.prop($event, "event_key")))), 0, 191)], ["comment", null], ["posts", R.l()]);
  }

  static async retryUnsent($event: any, $e: any): Promise<any> {
let $connection: any, $key: any, $again: any; 
try {
if (!R.t(InstagramWebhooks.passing($e))) {
return InstagramAutomations.FAILED;
}
$connection = (await InstagramConnection.query().find(R.prop($event, "instagram_connection_id")));
$key = (($connection == null) ? null : (R.at((await InstagramAutomations.read($event, $connection)), "key") ?? null));
if ((($key == null) || R.t((await R.call(R.call(ChannelAutomationRun.query().where("business_id", R.prop($event, "business_id")), "where", ["source_key", $key]), "exists", []))))) {
return InstagramAutomations.FAILED;
}
return (await InstagramAutomations.defer($event, true));
} catch (err: any) {
R.fatal(err);
{
$again = err;
F.report($again);
return InstagramAutomations.FAILED;
}
}
  }

  static async sweep(): Promise<any> {
let $events: any, $answered: any, $left: any, $full: any, $event: any; 
(await R.call(R.call(InstagramEvent.query().whereNull("processed_at"), "where", ["received_at", "<=", R.call(F.now(), "subHours", [InstagramAutomations.WINDOW_HOURS])]), "update", [R.m(["processed_at", F.now()])]));
$events = (await R.call(R.call(R.call(R.call(R.call(R.call(InstagramEvent.query().whereNull("processed_at"), "whereIn", ["field", InstagramAutomations.ANSWERED]), "where", ["attempts", "<", InstagramAutomations.MAX_ATTEMPTS]), "where", ["received_at", "<", R.call(F.now(), "subMinutes", [2])]), "orderBy", ["id"]), "limit", [InstagramAutomations.SWEEP_LIMIT]), "get", []));
$answered = 0;
$left = 0;
$full = R.l();
L1: for (const [, v1] of R.each($events)) {
$event = v1;
if ((R.at($full, R.prop($event, "instagram_connection_id")) != null)) {
(($left = R.num($left) + 1) - 1);
continue L1;
}
if (R.same((await InstagramAutomations.answer($event)), InstagramAutomations.LATER)) {
$full = R.put($full, [R.prop($event, "instagram_connection_id")], true);
(($left = R.num($left) + 1) - 1);
} else {
(($answered = R.num($answered) + 1) - 1);
}
}
return R.m(["answered", $answered], ["left", $left]);
  }

  static async take($event: any): Promise<any> {
let $connection: any, $business: any, $in: any, $automation: any, $lang: any, $body: any, $reason: any, $run: any; 
$connection = (await InstagramConnection.query().find(R.prop($event, "instagram_connection_id")));
$business = (($connection == null) ? null : (await Business.query().find(R.prop($connection, "business_id"))));
if (((($connection == null) || !R.t(R.call($connection, "usable", []))) || !R.t((await InstagramAutomations.open($business))))) {
return InstagramAutomations.OFF;
}
$in = (await InstagramAutomations.read($event, $connection));
if ((($in == null) || R.t(InstagramAutomations.isBeforeLink($event, $connection)))) {
return InstagramAutomations.IGNORED;
}
if (R.t((await InstagramLink.answeredBefore(R.int(R.prop($business, "id")), R.at($in, "key"))))) {
return InstagramAutomations.TAKEN;
}
$automation = (await ChannelAutomations.pick(R.int(R.prop($business, "id")), ChannelAutomations.INSTAGRAM, R.at($in, "text"), R.at($in, "trigger"), R.at($in, "posts")));
if (($automation == null)) {
return InstagramAutomations.NO_MATCH;
}
if ((R.same(R.at($in, "trigger"), InstagramAutomations.COMMENT) && R.t((await InstagramAutomations.hourIsFull(R.int(R.prop($business, "id"))))))) {
return (await InstagramAutomations.defer($event, false));
}
$lang = InstagramAutomations.languageOf(R.at($in, "text"), $automation);
$body = (await ChannelAutomations.render($automation, $business, $lang, undefined, undefined, R.m(["name", R.s(R.at($in, "name"))], ["last_order", ""])));
$reason = ((await InstagramAutomations.blocked($business, $event, R.at($in, "from"), $body)) ?? (R.t((await InstagramLink.repliedBefore($automation, R.at($in, "from")))) ? ChannelAutomations.SKIP_COOLDOWN : null));
$run = (await DB.transaction((async () => { let $run: any; if (!R.t((await InstagramLink.still($connection)))) {
return InstagramAutomations.OFF;
}
$run = (($reason == null) ? (await ChannelAutomations.reserve($business, $automation, ChannelAutomations.INSTAGRAM, R.at($in, "key"), R.at($in, "from"))) : null);
if (($run == null)) {
(await ChannelAutomations.skipped($business, $automation, ChannelAutomations.INSTAGRAM, R.at($in, "key"), R.at($in, "from"), ($reason ?? ChannelAutomations.SKIP_COOLDOWN)));
}
return ($run ?? InstagramAutomations.SKIPPED); })));
if (!R.isA($run, "App\\Models\\ChannelAutomationRun")) {
return $run;
}
return (await InstagramAutomations.deliver($business, $connection, $automation, $event, $run, $in, $body));
  }
}
R.register(InstagramAutomations)

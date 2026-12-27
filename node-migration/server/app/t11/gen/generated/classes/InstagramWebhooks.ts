// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { InstagramConnection } from './InstagramConnection.js'
import { InstagramLink } from './InstagramLink.js'
import { InstagramEvent } from './InstagramEvent.js'
import { ChannelAutomations } from './ChannelAutomations.js'
import { ChannelAutomationRun } from './ChannelAutomationRun.js'
import { Activity } from './Activity.js'
import { InstagramDataDeletion } from './InstagramDataDeletion.js'
import { Business } from './Business.js'
import { InstagramAutomations } from './InstagramAutomations.js'
import { Contention } from './Contention.js'
import { InstagramPlatform } from './InstagramPlatform.js'
import { R, F, Str, DB } from '../../runtime/index.js'

export class InstagramWebhooks {
  static fqcn = "App\\Support\\InstagramWebhooks"
  static get KEEP_DAYS(): any { return R.once(this, 'KEEP_DAYS', () => 30) }

  static base64url($v: any): any {
$v = R.s($v); 
$v = F.strtr($v, "-_", "+/");
return R.s(F.base64_decode(F.str_pad($v, R.int((F.ceil(R.div(F.strlen($v), 4)) * 4)), "="), true));
  }

  static change($change: any): any {
let $value: any, $field: any, $id: any; 
$value = R.arr((R.at($change, "value") ?? R.l()));
$field = R.s((R.at($change, "field") ?? "unknown"));
$id = R.s((R.at($value, "id") ?? (R.at($value, "comment_id") ?? "")));
return R.l($field, ((("c:" + R.s($field)) + ":") + R.s((($id !== "") ? $id : F.sha1(F.json_encode($value))))), $change);
  }

  static async connectionFor($metaUserId: any): Promise<any> {
$metaUserId = R.s($metaUserId); 
return (($metaUserId === "") ? null : (await R.call(R.call(InstagramConnection.query().where("ig_scoped_id", $metaUserId), "orWhere", ["ig_user_id", $metaUserId]), "first", [])));
  }

  static async connectionOf($entry: any): Promise<any> {
let $id: any, $found: any, $first: any, $to: any; 
$id = R.s((R.at($entry, "id") ?? ""));
$found = (($id === "") ? null : (await R.call(InstagramConnection.query().where("ig_user_id", $id), "first", [])));
if (((($found != null) || (R.at($entry, "changes") != null)) || (R.at($entry, "field") != null))) {
return $found;
}
$first = R.arr((R.at(R.arr((R.at($entry, "messaging") ?? R.l())), 0) ?? R.l()));
$to = R.s((R.at(R.at($first, "recipient"), "id") ?? ""));
return ((((R.at($first, "postback") != null) && ($to !== "")) && R.same($id, R.s((R.at(R.at($first, "sender"), "id") ?? "")))) ? (await R.call(InstagramConnection.query().where("ig_user_id", $to), "first", [])) : null);
  }

  static async deauthorize($metaUserId: any): Promise<any> {
let $connection: any; $metaUserId = R.s($metaUserId); 
$connection = (await InstagramWebhooks.connectionFor($metaUserId));
if (($connection == null)) {
return false;
}
return (await InstagramLink.release($connection, "أُلغي إذن أبعاد من إنستقرام"));
  }

  static async delete($metaUserId: any): Promise<any> {
$metaUserId = R.s($metaUserId); 
return (await DB.transaction((async () => { let $connection: any, $businessId: any, $accounts: any, $left: any; $connection = (await InstagramWebhooks.connectionFor($metaUserId));
$connection = (($connection == null) ? null : (await R.call(R.call(InstagramConnection.query().whereKey(R.prop($connection, "id")), "lockForUpdate", []), "first", [])));
$businessId = R.prop($connection, "business_id");
$accounts = F.array_values(F.array_unique(F.array_filter(R.l($metaUserId, R.s(R.prop($connection, "ig_user_id"))))));
if (($connection != null)) {
(await R.call(InstagramEvent.query().where("instagram_connection_id", R.prop($connection, "id")), "delete", []));
(await R.call(R.call(ChannelAutomationRun.query().where("business_id", $businessId), "where", ["channel", ChannelAutomations.INSTAGRAM]), "delete", []));
(await R.call($connection, "delete", []));
(await Activity.log("settings", (("إنستقرام: حُذفت بيانات الحساب @" + R.s(R.prop($connection, "username"))) + " بطلب صاحبه من Meta"), R.m(["business_id", $businessId])));
}
$left = (await InstagramWebhooks.forgetLeftovers($accounts));
$businessId ??= $left;
return (await InstagramDataDeletion.query().create(R.m(["confirmation_code", Str.upper(Str.random(12))], ["meta_user_id", F.mb_substr($metaUserId, 0, 64)], ["business_id", $businessId], ["status", InstagramDataDeletion.COMPLETED], ["completed_at", F.now()]))); })));
  }

  static async entitled($businessId: any): Promise<any> {
let $business: any; $businessId = R.int($businessId); 
$business = (await Business.query().find($businessId));
return (($business != null) && R.t((await InstagramLink.entitled($business))));
  }

  static async forgetLeftovers($accounts: any): Promise<any> {
let $left: any, $shops: any, $id: any; 
if (R.same($accounts, R.l())) {
return null;
}
$left = ((): any => InstagramEvent.query().whereIn("payload->account", $accounts));
$shops = (await R.call(R.call(R.call($left(), "distinct", []), "orderBy", ["business_id"]), "pluck", ["business_id"]));
L1: for (const [, v1] of R.each($shops)) {
$id = v1;
(await InstagramLink.forgetPeople(R.int($id), R.prop((await InstagramLink.forBusiness(R.int($id))), "connected_at")));
}
(await R.call($left(), "delete", []));
return (await R.call($shops, "first", []));
  }

  static async forgetOldRuns(): Promise<any> {

return R.add((await InstagramLink.forgetSealed()), (await InstagramLink.forgetPeople(null, R.call(F.now(), "subDays", [(R.num(InstagramWebhooks.KEEP_DAYS) - 1)]))));
  }

  static async keep($connection: any, $account: any, $time: any, $event: any, $listening: any): Promise<any> {
let _t1: any, $field: any, $key: any, $body: any, $closed: any, $row: any; $account = R.s($account); $listening = R.t($listening); 
(_t1 = $event, $field = R.at(_t1, 0), $key = R.at(_t1, 1), $body = R.at(_t1, 2), _t1);
$closed = !R.t(InstagramAutomations.answers($field, $listening));
$row = (await Contention.attempt((async () => { if (!R.t((await InstagramLink.still($connection)))) {
return null;
}
return (await InstagramEvent.query().create(R.m(["business_id", R.prop($connection, "business_id")], ["instagram_connection_id", R.prop($connection, "id")], ["event_key", F.mb_substr($key, 0, 191)], ["field", F.mb_substr($field, 0, 40)], ["counterpart", InstagramAutomations.counterpart($field, $body)], ["payload", R.add(R.m(["account", $account], ["time", $time]), $body)], ["received_at", F.now()], ["processed_at", (R.t($closed) ? F.now() : null)]))); })));
if (!R.isA($row, "App\\Models\\InstagramEvent")) {
return false;
}
if (!R.t($closed)) {
(await InstagramAutomations.queue($row));
}
return true;
  }

  static message($item: any): any {
let $field: any, $mid: any; 
$field = (((R.at($item, "postback") != null)) ? "messaging_postbacks" : (R.t((R.at(R.at($item, "message"), "is_echo") ?? false))) ? "message_echoes" : ((R.at($item, "message") != null)) ? "messages" : "messaging");
$mid = R.s((R.at(R.at($item, "message"), "mid") ?? (R.at(R.at($item, "postback"), "mid") ?? "")));
return R.l($field, ((("m:" + R.s($field)) + ":") + R.s((($mid !== "") ? $mid : F.sha1(F.json_encode($item))))), $item);
  }

  static passing($e: any): any {

return (R.isA($e, "Illuminate\\Database\\LostConnectionException") || (R.isA($e, "PDOException") && !F.in_array(F.substr(R.s(R.call($e, "getCode", [])), 0, 2), R.l("22", "23"), true)));
  }

  static async prune(): Promise<any> {

return (await R.call(InstagramEvent.query().where("received_at", "<", R.call(F.now(), "subDays", [InstagramWebhooks.KEEP_DAYS])), "delete", []));
  }

  static signatureValid($header: any, $raw: any): any {
let $given: any, $secret: any; if ($header != null) $header = R.s($header); $raw = R.s($raw); 
if ((!F.is_string($header) || !F.str_starts_with($header, "sha256="))) {
return false;
}
$given = F.substr($header, 7);
L2: for (const [, v2] of R.each(InstagramPlatform.signingSecrets())) {
$secret = v2;
if (R.t(F.hash_equals(F.hash_hmac("sha256", $raw, $secret), $given))) {
return true;
}
}
return false;
  }

  static signedRequest($signed: any): any {
let _t1: any, $sig: any, $payload: any, $decoded: any, $secret: any, $data: any; if ($signed != null) $signed = R.s($signed); 
if ((!F.is_string($signed) || (F.substr_count($signed, ".") !== 1))) {
return null;
}
(_t1 = F.explode(".", $signed, 2), $sig = R.at(_t1, 0), $payload = R.at(_t1, 1), _t1);
$decoded = InstagramWebhooks.base64url($sig);
L3: for (const [, v3] of R.each(InstagramPlatform.signingSecrets())) {
$secret = v3;
if ((($decoded !== "") && R.t(F.hash_equals(F.hash_hmac("sha256", $payload, $secret, true), $decoded)))) {
$data = F.json_decode(InstagramWebhooks.base64url($payload), true);
return ((F.is_array($data) && (F.strtoupper(R.s((R.at($data, "algorithm") ?? ""))) === "HMAC-SHA256")) ? $data : null);
}
}
return null;
  }

  static async store($payload: any): Promise<any> {
let $saved: any, $lost: any, $entry: any, $connection: any, $account: any, $listening: any, $changes: any, $kind: any, $body: any, $e: any; 
if (((R.at($payload, "object") ?? null) !== "instagram")) {
return 0;
}
$saved = 0;
$lost = null;
L4: for (const [, v4] of R.each(R.arr((R.at($payload, "entry") ?? R.l())))) {
$entry = v4;
$entry = R.arr($entry);
$connection = (await InstagramWebhooks.connectionOf($entry));
$account = R.s((R.prop($connection, "ig_user_id") ?? ""));
if ((((($connection == null) || !R.t(R.call($connection, "usable", []))) || !R.t((await InstagramPlatform.allows(R.int(R.prop($connection, "business_id")))))) || !R.t((await InstagramWebhooks.entitled(R.int(R.prop($connection, "business_id"))))))) {
continue L4;
}
$listening = (await InstagramAutomations.listening(R.int(R.prop($connection, "business_id"))));
$changes = R.cp(R.arr((R.at($entry, "changes") ?? R.l())));
if ((R.at($entry, "field") != null)) {
$changes = R.put($changes, [R.NEXT], R.m(["field", R.at($entry, "field")], ["value", (R.at($entry, "value") ?? R.l())]));
}
L5: for (const [, v5] of R.each(R.m(R.spread(F.array_map((($c: any): any => R.l("c", R.arr($c))), R.cp($changes))), R.spread(F.array_map((($m: any): any => R.l("m", R.arr($m))), R.arr((R.at($entry, "messaging") ?? R.l()))))))) {
$kind = R.at(v5, 0); $body = R.at(v5, 1);
try {
$saved = R.add($saved, (R.t((await InstagramWebhooks.keep($connection, $account, (R.at($entry, "time") ?? null), (($kind === "c") ? InstagramWebhooks.change($body) : InstagramWebhooks.message($body)), $listening))) ? 1 : 0));
} catch (err: any) {
R.fatal(err);
{
$e = err;
(R.t(InstagramWebhooks.passing($e)) ? ($lost ??= $e) : F.report($e));
}
}
}
try {
(await R.call(R.call($connection, "forceFill", [R.m(["last_webhook_at", F.now()])]), "save", []));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
}
}
}
if (($lost != null)) {
R.raise($lost);
}
return $saved;
  }
}
R.register(InstagramWebhooks)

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
import { InstagramPlatform } from './InstagramPlatform.js'
import { InstagramAutomations } from './InstagramAutomations.js'
import { Contention } from './Contention.js'
import { R, F, Str, DB } from '../../runtime/index.js'

export class InstagramWebhooks {
  static fqcn = "App\\Support\\InstagramWebhooks"
  static get KEEP_DAYS(): any { return R.once(this, 'KEEP_DAYS', () => 30) }

  static base64url($v: any): any {
$v = R.s($v); 
$v = F.strtr($v, "-_", "+/");
return R.s(F.base64_decode(F.str_pad($v, R.int((F.ceil(R.div(F.strlen($v), 4)) * 4)), "="), true));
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
(await InstagramLink.revoke($connection, "أُلغي إذن أبعاد من إنستقرام"));
return true;
  }

  static async delete($metaUserId: any): Promise<any> {
$metaUserId = R.s($metaUserId); 
return (await DB.transaction((async () => { let $connection: any, $businessId: any; $connection = (await InstagramWebhooks.connectionFor($metaUserId));
$businessId = R.prop($connection, "business_id");
if (($connection != null)) {
(await R.call(InstagramEvent.query().where("instagram_connection_id", R.prop($connection, "id")), "delete", []));
(await R.call(R.call(ChannelAutomationRun.query().where("business_id", $businessId), "where", ["channel", ChannelAutomations.INSTAGRAM]), "delete", []));
(await R.call($connection, "delete", []));
(await Activity.log("settings", (("إنستقرام: حُذفت بيانات الحساب @" + R.s(R.prop($connection, "username"))) + " بطلب صاحبه من Meta"), R.m(["business_id", $businessId])));
}
return (await InstagramDataDeletion.query().create(R.m(["confirmation_code", Str.upper(Str.random(12))], ["meta_user_id", F.mb_substr($metaUserId, 0, 64)], ["business_id", $businessId], ["status", InstagramDataDeletion.COMPLETED], ["completed_at", F.now()]))); })));
  }

  static async entitled($businessId: any): Promise<any> {
let $business: any; $businessId = R.int($businessId); 
$business = (await Business.query().find($businessId));
return (($business != null) && R.t((await InstagramLink.entitled($business))));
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
L1: for (const [, v1] of R.each(InstagramPlatform.signingSecrets())) {
$secret = v1;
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
L2: for (const [, v2] of R.each(InstagramPlatform.signingSecrets())) {
$secret = v2;
if ((($decoded !== "") && R.t(F.hash_equals(F.hash_hmac("sha256", $payload, $secret, true), $decoded)))) {
$data = F.json_decode(InstagramWebhooks.base64url($payload), true);
return ((F.is_array($data) && (F.strtoupper(R.s((R.at($data, "algorithm") ?? ""))) === "HMAC-SHA256")) ? $data : null);
}
}
return null;
  }

  static async store($payload: any): Promise<any> {
let $saved: any, $entry: any, $connection: any, $account: any, $events: any, $listening: any, $changes: any, $change: any, $value: any, $field: any, $id: any, $item: any, $mid: any, $key: any, $body: any, $row: any; 
if (((R.at($payload, "object") ?? null) !== "instagram")) {
return 0;
}
$saved = 0;
L3: for (const [, v3] of R.each(R.arr((R.at($payload, "entry") ?? R.l())))) {
$entry = v3;
$entry = R.arr($entry);
$connection = (await InstagramWebhooks.connectionOf($entry));
$account = R.s((R.prop($connection, "ig_user_id") ?? ""));
if ((((($connection == null) || !R.t(R.call($connection, "usable", []))) || !R.t((await InstagramPlatform.allows(R.int(R.prop($connection, "business_id")))))) || !R.t((await InstagramWebhooks.entitled(R.int(R.prop($connection, "business_id"))))))) {
continue L3;
}
$events = R.l();
$listening = (await InstagramAutomations.listening(R.int(R.prop($connection, "business_id"))));
$changes = R.cp(R.arr((R.at($entry, "changes") ?? R.l())));
if ((R.at($entry, "field") != null)) {
$changes = R.put($changes, [R.NEXT], R.m(["field", R.at($entry, "field")], ["value", (R.at($entry, "value") ?? R.l())]));
}
L4: for (const [, v4] of R.each($changes)) {
$change = v4;
$value = R.arr((R.at($change, "value") ?? R.l()));
$field = R.s((R.at($change, "field") ?? "unknown"));
$id = R.s((R.at($value, "id") ?? (R.at($value, "comment_id") ?? "")));
$events = R.put($events, [R.NEXT], R.l($field, ((("c:" + R.s($field)) + ":") + R.s((($id !== "") ? $id : F.sha1(F.json_encode($value))))), $change));
}
L5: for (const [, v5] of R.each(R.arr((R.at($entry, "messaging") ?? R.l())))) {
$item = v5;
$item = R.arr($item);
$field = (((R.at($item, "postback") != null)) ? "messaging_postbacks" : (R.t((R.at(R.at($item, "message"), "is_echo") ?? false))) ? "message_echoes" : ((R.at($item, "message") != null)) ? "messages" : "messaging");
$mid = R.s((R.at(R.at($item, "message"), "mid") ?? (R.at(R.at($item, "postback"), "mid") ?? "")));
$events = R.put($events, [R.NEXT], R.l($field, ((("m:" + R.s($field)) + ":") + R.s((($mid !== "") ? $mid : F.sha1(F.json_encode($item))))), $item));
}
L6: for (const [, v6] of R.each($events)) {
$field = R.at(v6, 0); $key = R.at(v6, 1); $body = R.at(v6, 2);
$row = (await Contention.attempt((($connection: any, $key: any, $field: any, $body: any, $account: any, $entry: any): any => (async () => (await InstagramEvent.query().create(R.m(["business_id", R.prop($connection, "business_id")], ["instagram_connection_id", R.prop($connection, "id")], ["event_key", F.mb_substr($key, 0, 191)], ["field", F.mb_substr($field, 0, 40)], ["counterpart", InstagramAutomations.counterpart($field, R.arr($body))], ["payload", R.add(R.m(["account", $account], ["time", (R.at($entry, "time") ?? null)]), R.arr($body))], ["received_at", F.now()])))))($connection, $key, $field, $body, $account, $entry)));
if (!R.isA($row, "App\\Models\\InstagramEvent")) {
continue L6;
}
(($saved = R.num($saved) + 1) - 1);
(await InstagramAutomations.queue($row, $listening));
}
(await R.call(R.call($connection, "forceFill", [R.m(["last_webhook_at", F.now()])]), "save", []));
}
return $saved;
  }
}
R.register(InstagramWebhooks)

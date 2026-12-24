// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { Activity } from './Activity.js'
import { WhatsAppChatMessage } from './WhatsAppChatMessage.js'
import { WhatsAppChatAttachment } from './WhatsAppChatAttachment.js'
import { CrmWhatsApp } from './CrmWhatsApp.js'
import { WhatsAppInbox } from './WhatsAppInbox.js'
import { WhatsAppContact } from './WhatsAppContact.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { Contention } from './Contention.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { Business } from './Business.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppEmbeddedSignup } from './WhatsAppEmbeddedSignup.js'
import { RequestWhatsAppCoexistenceSync } from './RequestWhatsAppCoexistenceSync.js'
import { WhatsAppChat } from './WhatsAppChat.js'
import { R, F, DB, Carbon } from '../../runtime/index.js'

export class WhatsAppCoexistence {
  static fqcn = "App\\Support\\WhatsAppCoexistence"
  static get FIELDS(): any { return R.once(this, 'FIELDS', () => R.l(WhatsAppCoexistence.ACCOUNT_UPDATE, WhatsAppCoexistence.HISTORY, WhatsAppCoexistence.CONTACTS, WhatsAppCoexistence.ECHOES)) }
  static get ACCOUNT_UPDATE(): any { return R.once(this, 'ACCOUNT_UPDATE', () => "account_update") }
  static get SYNC_ORDER(): any { return R.once(this, 'SYNC_ORDER', () => R.l(WhatsAppCoexistence.CONTACTS, WhatsAppCoexistence.HISTORY)) }
  static get EXPIRED(): any { return R.once(this, 'EXPIRED', () => "expired") }
  static get FAILED(): any { return R.once(this, 'FAILED', () => "failed") }
  static get BUSY(): any { return R.once(this, 'BUSY', () => "busy") }
  static get ECHOES(): any { return R.once(this, 'ECHOES', () => "smb_message_echoes") }
  static get HISTORY(): any { return R.once(this, 'HISTORY', () => "history") }
  static get CONTACTS(): any { return R.once(this, 'CONTACTS', () => "smb_app_state_sync") }
  static get PARTNER_REMOVED(): any { return R.once(this, 'PARTNER_REMOVED', () => "PARTNER_REMOVED") }
  static get OFFBOARDED(): any { return R.once(this, 'OFFBOARDED', () => "ACCOUNT_OFFBOARDED") }
  static get RECONNECTED(): any { return R.once(this, 'RECONNECTED', () => "ACCOUNT_RECONNECTED") }
  static get UNLINKED(): any { return R.once(this, 'UNLINKED', () => "coexistence_unlinked") }
  static get HISTORY_DECLINED(): any { return R.once(this, 'HISTORY_DECLINED', () => 2593109) }
  static get DONE(): any { return R.once(this, 'DONE', () => "done") }
  static get SYNC_HOURS(): any { return R.once(this, 'SYNC_HOURS', () => 24) }
  static get CLAIM_MINUTES(): any { return R.once(this, 'CLAIM_MINUTES', () => 10) }
  static get CALLED(): any { return R.once(this, 'CALLED', () => "called") }
  static get FIELDS(): any { return R.once(this, 'FIELDS', () => R.l(WhatsAppCoexistence.ACCOUNT_UPDATE, WhatsAppCoexistence.HISTORY, WhatsAppCoexistence.CONTACTS, WhatsAppCoexistence.ECHOES)) }
  static get KEY(): any { return R.once(this, 'KEY', () => "coexistence_sync") }
  static get PHONE_SENDER(): any { return R.once(this, 'PHONE_SENDER', () => "تطبيق واتساب للأعمال") }
  static get REASONS(): any { return R.once(this, 'REASONS', () => R.m(["PRIMARY_INACTIVITY", "لم يُفتح تطبيق واتساب للأعمال على الهاتف نحو 14 يومًا"], ["COMPANION_INACTIVITY", "لم يُستعمل جهازٌ مرتبطٌ نحو 30 يومًا"], ["ACCOUNT_DISCONNECTED", "فُصل الحساب من التطبيق أو حُذف"], ["BUSINESS_DOWNGRADE", "سُجّل الرقم في واتساب العاديّ بدل واتساب للأعمال"], ["CHANGE_NUMBER", "تغيّر رقم الحساب في التطبيق"], ["USER_RE_REGISTERED", "أُعيد تسجيل الرقم على جهازٍ آخر"])) }

  static async account($wabaId: any, $value: any): Promise<any> {
let $event: any, $waba: any, $touched: any, $links: any, $c: any, $reason: any; $wabaId = R.s($wabaId); 
$event = R.s((R.at($value, "event") ?? ""));
$waba = R.s((R.at(R.at($value, "waba_info"), "waba_id") ?? $wabaId));
if ((($waba === "") || !F.in_array($event, R.l(WhatsAppCoexistence.PARTNER_REMOVED, WhatsAppCoexistence.OFFBOARDED, WhatsAppCoexistence.RECONNECTED), true))) {
return 0;
}
$touched = 0;
$links = (await R.call(R.call(R.call(WhatsAppConnection.query().where("waba_id", $waba), "where", ["owner_type", WhatsAppMode.OWNER_BUSINESS]), "where", ["status", "!=", WhatsAppConnection.INACTIVE]), "get", []));
L1: for (const [, v1] of R.each($links)) {
$c = v1;
if (R.t(WhatsAppOwnApp.is($c))) {
continue L1;
}
$reason = R.s((R.at(R.at($value, "disconnection_info"), "reason") ?? ""));
(await WhatsAppCoexistence.patch($c, (($reason: any): any => (($s: any): any => { $s = R.cp($s); $s = R.put($s, ["account_event"], R.m(["event", $event], ["reason", (($reason !== "") ? F.mb_substr($reason, 0, 60) : null)], ["by", (F.filled((R.at(R.at($value, "disconnection_info"), "initiated_by") ?? null)) ? F.mb_substr(R.s(R.at(R.at($value, "disconnection_info"), "initiated_by")), 0, 20) : null)], ["at", R.call(F.now(), "toIso8601String", [])]));
return $s; }))($reason)));
if (!R.same($event, WhatsAppCoexistence.RECONNECTED)) {
(await R.call(WhatsAppConnection.query().whereKey(R.prop($c, "id")), "update", [R.m(["status", WhatsAppConnection.ERROR], ["last_error_code", WhatsAppCoexistence.UNLINKED], ["last_error_message", F.mb_substr((R.s($event) + R.s((($reason !== "") ? (" · " + R.s($reason)) : ""))), 0, 500)], ["last_error_at", F.now()])]));
(await Activity.log("settings", ((("واتساب — انفصل رقم المتجر عن أبعاد من جهة التطبيق (" + R.s($event)) + R.s((($reason !== "") ? (" · " + R.s($reason)) : ""))) + ")"), R.m(["business_id", R.int(R.prop($c, "business_id"))])));
}
(($touched = R.num($touched) + 1) - 1);
}
return $touched;
  }

  static applies($c: any): any {

return ((((($c != null) && R.t(R.prop($c, "coexistence"))) && R.same(R.prop($c, "owner_type"), WhatsAppMode.OWNER_BUSINESS)) && F.filled(R.prop($c, "business_id"))) && !R.t(WhatsAppOwnApp.is($c)));
  }

  static async attach($business: any, $c: any, $m: any): Promise<any> {
let $wamid: any, $type: any, $part: any, $row: any, _t1: any, $file: any; 
$wamid = F.trim(R.s((R.at($m, "id") ?? "")));
$type = R.s((R.at($m, "type") ?? ""));
$part = R.arr((R.at($m, $type) ?? R.l()));
if ((($wamid === "") || F.blank((R.at($part, "id") ?? null)))) {
return false;
}
$row = (await R.call(R.call(WhatsAppChatMessage.query().where("business_id", R.prop($business, "id")), "where", ["wamid", $wamid]), "first", []));
if ((($row == null) || R.t((await R.call(WhatsAppChatAttachment.query().where("message_id", R.prop($row, "id")), "exists", []))))) {
return false;
}
(_t1 = (await CrmWhatsApp.inbound($c, $m, true)), $file = R.at(_t1, 2), _t1);
if (($file == null)) {
return false;
}
(await WhatsAppInbox.keep($row, R.at($file, "contents"), R.at($file, "mime"), R.at($file, "name")));
return true;
  }

  static async contacts($c: any, $value: any): Promise<any> {
let $changed: any, $item: any, $contact: any, $user: any, $key: any; 
if (!R.t(WhatsAppCoexistence.applies($c))) {
return 0;
}
$changed = 0;
L2: for (const [, v2] of R.each(R.arr((R.at($value, "state_sync") ?? R.l())))) {
$item = v2;
$item = R.arr($item);
$contact = R.arr((R.at($item, "contact") ?? R.l()));
$user = F.trim(R.s((R.at($contact, "user_id") ?? "")));
if ((((R.at($item, "type") ?? "") !== "contact") || ($user === ""))) {
continue L2;
}
$key = R.m(["business_id", R.int(R.prop($c, "business_id"))], ["user_id", F.mb_substr($user, 0, 100)]);
if (((R.at($item, "action") ?? "") === "remove")) {
$changed = R.add($changed, (await R.call(R.call(WhatsAppContact.query().where($key), "whereNull", ["removed_at"]), "update", [R.m(["removed_at", F.now()], ["updated_at", F.now()])])));
continue L2;
}
(await Contention.retry((($key: any, $contact: any): any => (async () => (await WhatsAppContact.query().updateOrCreate($key, R.m(["whatsapp_connection_id", R.prop($c, "id")], ["phone", WhatsAppPhone.normalize((R.at($contact, "phone_number") ?? null))], ["full_name", (F.filled((R.at($contact, "full_name") ?? null)) ? F.mb_substr(R.s(R.at($contact, "full_name")), 0, 150) : null)], ["first_name", (F.filled((R.at($contact, "first_name") ?? null)) ? F.mb_substr(R.s(R.at($contact, "first_name")), 0, 100) : null)], ["removed_at", null], ["synced_at", F.now()])))))($key, $contact)));
(($changed = R.num($changed) + 1) - 1);
}
return $changed;
  }

  static async echoes($c: any, $value: any): Promise<any> {
let $business: any, $written: any, $echo: any, $to: any; 
if ((($business = (await WhatsAppCoexistence.inboxFor($c))) == null)) {
return 0;
}
$written = 0;
L3: for (const [, v3] of R.each(R.arr((R.at($value, "message_echoes") ?? R.l())))) {
$echo = v3;
$echo = R.arr($echo);
$to = WhatsAppPhone.normalize((R.at($echo, "to") ?? null));
if (($to == null)) {
continue L3;
}
$written = R.add($written, R.int((await WhatsAppCoexistence.write($business, $c, $to, $echo, WhatsAppChatMessage.OUT, WhatsAppStatus.SENT, null))));
}
return $written;
  }

  static async history($c: any, $value: any): Promise<any> {
let $own: any, $business: any, $written: any, $block: any, $error: any, $meta: any, $progress: any, $thread: any, $phone: any, $m: any, $mine: any; 
$own = WhatsAppPhone.normalize((R.at(R.at($value, "metadata"), "display_phone_number") ?? R.prop($c, "display_phone_number")));
$business = (await WhatsAppCoexistence.inboxFor($c));
$written = 0;
L4: for (const [, v4] of R.each(R.arr((R.at($value, "history") ?? R.l())))) {
$block = v4;
$block = R.arr($block);
L5: for (const [, v5] of R.each(R.arr((R.at($block, "errors") ?? R.l())))) {
$error = v5;
if (R.same(R.int((R.at($error, "code") ?? 0)), WhatsAppCoexistence.HISTORY_DECLINED)) {
(await WhatsAppCoexistence.patch($c, (($s: any): any => { let _t1c1: any; $s = R.cp($s); (R.at($s, "history_declined_at") ?? (_t1c1 = R.call(F.now(), "toIso8601String", []), $s = R.put($s, ["history_declined_at"], _t1c1), _t1c1));
return $s; })));
}
}
$meta = R.arr((R.at($block, "metadata") ?? R.l()));
if ((R.at($meta, "progress") != null)) {
$progress = F.max(0, F.min(100, R.int(R.at($meta, "progress"))));
(await WhatsAppCoexistence.patch($c, (($progress: any, $meta: any): any => (($s: any): any => { $s = R.cp($s); $s = R.put($s, ["history_progress"], R.cp(F.max(R.int((R.at($s, "history_progress") ?? 0)), $progress)));
$s = R.put($s, ["history_phase"], R.int((R.at($meta, "phase") ?? 0)));
$s = R.put($s, ["history_at"], R.cp(R.call(F.now(), "toIso8601String", [])));
return $s; }))($progress, $meta)));
}
if (($business == null)) {
continue L4;
}
L6: for (const [, v6] of R.each(R.arr((R.at($block, "threads") ?? R.l())))) {
$thread = v6;
$thread = R.arr($thread);
$phone = WhatsAppPhone.normalize((R.at($thread, "id") ?? (R.at(R.at($thread, "context"), "wa_id") ?? null)));
if (($phone == null)) {
continue L6;
}
L7: for (const [, v7] of R.each(R.arr((R.at($thread, "messages") ?? R.l())))) {
$m = v7;
$m = R.arr($m);
$mine = (($own != null) && R.same(WhatsAppPhone.normalize((R.at($m, "from") ?? null)), $own));
$written = R.add($written, R.int((await WhatsAppCoexistence.write($business, $c, $phone, $m, (R.t($mine) ? WhatsAppChatMessage.OUT : WhatsAppChatMessage.IN), (R.t($mine) ? WhatsAppCoexistence.sentStatus(R.s((R.at(R.at($m, "history_context"), "status") ?? ""))) : WhatsAppChatMessage.HISTORY), null))));
}
}
}
if (($business != null)) {
L8: for (const [, v8] of R.each(R.arr((R.at($value, "messages") ?? R.l())))) {
$m = v8;
$written = R.add($written, R.int((await WhatsAppCoexistence.attach($business, $c, R.arr($m)))));
}
}
return $written;
  }

  static async inboxFor($c: any): Promise<any> {
let $business: any; 
if (((!R.t(WhatsAppCoexistence.applies($c)) || R.same(R.prop($c, "status"), WhatsAppConnection.INACTIVE)) || F.blank(R.prop($c, "phone_number_id")))) {
return null;
}
$business = (await Business.query().find(R.prop($c, "business_id")));
return ((R.t((await WhatsAppInbox.available($business))) && R.same(R.prop((await WhatsAppConnections.forBusinessKind(R.int(R.prop($c, "business_id")), R.call($c, "kind", []))), "id"), R.prop($c, "id"))) ? $business : null);
  }

  static async patch($c: any, $fn: any): Promise<any> {

return (await DB.transaction((async () => { let $row: any, $meta: any, $state: any; $row = (await R.call(R.call(WhatsAppConnection.query().whereKey(R.prop($c, "id")), "lockForUpdate", []), "first", []));
if (($row == null)) {
return R.l();
}
$meta = R.cp(R.arr(R.prop($row, "metadata")));
$state = R.arr((await R.fn($fn)(R.arr((R.at($meta, WhatsAppCoexistence.KEY) ?? R.l())))));
$meta = R.put($meta, [WhatsAppCoexistence.KEY], R.cp($state));
(await R.call(R.call($row, "forceFill", [R.m(["metadata", R.cp($meta)])]), "save", []));
R.call($c, "setAttribute", ["metadata", R.cp($meta)]);
R.call($c, "syncOriginalAttribute", ["metadata"]);
return $state; })));
  }

  static async repliedFromPhone($businessId: any, $phone: any, $hours: any): Promise<any> {
$businessId = R.int($businessId); if ($phone != null) $phone = R.s($phone); $hours = R.int($hours); 
$phone = WhatsAppPhone.normalize($phone);
if ((($phone == null) || (R.cmp($hours, 0) <= 0))) {
return false;
}
return (await R.call(R.call(R.call(R.call(R.call(R.call(R.call(WhatsAppChatMessage.query(), "join", ["whatsapp_chats as c", "c.id", "=", "whatsapp_chat_messages.chat_id"]), "where", ["whatsapp_chat_messages.business_id", $businessId]), "where", ["c.customer_phone", $phone]), "where", ["whatsapp_chat_messages.direction", WhatsAppChatMessage.OUT]), "where", ["whatsapp_chat_messages.sender_name", WhatsAppCoexistence.PHONE_SENDER]), "where", ["whatsapp_chat_messages.sent_at", ">", R.call(F.now(), "subHours", [$hours])]), "exists", []));
  }

  static async request($c: any, $type: any): Promise<any> {
let $go: any, $r: any; $type = R.s($type); 
if ((!F.in_array($type, WhatsAppCoexistence.SYNC_ORDER, true) || !R.t(WhatsAppCoexistence.applies($c)))) {
return WhatsAppCoexistence.DONE;
}
$go = WhatsAppCoexistence.DONE;
(await WhatsAppCoexistence.patch($c, (($s: any): any => { let $t: any, $started: any, _t1c1: any; $s = R.cp($s); $t = R.cp(R.arr((R.at($s, $type) ?? R.l())));
if (F.filled((R.at($t, "request_id") ?? null))) {
$go = WhatsAppCoexistence.DONE;
return $s;
}
$started = ((R.at($s, "started_at") != null) ? Carbon.parse(R.at($s, "started_at")) : null);
if ((($started == null) || R.t(R.call(R.call(R.call($started, "copy", []), "addHours", [WhatsAppCoexistence.SYNC_HOURS]), "isPast", [])))) {
(R.at($s, "expired_at") ?? (_t1c1 = R.call(F.now(), "toIso8601String", []), $s = R.put($s, ["expired_at"], _t1c1), _t1c1));
$go = WhatsAppCoexistence.EXPIRED;
return $s;
}
if ((F.filled((R.at($t, "claimed_at") ?? null)) && R.t(R.call(Carbon.parse(R.at($t, "claimed_at")), "gt", [R.call(F.now(), "subMinutes", [WhatsAppCoexistence.CLAIM_MINUTES])])))) {
$go = WhatsAppCoexistence.BUSY;
return $s;
}
$t = R.put($t, ["claimed_at"], R.cp(R.call(F.now(), "toIso8601String", [])));
$s = R.put($s, [$type], R.cp($t));
$go = WhatsAppCoexistence.CALLED;
return $s; })));
if (!R.same($go, WhatsAppCoexistence.CALLED)) {
return $go;
}
$r = (await WhatsAppEmbeddedSignup.smbAppData(R.s(R.prop($c, "phone_number_id")), R.s(R.prop($c, "access_token")), $type));
(await WhatsAppCoexistence.patch($c, (($s: any): any => { let $t: any; $s = R.cp($s); $t = R.cp(R.arr((R.at($s, $type) ?? R.l())));
$t = R.put($t, ["claimed_at"], null);
if (R.t(R.at($r, "ok"))) {
$t = R.put($t, ["request_id"], R.cp(R.at($r, "request_id")));
$t = R.put($t, ["requested_at"], R.cp(R.call(F.now(), "toIso8601String", [])));
$t = R.put($t, ["error"], null);
} else {
$t = R.put($t, ["error"], R.cp(F.mb_substr(F.trim((R.s((R.t(R.at($r, "code")) ? (R.s(R.at($r, "code")) + " · ") : "")) + R.s(R.at($r, "message")))), 0, 300)));
$t = R.put($t, ["error_at"], R.cp(R.call(F.now(), "toIso8601String", [])));
}
$s = R.put($s, [$type], R.cp($t));
return $s; })));
return (R.t(R.at($r, "ok")) ? WhatsAppCoexistence.DONE : WhatsAppCoexistence.FAILED);
  }

  static sentStatus($status: any): any {
let _t1: any; $status = R.s($status); 
return (_t1 = $status, (_t1 === "read" || _t1 === "played") ? WhatsAppStatus.READ : (_t1 === "delivered") ? WhatsAppStatus.DELIVERED : (_t1 === "error") ? WhatsAppStatus.FAILED : WhatsAppStatus.SENT);
  }

  static async start($c: any): Promise<any> {

if (!R.t(WhatsAppCoexistence.applies($c))) {
return null;
}
(await WhatsAppCoexistence.patch($c, ((): any => R.m(["started_at", R.call(F.now(), "toIso8601String", [])]))));
(await R.dispatch(new RequestWhatsAppCoexistenceSync(R.int(R.prop($c, "id"))), [["onQueue", [R.s(F.config("whatsapp.queue", "whatsapp"))]]]));
  }

  static state($c: any): any {

return R.arr((R.at(R.arr(R.prop($c, "metadata")), WhatsAppCoexistence.KEY) ?? R.l()));
  }

  static async view($c: any): Promise<any> {
let $s: any, $started: any, $expired: any, $step: any, $contacts: any, $history: any, $progress: any, $event: any, $unlinked: any; 
if (!R.t(WhatsAppCoexistence.applies($c))) {
return null;
}
$s = WhatsAppCoexistence.state($c);
$started = ((R.at($s, "started_at") != null) ? Carbon.parse(R.at($s, "started_at")) : null);
$expired = (($started != null) && R.t(R.call(R.call(R.call($started, "copy", []), "addHours", [WhatsAppCoexistence.SYNC_HOURS]), "isPast", [])));
$step = (($type: any): any => { let $t: any; $type = R.s($type); $t = R.arr((R.at($s, $type) ?? R.l()));
return ((F.filled((R.at($t, "request_id") ?? null))) ? R.m(["state", "requested"], ["error", null]) : (R.t($expired)) ? R.m(["state", "expired"], ["error", (R.at($t, "error") ?? null)]) : (F.filled((R.at($t, "error") ?? null))) ? R.m(["state", "failed"], ["error", R.at($t, "error")]) : R.m(["state", "pending"], ["error", null])); });
$contacts = $step(WhatsAppCoexistence.CONTACTS);
$history = R.cp($step(WhatsAppCoexistence.HISTORY));
$progress = ((R.at($s, "history_progress") != null) ? R.int(R.at($s, "history_progress")) : null);
if (F.filled((R.at($s, "history_declined_at") ?? null))) {
$history = R.put($history, ["state"], "declined");
} else if (($progress != null)) {
$history = R.put($history, ["state"], R.cp(((R.cmp($progress, 100) >= 0) ? "done" : "importing")));
}
$event = R.arr((R.at($s, "account_event") ?? R.l()));
$unlinked = ((F.in_array((R.at($event, "event") ?? null), R.l(WhatsAppCoexistence.PARTNER_REMOVED, WhatsAppCoexistence.OFFBOARDED), true) && R.same(R.prop($c, "last_error_code"), WhatsAppCoexistence.UNLINKED)) ? R.m(["event", R.s(R.at($event, "event"))], ["reason", (R.at(WhatsAppCoexistence.REASONS, (R.at($event, "reason") ?? "")) ?? null)], ["at", R.s(R.at($event, "at"))]) : null);
return R.m(["started_at", R.call($started, "toIso8601String", [], true)], ["deadline", R.call(R.call(R.call($started, "copy", [], true), "addHours", [WhatsAppCoexistence.SYNC_HOURS], true), "toIso8601String", [], true)], ["contacts", R.add($contacts, R.m(["count", (await R.call(R.call(WhatsAppContact.query().where("business_id", R.prop($c, "business_id")), "whereNull", ["removed_at"]), "count", []))]))], ["history", R.add($history, R.m(["progress", $progress]))], ["unlinked", $unlinked]);
  }

  static async write($business: any, $c: any, $phone: any, $m: any, $direction: any, $status: any, $profileName: any): Promise<any> {
let $wamid: any, _t1: any, $body: any, $mediaType: any, $file: any, $at: any, $chat: any, $row: any; $phone = R.s($phone); $direction = R.s($direction); $status = R.s($status); if ($profileName != null) $profileName = R.s($profileName); 
$wamid = F.trim(R.s((R.at($m, "id") ?? "")));
if ((($wamid === "") || R.t((await R.call(WhatsAppChatMessage.query().where("wamid", $wamid), "exists", []))))) {
return false;
}
(_t1 = (await CrmWhatsApp.inbound($c, $m, true)), $body = R.at(_t1, 0), $mediaType = R.at(_t1, 1), $file = R.at(_t1, 2), _t1);
$at = ((R.at($m, "timestamp") != null) ? R.call(F.now(), "setTimestamp", [R.int(R.at($m, "timestamp"))]) : F.now());
$at = (R.t(R.call($at, "isFuture", [])) ? F.now() : $at);
$chat = (await Contention.retry((async () => (await WhatsAppChat.query().firstOrCreate(R.m(["business_id", R.prop($business, "id")], ["phone_number_id", R.s(R.prop($c, "phone_number_id"))], ["customer_phone", $phone]), R.m(["whatsapp_connection_id", R.prop($c, "id")], ["source_mode", WhatsAppMode.BUSINESS_OWN]))))));
$row = (await Contention.attempt((($at: any): any => (async () => { let $row: any, $newer: any; $row = (await WhatsAppChatMessage.query().create(R.m(["business_id", R.prop($business, "id")], ["chat_id", R.prop($chat, "id")], ["direction", $direction], ["body", $body], ["media_type", $mediaType], ["wamid", $wamid], ["whatsapp_connection_id", R.prop($c, "id")], ["phone_number_id", R.s(R.prop($c, "phone_number_id"))], ["sender_name", (R.same($direction, WhatsAppChatMessage.OUT) ? WhatsAppCoexistence.PHONE_SENDER : null)], ["status", $status], ["received_at", (R.same($direction, WhatsAppChatMessage.IN) ? $at : null)], ["sent_at", (R.same($direction, WhatsAppChatMessage.OUT) ? $at : null)], ["created_at", $at])));
if (($file != null)) {
(await WhatsAppInbox.keep($row, R.at($file, "contents"), R.at($file, "mime"), R.at($file, "name")));
}
$newer = ((R.prop($chat, "last_message_at") == null) || R.t(R.call(R.prop($chat, "last_message_at"), "lte", [$at])));
(await R.call(R.call($chat, "forceFill", [F.array_filter(R.m(["whatsapp_connection_id", R.prop($c, "id")], ["profile_name", ((F.blank(R.prop($chat, "profile_name")) && F.filled($profileName)) ? F.mb_substr(R.s($profileName), 0, 150) : null)], ["last_message_at", (R.t($newer) ? $at : null)], ["last_preview", (R.t($newer) ? WhatsAppInbox.preview($body) : null)], ["last_direction", (R.t($newer) ? $direction : null)], ["customer_id", (R.prop($chat, "customer_id") ?? (await WhatsAppInbox.customerFor(R.prop($business, "id"), R.s(R.prop($chat, "customer_phone")))))]), (($v: any): any => ($v != null)))]), "save", []));
return $row; }))($at)));
return ($row != null);
  }
}
R.register(WhatsAppCoexistence)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppMedia } from './WhatsAppMedia.js'
import { SupportAttachment } from './SupportAttachment.js'
import { SupportRead } from './SupportRead.js'
import { SupportMessage } from './SupportMessage.js'
import { SupportConversation } from './SupportConversation.js'
import { SupportWhatsApp } from './SupportWhatsApp.js'
import { R, F, Str, Storage, DB } from '../../runtime/index.js'

export class Support {
  static fqcn = "App\\Support\\Support"
  static get STATUSES(): any { return R.once(this, 'STATUSES', () => R.l("new", "open", "waiting_customer", "waiting_abaad", "resolved", "closed")) }
  static get PRIORITIES(): any { return R.once(this, 'PRIORITIES', () => R.l("low", "normal", "high", "urgent")) }
  static get MAX_FILES(): any { return R.once(this, 'MAX_FILES', () => WhatsAppMedia.MAX_FILES) }
  static get MAX_KB(): any { return R.once(this, 'MAX_KB', () => WhatsAppMedia.MAX_KB) }
  static get EXTENSIONS(): any { return R.once(this, 'EXTENSIONS', () => WhatsAppMedia.EXTENSIONS) }
  static get LIVE(): any { return R.once(this, 'LIVE', () => R.l("new", "open", "waiting_abaad")) }
  static get ALWAYS_ON(): any { return R.once(this, 'ALWAYS_ON', () => R.l("in_app")) }
  static get CHANNELS(): any { return R.once(this, 'CHANNELS', () => R.l("in_app", "whatsapp", "email", "instagram", "facebook")) }

  static async attach($message: any, $file: any): Promise<any> {
let $path: any; 
$path = (await R.call($file, "store", [("support/" + R.s(R.prop($message, "conversation_id"))), "local"]));
return (await SupportAttachment.query().create(R.m(["message_id", R.prop($message, "id")], ["disk", "local"], ["path", $path], ["name", R.call($file, "getClientOriginalName", [])], ["mime", R.call($file, "getClientMimeType", [])], ["size", R.call($file, "getSize", [])])));
  }

  static async attachBytes($message: any, $contents: any, $mime: any, $name: any): Promise<any> {
let $path: any; $contents = R.s($contents); $mime = R.s($mime); $name = R.s($name); 
$path = ((((("support/" + R.s(R.prop($message, "conversation_id"))) + "/") + R.s(Str.random(40))) + ".") + R.s(WhatsAppMedia.suffix($mime)));
R.call(Storage.disk("local"), "put", [$path, $contents]);
return (await SupportAttachment.query().create(R.m(["message_id", R.prop($message, "id")], ["disk", "local"], ["path", $path], ["name", F.mb_substr($name, 0, 240)], ["mime", $mime], ["size", F.strlen($contents)])));
  }

  static async businessBadge($user: any): Promise<any> {

if ((R.prop($user, "business_id") == null)) {
return 0;
}
return (await R.call(R.call(Support.visibleTo($user), "whereExists", [(($q: any): any => R.call(R.call(R.call(R.call(R.call(R.call($q, "selectRaw", [1]), "from", ["support_messages"]), "whereColumn", ["support_messages.conversation_id", "support_conversations.id"]), "where", ["support_messages.is_internal", false]), "where", ["support_messages.sender_scope", "platform"]), "whereRaw", ["support_messages.id > coalesce((select last_read_message_id from support_reads\n                     where support_reads.conversation_id = support_conversations.id\n                       and support_reads.user_id = ?), 0)", R.l(R.prop($user, "id"))]))]), "count", []));
  }

  static async businessReplied($conversation: any, $user: any, $body: any, $externalId: any = null): Promise<any> {
let $was: any, $message: any; $body = R.s($body); if ($externalId != null) $externalId = R.s($externalId); 
$was = R.prop($conversation, "status");
$message = (await Support.say($conversation, $user, "business", $body, undefined, undefined, undefined, $externalId));
(await R.call(R.call($conversation, "forceFill", [R.m(["status", "waiting_abaad"], ["resolved_at", null], ["closed_at", null])]), "save", []));
if (F.in_array($was, R.l("resolved", "closed"), true)) {
(await Support.say($conversation, null, "system", null, false, "reopened", R.m(["from", $was])));
}
return $message;
  }

  static channelLabel($channel: any): any {
let _t1: any; $channel = R.s($channel); 
return F.__((_t1 = $channel, (_t1 === "in_app") ? "داخل أبعاد" : (_t1 === "whatsapp") ? "واتساب" : (_t1 === "email") ? "البريد الإلكتروني" : (_t1 === "instagram") ? "إنستغرام" : (_t1 === "facebook") ? "فيسبوك" : $channel));
  }

  static async digest($ids: any, $user: any, $asPlatform: any): Promise<any> {
let $read: any, $unread: any, $previews: any, $out: any, $id: any; $asPlatform = R.t($asPlatform); 
if (R.same($ids, R.l())) {
return R.l();
}
$read = (await R.call(R.call(SupportRead.query().whereIn("conversation_id", $ids), "where", ["user_id", R.prop($user, "id")]), "pluck", ["last_read_message_id", "conversation_id"]));
$unread = (await R.call(R.call((await R.call(R.call(R.call(SupportMessage.query().whereIn("conversation_id", $ids), "when", [$asPlatform, (($q: any): any => R.call($q, "where", ["sender_scope", "business"]))]), "when", [!R.t($asPlatform), (($q: any): any => R.call(R.call($q, "where", ["is_internal", false]), "where", ["sender_scope", "!=", "business"]))]), "get", [R.l("id", "conversation_id")])), "groupBy", ["conversation_id"]), "map", [(async ($rows: any, $cid: any) => (await R.call(R.call($rows, "where", ["id", ">", R.int((R.at($read, $cid) ?? 0))]), "count", [])))]));
$previews = (await R.call(R.call((await R.call(R.call(R.call(R.call(SupportMessage.query().whereIn("conversation_id", $ids), "whereNull", ["event"]), "where", ["is_internal", false]), "orderByDesc", ["id"]), "get", [R.l("conversation_id", "body")])), "groupBy", ["conversation_id"]), "map", [(async ($rows: any) => R.s((R.prop((await R.call($rows, "first", [])), "body") ?? "")))]));
$out = R.l();
L1: for (const [, v1] of R.each($ids)) {
$id = v1;
$out = R.put($out, [$id], R.m(["preview", F.mb_substr((R.at($previews, $id) ?? ""), 0, 80)], ["unread", R.int((R.at($unread, $id) ?? 0))]));
}
return $out;
  }

  static fileRules($field: any): any {
$field = R.s($field); 
return WhatsAppMedia.rules($field);
  }

  static async markRead($conversation: any, $user: any): Promise<any> {
let $last: any; 
$last = R.int((await R.call(SupportMessage.query().where("conversation_id", R.prop($conversation, "id")), "max", ["id"])));
(await SupportRead.query().updateOrCreate(R.m(["conversation_id", R.prop($conversation, "id")], ["user_id", R.prop($user, "id")]), R.m(["last_read_message_id", $last])));
  }

  static async nextReference(): Promise<any> {

return (await DB.transaction((async () => { let $year: any, $prefix: any, $last: any, $n: any; $year = R.call(F.now(), "format", ["Y"]);
$prefix = (("SUP-" + R.s($year)) + "-");
$last = (await R.call(R.call(R.call(R.call(SupportConversation.query().where("reference", "like", (R.s($prefix) + "%")), "orderByRaw", ["length(reference) desc"]), "orderBy", ["reference", "desc"]), "lockForUpdate", []), "value", ["reference"]));
$n = (R.t($last) ? (R.int(F.substr($last, F.strlen($prefix))) + 1) : 1);
return (R.s($prefix) + R.s(F.str_pad(R.s($n), 6, "0", 0))); })));
  }

  static async open($user: any, $subject: any, $category: any, $body: any, $channel: any = "in_app", $contactPhone: any = null, $externalId: any = null): Promise<any> {
let $conversation: any; $subject = R.s($subject); $category = R.s($category); $body = R.s($body); $channel = R.s($channel); if ($contactPhone != null) $contactPhone = R.s($contactPhone); if ($externalId != null) $externalId = R.s($externalId); 
$conversation = (await SupportConversation.query().create(R.m(["reference", (await Support.nextReference())], ["business_id", R.prop($user, "business_id")], ["opened_by", R.prop($user, "id")], ["subject", $subject], ["category", $category], ["channel", (F.in_array($channel, Support.CHANNELS, true) ? $channel : "in_app")], ["contact_phone", $contactPhone], ["status", "new"], ["priority", "normal"], ["last_message_at", F.now()])));
(await Support.say($conversation, $user, "business", $body, undefined, undefined, undefined, $externalId));
return $conversation;
  }

  static async platformBadge($user: any): Promise<any> {

if (!R.t(R.call($user, "isSuperAdmin", []))) {
return 0;
}
return (await R.call(R.call(SupportConversation.query().whereIn("status", Support.LIVE), "whereExists", [(($q: any): any => R.call(R.call(R.call(R.call(R.call($q, "selectRaw", [1]), "from", ["support_messages"]), "whereColumn", ["support_messages.conversation_id", "support_conversations.id"]), "where", ["support_messages.sender_scope", "business"]), "whereRaw", ["support_messages.id > coalesce((select last_read_message_id from support_reads\n                     where support_reads.conversation_id = support_conversations.id\n                       and support_reads.user_id = ?), 0)", R.l(R.prop($user, "id"))]))]), "count", []));
  }

  static priorityLabel($priority: any): any {
let _t1: any; $priority = R.s($priority); 
return F.__((_t1 = $priority, (_t1 === "low") ? "منخفضة" : (_t1 === "normal") ? "عادية" : (_t1 === "high") ? "عالية" : (_t1 === "urgent") ? "عاجلة" : $priority));
  }

  static async say($conversation: any, $sender: any, $scope: any, $body: any, $internal: any = false, $event: any = null, $meta: any = null, $externalId: any = null): Promise<any> {
let $message: any; $scope = R.s($scope); if ($body != null) $body = R.s($body); $internal = R.t($internal); if ($event != null) $event = R.s($event); if ($externalId != null) $externalId = R.s($externalId); 
$message = (await SupportMessage.query().create(R.m(["conversation_id", R.prop($conversation, "id")], ["sender_id", R.prop($sender, "id")], ["sender_scope", $scope], ["body", $body], ["is_internal", $internal], ["event", $event], ["event_meta", $meta], ["external_message_id", $externalId])));
if (($event == null)) {
(await R.call(R.call($conversation, "forceFill", [R.m(["last_message_at", R.prop($message, "created_at")])]), "save", []));
}
if (R.t($sender)) {
(await Support.markRead($conversation, $sender));
}
return $message;
  }

  static statusLabel($status: any): any {
let _t1: any; $status = R.s($status); 
return F.__((_t1 = $status, (_t1 === "new") ? "جديدة" : (_t1 === "open") ? "مفتوحة" : (_t1 === "waiting_customer") ? "بانتظار العميل" : (_t1 === "waiting_abaad") ? "بانتظار فريق أبعاد" : (_t1 === "resolved") ? "تم الحل" : (_t1 === "closed") ? "مغلقة" : $status));
  }

  static async unreadFor($conversation: any, $user: any): Promise<any> {
let $since: any; 
$since = R.int((await R.call(R.call(SupportRead.query().where("conversation_id", R.prop($conversation, "id")), "where", ["user_id", R.prop($user, "id")]), "value", ["last_read_message_id"])));
return (await R.call(R.call(R.call(R.call(SupportMessage.query().where("conversation_id", R.prop($conversation, "id")), "where", ["id", ">", $since]), "when", [!R.t(R.call($user, "isSuperAdmin", [])), (($q: any): any => R.call(R.call($q, "where", ["is_internal", false]), "where", ["sender_scope", "!=", "business"]))]), "when", [R.call($user, "isSuperAdmin", []), (($q: any): any => R.call($q, "where", ["sender_scope", "business"]))]), "count", []));
  }

  static visibleTo($user: any): any {

return R.call(SupportConversation.query().where("business_id", R.prop($user, "business_id")), "when", [(R.prop($user, "role") !== "admin"), (($q: any): any => R.call($q, "where", ["opened_by", R.prop($user, "id")]))]);
  }

  static async workingChannels(): Promise<any> {

return (R.t((await SupportWhatsApp.connected())) ? R.m(R.spread(Support.ALWAYS_ON), [R.NEXT, "whatsapp"]) : Support.ALWAYS_ON);
  }
}
R.register(Support)

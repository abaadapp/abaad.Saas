// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppMedia } from './WhatsAppMedia.js'
import { SupportAttachment } from './SupportAttachment.js'
import { SupportMessage } from './SupportMessage.js'
import { SupportRead } from './SupportRead.js'
import { SupportConversation } from './SupportConversation.js'
import { R, F, Str, Storage, DB } from '../../runtime/index.js'

export class Support {
  static fqcn = "App\\Support\\Support"
  static get CHANNELS(): any { return R.once(this, 'CHANNELS', () => R.l("in_app", "whatsapp", "email", "instagram", "facebook")) }

  static async attachBytes($message: any, $contents: any, $mime: any, $name: any): Promise<any> {
let $path: any; $contents = R.s($contents); $mime = R.s($mime); $name = R.s($name); 
$path = ((((("support/" + R.s(R.prop($message, "conversation_id"))) + "/") + R.s(Str.random(40))) + ".") + R.s(WhatsAppMedia.suffix($mime)));
R.call(Storage.disk("local"), "put", [$path, $contents]);
return (await SupportAttachment.query().create(R.m(["message_id", R.prop($message, "id")], ["disk", "local"], ["path", $path], ["name", F.mb_substr($name, 0, 240)], ["mime", $mime], ["size", F.strlen($contents)])));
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
}
R.register(Support)

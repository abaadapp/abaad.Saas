// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppOrderTexts } from './WhatsAppOrderTexts.js'
import { WhatsAppChatMessage } from './WhatsAppChatMessage.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { WhatsAppMedia } from './WhatsAppMedia.js'
import { R, F, InvalidArgumentException, Log } from '../../runtime/index.js'

export class WhatsAppOrderReplies {
  static fqcn = "App\\Support\\WhatsAppOrderReplies"
  static get BODY_MAX(): any { return R.once(this, 'BODY_MAX', () => 1024) }
  static get BUTTON_TITLE_MAX(): any { return R.once(this, 'BUTTON_TITLE_MAX', () => 20) }
  static get BUTTONS_MAX(): any { return R.once(this, 'BUTTONS_MAX', () => 3) }
  static get ROW_TITLE_MAX(): any { return R.once(this, 'ROW_TITLE_MAX', () => 24) }
  static get ROW_DESCRIPTION_MAX(): any { return R.once(this, 'ROW_DESCRIPTION_MAX', () => 72) }
  static get ROWS_MAX(): any { return R.once(this, 'ROWS_MAX', () => 10) }
  static get TEXT_MAX(): any { return R.once(this, 'TEXT_MAX', () => 4096) }

  static interactive($m: any): any {
let $body: any, _t1: any; 
$body = R.m(["text", WhatsAppOrderTexts.fit(R.s(R.at($m, "body")), WhatsAppOrderReplies.BODY_MAX)]);
return (_t1 = R.at($m, "kind"), (_t1 === "buttons") ? R.m(["type", "button"], ["body", $body], ["action", R.m(["buttons", F.array_map((($b: any): any => R.m(["type", "reply"], ["reply", R.m(["id", R.s(R.at($b, 0))], ["title", WhatsAppOrderTexts.fit(R.s(R.at($b, 1)), WhatsAppOrderReplies.BUTTON_TITLE_MAX)])])), F.array_slice(F.array_values(R.at($m, "buttons")), 0, WhatsAppOrderReplies.BUTTONS_MAX))])]) : (_t1 === "list") ? R.m(["type", "list"], ["body", $body], ["action", R.m(["button", WhatsAppOrderTexts.fit(R.s(R.at($m, "button")), WhatsAppOrderReplies.BUTTON_TITLE_MAX)], ["sections", R.l(R.m(["title", WhatsAppOrderTexts.fit(R.s(R.at($m, "button")), WhatsAppOrderReplies.ROW_TITLE_MAX)], ["rows", F.array_map((($r: any): any => F.array_filter(R.m(["id", R.s(R.at($r, 0))], ["title", WhatsAppOrderTexts.fit(R.s(R.at($r, 1)), WhatsAppOrderReplies.ROW_TITLE_MAX)], ["description", (F.filled((R.at($r, 2) ?? null)) ? WhatsAppOrderTexts.fit(R.s(R.at($r, 2)), WhatsAppOrderReplies.ROW_DESCRIPTION_MAX) : null)]), (($v: any): any => ($v != null)))), F.array_slice(F.array_values(R.at($m, "rows")), 0, WhatsAppOrderReplies.ROWS_MAX))]))])]) : (_t1 === "cta") ? R.m(["type", "cta_url"], ["body", $body], ["action", R.m(["name", "cta_url"], ["parameters", R.m(["display_text", WhatsAppOrderTexts.fit(R.s(R.at($m, "label")), WhatsAppOrderReplies.BUTTON_TITLE_MAX)], ["url", R.s(R.at($m, "url"))])])]) : R.raise(new InvalidArgumentException(("Unknown interactive kind: " + R.s(R.at($m, "kind"))))));
  }

  static readable($m: any): any {
let $lines: any, _t1: any, $option: any; 
$lines = R.l(R.s(R.at($m, "body")));
L1: for (const [, v1] of R.each((_t1 = R.at($m, "kind"), (_t1 === "buttons") ? F.array_map((($b: any): any => R.at($b, 1)), R.at($m, "buttons")) : (_t1 === "list") ? F.array_map((($r: any): any => (R.s(R.at($r, 1)) + R.s((F.filled((R.at($r, 2) ?? null)) ? (" — " + R.s(R.at($r, 2))) : "")))), R.at($m, "rows")) : (_t1 === "cta") ? R.l(((R.s(R.at($m, "label")) + ": ") + R.s(R.at($m, "url")))) : (_t1 === "media") ? R.l(("📎 " + R.s(R.at($m, "name")))) : R.l()))) {
$option = v1;
$lines = R.put($lines, [R.NEXT], ("• " + R.s($option)));
}
return F.mb_substr(F.implode("\n", R.cp($lines)), 0, WhatsAppOrderReplies.TEXT_MAX);
  }

  static async send($chat: any, $line: any, $message: any, $lang: any, $sender: any = null): Promise<any> {
let $record: any, $to: any, $result: any, _t1: any; $lang = R.s($lang); if ($sender != null) $sender = R.s($sender); 
$record = (await WhatsAppChatMessage.query().create(R.m(["business_id", R.prop($chat, "business_id")], ["chat_id", R.prop($chat, "id")], ["direction", WhatsAppChatMessage.OUT], ["body", WhatsAppOrderReplies.readable($message)], ["whatsapp_connection_id", R.prop($line, "id")], ["phone_number_id", R.s(R.prop($line, "phone_number_id"))], ["sender_user_id", null], ["sender_name", F.mb_substr(($sender ?? WhatsAppOrderReplies.sender($lang)), 0, 150)], ["status", WhatsAppStatus.QUEUED])));
$to = R.s(R.prop($chat, "customer_phone"));
$result = (await WhatsAppOrderReplies.transmit($line, $to, $message));
(await R.call(R.call($record, "forceFill", [(R.t(R.at($result, "ok")) ? R.m(["status", WhatsAppStatus.SENT], ["wamid", R.at($result, "id")], ["sent_at", F.now()]) : R.m(["status", WhatsAppStatus.FAILED], ["failed_at", F.now()], ["error_code", F.mb_substr(R.s((R.t(_t1 = R.at($result, "code")) ? _t1 : "provider_failed")), 0, 60)], ["error_message", F.mb_substr(R.s(R.at($result, "message")), 0, 500)]))]), "save", []));
(await R.call(R.call($chat, "forceFill", [R.m(["last_message_at", F.now()], ["last_preview", F.mb_substr(R.s(R.at($message, "body")), 0, 120)], ["last_direction", WhatsAppChatMessage.OUT])]), "save", []));
if (!R.t(R.at($result, "ok"))) {
Log.warning("whatsapp.order_reply_failed", R.m(["business_id", R.prop($chat, "business_id")], ["meta_code", R.at($result, "code")], ["meta_message", F.mb_substr(R.s(R.at($result, "message")), 0, 200)]));
}
return $record;
  }

  static sender($lang: any): any {
void $lang; $lang = R.s($lang); 
return F.__("الطلب الآلي");
  }

  static async transmit($line: any, $to: any, $message: any): Promise<any> {
let $upload: any; $to = R.s($to); 
if ((R.at($message, "kind") === "text")) {
return (await MetaWhatsAppClient.sendText($line, $to, F.mb_substr(R.s(R.at($message, "body")), 0, WhatsAppOrderReplies.TEXT_MAX)));
}
if ((R.at($message, "kind") === "media")) {
$upload = (await WhatsAppMedia.upload($line, "local", R.s(R.at($message, "path")), R.s(R.at($message, "mime")), R.s(R.at($message, "name"))));
if (!R.t(R.at($upload, "ok"))) {
return $upload;
}
return (await MetaWhatsAppClient.sendMedia($line, $to, R.s(WhatsAppMedia.kind(R.at($message, "mime"))), R.at($upload, "id"), R.s(R.at($message, "body")), R.s(R.at($message, "name"))));
}
return (await MetaWhatsAppClient.sendInteractive($line, $to, WhatsAppOrderReplies.interactive($message)));
  }
}
R.register(WhatsAppOrderReplies)

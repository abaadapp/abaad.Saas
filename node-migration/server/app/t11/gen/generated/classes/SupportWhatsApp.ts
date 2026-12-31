// كان مولَّدًا من Laravel، وعُدّل بيدٍ (إشعارات المحادثات): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { announce } from '../../../../push/push.js'
import { WhatsAppMedia } from './WhatsAppMedia.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { User } from './User.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { SupportMessage } from './SupportMessage.js'
import { Contention } from './Contention.js'
import { SupportConversation } from './SupportConversation.js'
import { Support } from './Support.js'
import { R, F, DB } from '../../runtime/index.js'

export class SupportWhatsApp {
  static fqcn = "App\\Support\\SupportWhatsApp"
  static get WINDOW_HOURS(): any { return R.once(this, 'WINDOW_HOURS', () => 24) }

  static async connected(): Promise<any> {

return ((await SupportWhatsApp.line()) != null);
  }

  static async deliver($conversation: any, $message: any): Promise<any> {
let $line: any, $to: any, $out: any; 
if (R.t(R.prop($message, "is_internal"))) {
return null;
}
if ((R.prop($conversation, "channel") !== "whatsapp")) {
return null;
}
$line = (await SupportWhatsApp.line());
if (!R.t($line)) {
(await SupportWhatsApp.stamp($message, "failed", F.__("خطُّ دعم واتساب غير موصول.")));
return null;
}
$to = R.s(R.prop($conversation, "contact_phone"));
if (($to === "")) {
(await SupportWhatsApp.stamp($message, "failed", F.__("لا رقمَ محفوظًا لهذه المحادثة.")));
return null;
}
if (!R.t(SupportWhatsApp.windowOpen($conversation))) {
(await SupportWhatsApp.stamp($message, "blocked", F.__("نافذةُ واتساب مغلقة — لم تصل رسالةٌ من التاجر منذ أكثر من :h ساعة.", R.m(["h", SupportWhatsApp.WINDOW_HOURS]))));
return null;
}
$out = (await WhatsAppMedia.deliver($line, $to, R.s(R.prop($message, "body")), (await SupportWhatsApp.outboundFiles($message))));
(await R.call(R.call($message, "forceFill", [R.m(["delivery", R.at($out, "state")], ["delivery_error", ((R.at($out, "message") == null) ? null : F.mb_substr(R.s(R.at($out, "message")), 0, 200))])]), "save", []));
if (F.filled(R.at($out, "id"))) {
(await R.call(R.call($message, "forceFill", [R.m(["external_message_id", R.at($out, "id")])]), "save", []));
}
  }

  static deliveryLabel($state: any): any {
let _t1: any; if ($state != null) $state = R.s($state); 
return (_t1 = $state, (_t1 === "sent") ? F.__("أُرسلت عبر واتساب") : (_t1 === "partial") ? F.__("خرج النصّ ولم يخرج المرفق") : (_t1 === "failed") ? F.__("لم تُرسل") : (_t1 === "blocked") ? F.__("لم تخرج — النافذة مغلقة") : null);
  }

  static describe($type: any): any {
let _t1: any; $type = R.s($type); 
return F.__("[أرسل التاجر :type عبر واتساب — لا يُعرض هنا. اطلب منه رفعه من داخل أبعاد.]", R.m(["type", (_t1 = $type, (_t1 === "image") ? F.__("صورة") : (_t1 === "document") ? F.__("ملفًّا") : (_t1 === "audio" || _t1 === "voice") ? F.__("رسالة صوتية") : (_t1 === "video") ? F.__("مقطعًا") : (_t1 === "sticker") ? F.__("ملصقًا") : (_t1 === "location") ? F.__("موقعًا") : (_t1 === "contacts") ? F.__("جهة اتصال") : F.__("رسالة"))]));
  }

  static async inbound($connection: any, $message: any): Promise<any> {
let $type: any, $body: any, _t1: any, $pressed: any, $part: any, $mediaId: any, $mime: any, $caption: any; 
$type = R.s((R.at($message, "type") ?? ""));
if (($type === "text")) {
$body = F.trim(R.s((R.at(R.at($message, "text"), "body") ?? "")));
if (($body !== "")) {
return R.l(F.mb_substr($body, 0, 5000), null);
}
}
$pressed = F.trim(R.s((_t1 = $type, (_t1 === "button") ? (R.at(R.at($message, "button"), "text") ?? "") : (_t1 === "interactive") ? (R.at(R.at(R.at($message, "interactive"), "button_reply"), "title") ?? (R.at(R.at(R.at($message, "interactive"), "list_reply"), "title") ?? "")) : "")));
if (($pressed !== "")) {
return R.l(F.mb_substr($pressed, 0, 5000), null);
}
$part = R.arr((R.at($message, $type) ?? R.l()));
$mediaId = R.s((R.at($part, "id") ?? ""));
$mime = R.s((R.at($part, "mime_type") ?? ""));
$caption = F.trim(R.s((R.at($part, "caption") ?? "")));
if ((($mediaId !== "") && (WhatsAppMedia.kind($mime) != null))) {
return (await SupportWhatsApp.inboundFile($connection, $type, $mediaId, $mime, $caption, $part));
}
return R.l((($caption !== "") ? F.mb_substr($caption, 0, 5000) : SupportWhatsApp.describe($type)), null);
  }

  static async inboundFile($connection: any, $type: any, $mediaId: any, $mime: any, $caption: any, $part: any): Promise<any> {
let $download: any, $name: any; $type = R.s($type); $mediaId = R.s($mediaId); $mime = R.s($mime); $caption = R.s($caption); 
$download = (await WhatsAppMedia.download($connection, $mediaId));
if (!R.t(R.at($download, "ok"))) {
return R.l(F.__("[وصل :type عبر واتساب ولم يُنزَّل — :why. اطلب إعادةَ إرساله.]", R.m(["type", (($type === "image") ? F.__("صورة") : F.__("ملفّ"))], ["why", F.mb_substr(R.s(R.at($download, "message")), 0, 120)])), null);
}
$name = F.trim(R.s((R.at($part, "filename") ?? "")));
if (($name === "")) {
$name = ((("whatsapp-" + R.s(R.call(F.now(), "format", ["Ymd-His"]))) + ".") + R.s(WhatsAppMedia.suffix($mime)));
}
return R.l((($caption !== "") ? F.mb_substr($caption, 0, 5000) : (($type === "image") ? F.__("[صورة]") : F.__("[ملفّ]"))), R.m(["contents", R.s(R.at($download, "contents"))], ["mime", $mime], ["name", $name]));
  }

  static async line(): Promise<any> {
let $connection: any; 
$connection = (await R.call(R.call(R.call(R.call(R.call((await R.call(WhatsAppConnection.query(), "platform", [])), "where", ["purpose", WhatsAppMode.PURPOSE_NOTIFICATIONS]), "where", ["supports_inbox", true]), "where", ["status", WhatsAppConnection.ACTIVE]), "orderByDesc", ["id"]), "first", []));
return ((R.t($connection) && R.t((await R.call($connection, "isUsable", [])))) ? $connection : null);
  }

  static async outboundFiles($message: any): Promise<any> {

return R.call(R.call(R.call((await R.call(R.call((await R.call($message, "attachments", [])), "orderBy", ["id"]), "get", [])), "map", [(($a: any): any => R.m(["disk", R.s(R.prop($a, "disk"))], ["path", R.s(R.prop($a, "path"))], ["mime", R.s(R.prop($a, "mime"))], ["name", R.s(R.prop($a, "name"))]))]), "values", []), "all", []);
  }

  static async reach(): Promise<any> {
let $seen: any, $total: any, $user: any, $digits: any; 
$seen = R.l();
$total = 0;
L1: for (const [, v1] of R.each((await R.call(R.call(User.query(), "whereNotNull", ["business_id"]), "get", [R.l("id", "phone")])))) {
$user = v1;
(($total = R.num($total) + 1) - 1);
$digits = WhatsAppPhone.normalize(R.prop($user, "phone"));
if (($digits != null)) {
$seen = R.put($seen, [$digits], R.cp(R.add((R.at($seen, $digits) ?? 0), 1)));
}
}
return R.m(["reachable", F.count(F.array_filter(R.cp($seen), (($n: any): any => { $n = R.int($n); return ($n === 1) })))], ["total", $total], ["ambiguous", F.count(F.array_filter(R.cp($seen), (($n: any): any => { $n = R.int($n); return (R.cmp($n, 1) > 0) })))]);
  }

  static async receive($connection: any, $message: any): Promise<any> {
let $wamid: any, $user: any, $phone: any, _t1: any, $body: any, $file: any; 
if ((!R.t(R.prop($connection, "supports_inbox")) || !R.t((await R.call($connection, "isUsable", []))))) {
return null;
}
$wamid = R.s((R.at($message, "id") ?? ""));
if (($wamid === "")) {
return null;
}
if (R.t((await R.call(SupportMessage.query().where("external_message_id", $wamid), "exists", [])))) {
return null;
}
$user = (await SupportWhatsApp.sender((R.at($message, "from") ?? null)));
if ((!R.t($user) || (R.prop($user, "business_id") == null))) {
return null;
}
$phone = WhatsAppPhone.normalize((R.at($message, "from") ?? null));
(_t1 = (await SupportWhatsApp.inbound($connection, $message)), $body = R.at(_t1, 0), $file = R.at(_t1, 1), _t1);
(await Contention.attempt((async () => (await SupportWhatsApp.store($user, $phone, $body, $file, $wamid)))));
  }

  static async sender($phone: any): Promise<any> {
let $digits: any, $matches: any, $user: any; if ($phone != null) $phone = R.s($phone); 
$digits = WhatsAppPhone.normalize($phone);
if (($digits == null)) {
return null;
}
$matches = R.l();
L2: for (const [, v2] of R.each((await R.call(R.call(R.call(User.query(), "whereNotNull", ["business_id"]), "whereNotNull", ["phone"]), "cursor", [])))) {
$user = v2;
if (R.same(WhatsAppPhone.normalize(R.prop($user, "phone")), $digits)) {
$matches = R.put($matches, [R.NEXT], R.cp($user));
}
}
return ((F.count(R.cp($matches)) === 1) ? R.at($matches, 0) : null);
  }

  static async stamp($message: any, $state: any, $reason: any): Promise<any> {
$state = R.s($state); $reason = R.s($reason); 
(await R.call(R.call($message, "forceFill", [R.m(["delivery", $state], ["delivery_error", $reason])]), "save", []));
  }

  static async store($user: any, $phone: any, $body: any, $file: any, $wamid: any): Promise<any> {
let $conversation: any, $written: any; if ($phone != null) $phone = R.s($phone); $body = R.s($body); $wamid = R.s($wamid); 
$conversation = (await R.call(R.call(R.call(R.call(R.call(SupportConversation.query().where("business_id", R.prop($user, "business_id")), "where", ["channel", "whatsapp"]), "where", [(($q: any): any => R.call(R.call($q, "whereNotIn", ["status", R.l("resolved", "closed")]), "orWhere", ["last_message_at", ">=", R.call(F.now(), "subHours", [SupportWhatsApp.WINDOW_HOURS])]))]), "orderByDesc", ["last_message_at"]), "lockForUpdate", []), "first", []));
if (R.t($conversation)) {
$written = (await Support.businessReplied($conversation, $user, $body, $wamid));
} else {
$conversation = (await Support.open($user, SupportWhatsApp.subjectFrom($body), "أخرى", $body, "whatsapp", $phone, $wamid));
$written = (await R.call(R.call(R.call($conversation, "messages", []), "orderByDesc", ["id"]), "first", []));
}
if ((($file != null) && ($written != null))) {
(await Support.attachBytes($written, R.at($file, "contents"), R.at($file, "mime"), R.at($file, "name")));
}
(await R.call(R.call($conversation, "forceFill", [R.m(["contact_phone", $phone], ["whatsapp_window_at", F.now()])]), "save", []));
(await DB.afterCommit(async () => announce("support", R.prop($conversation, "id"), $body)));
  }

  static subjectFrom($body: any): any {
let $line: any; $body = R.s($body); 
$line = F.trim(R.at(F.explode("\n", $body), 0));
return (($line === "") ? F.__("رسالة واتساب") : F.mb_substr($line, 0, 120));
  }

  static windowEndsAt($conversation: any): any {

return (R.t(R.prop($conversation, "whatsapp_window_at")) ? R.call(R.call(R.prop($conversation, "whatsapp_window_at"), "addHours", [SupportWhatsApp.WINDOW_HOURS]), "toIso8601String", []) : null);
  }

  static windowOpen($conversation: any): any {

return ((R.prop($conversation, "whatsapp_window_at") != null) && R.t(R.call(R.prop($conversation, "whatsapp_window_at"), "gt", [R.call(F.now(), "subHours", [SupportWhatsApp.WINDOW_HOURS])])));
  }
}
R.register(SupportWhatsApp)

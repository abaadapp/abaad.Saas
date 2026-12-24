// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppMedia } from './WhatsAppMedia.js'
import { CrmAttachment } from './CrmAttachment.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { CrmMessage } from './CrmMessage.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { WebsiteLeadWhatsAppAlert } from './WebsiteLeadWhatsAppAlert.js'
import { Contention } from './Contention.js'
import { Setting } from './Setting.js'
import { Crm } from './Crm.js'
import { CrmLeads } from './CrmLeads.js'
import { CrmStageEvent } from './CrmStageEvent.js'
import { WhatsAppMessage } from './WhatsAppMessage.js'
import { User } from './User.js'
import { R, F, Str, Storage } from '../../runtime/index.js'

export class CrmWhatsApp {
  static fqcn = "App\\Support\\CrmWhatsApp"

  static async connected(): Promise<any> {

return ((await CrmWhatsApp.line()) != null);
  }

  static contactsText($contacts: any): any {
let $lines: any, $c: any, $name: any, $phone: any; 
$lines = R.l();
L1: for (const [, v1] of R.each(F.array_slice($contacts, 0, 5))) {
$c = v1;
$name = F.trim(R.s(F.data_get($c, "name.formatted_name", "")));
$phone = F.trim(R.s(F.data_get($c, "phones.0.phone", "")));
if ((($name !== "") || ($phone !== ""))) {
$lines = R.put($lines, [R.NEXT], (("👤 " + F.mb_substr($name, 0, 100)) + R.s((($phone !== "") ? (" — " + F.mb_substr($phone, 0, 30)) : ""))));
}
}
return (R.same($lines, R.l()) ? null : F.mb_substr(F.implode("\n", R.cp($lines)), 0, 1000));
  }

  static describe($type: any): any {
let _t1: any; $type = R.s($type); 
return F.__("[أرسل :type — لا يُعرض هنا في هذه النسخة.]", R.m(["type", (_t1 = $type, (_t1 === "image") ? F.__("صورة") : (_t1 === "document") ? F.__("ملفًّا") : (_t1 === "audio" || _t1 === "voice") ? F.__("رسالة صوتية") : (_t1 === "video") ? F.__("مقطعًا") : (_t1 === "sticker") ? F.__("ملصقًا") : (_t1 === "location") ? F.__("موقعًا") : (_t1 === "contacts") ? F.__("جهة اتصال") : F.__("رسالة"))]));
  }

  static fileLabel($type: any, $voice: any): any {
let _t1: any; $type = R.s($type); $voice = R.t($voice); 
return (_t1 = $type, (_t1 === "image") ? F.__("[صورة]") : (_t1 === "audio") ? (R.t($voice) ? F.__("[رسالة صوتية]") : F.__("[مقطع صوتي]")) : (_t1 === "video") ? F.__("[مقطع فيديو]") : (_t1 === "sticker") ? F.__("[ملصق]") : F.__("[ملفّ]"));
  }

  static async inbound($connection: any, $message: any, $rich: any = false): Promise<any> {
let $type: any, $body: any, _t1: any, $pressed: any, $text: any, $part: any, $mediaId: any, $mime: any, $caption: any; $rich = R.t($rich); 
$type = R.s((R.at($message, "type") ?? ""));
if (($type === "text")) {
$body = F.trim(R.s((R.at(R.at($message, "text"), "body") ?? "")));
if (($body !== "")) {
return R.l(F.mb_substr($body, 0, 5000), null, null);
}
}
$pressed = F.trim(R.s((_t1 = $type, (_t1 === "button") ? (R.at(R.at($message, "button"), "text") ?? "") : (_t1 === "interactive") ? (R.at(R.at(R.at($message, "interactive"), "button_reply"), "title") ?? (R.at(R.at(R.at($message, "interactive"), "list_reply"), "title") ?? "")) : "")));
if (($pressed !== "")) {
return R.l(F.mb_substr($pressed, 0, 5000), null, null);
}
if (((R.t($rich) && ($type === "location")) && (($text = CrmWhatsApp.locationText(R.arr((R.at($message, "location") ?? R.l())))) != null))) {
return R.l($text, "location", null);
}
if (((R.t($rich) && ($type === "contacts")) && (($text = CrmWhatsApp.contactsText(R.arr((R.at($message, "contacts") ?? R.l())))) != null))) {
return R.l($text, "contacts", null);
}
$part = R.arr((R.at($message, $type) ?? R.l()));
$mediaId = R.s((R.at($part, "id") ?? ""));
$mime = R.s((R.at($part, "mime_type") ?? ""));
$caption = F.trim(R.s((R.at($part, "caption") ?? "")));
if ((($mediaId !== "") && ((R.t($rich) ? WhatsAppMedia.inboundKind($type, $mime) : WhatsAppMedia.kind($mime)) != null))) {
return (await CrmWhatsApp.inboundFile($connection, $type, $mediaId, $mime, $caption, $part));
}
return R.l((($caption !== "") ? F.mb_substr($caption, 0, 5000) : CrmWhatsApp.describe($type)), (($type !== "") ? F.mb_substr($type, 0, 20) : "unknown"), null);
  }

  static async inboundFile($connection: any, $type: any, $mediaId: any, $mime: any, $caption: any, $part: any): Promise<any> {
let $download: any, _t1: any, $kind: any, $capKb: any, $name: any; $type = R.s($type); $mediaId = R.s($mediaId); $mime = R.s($mime); $caption = R.s($caption); 
$download = (await WhatsAppMedia.download($connection, $mediaId));
if (!R.t(R.at($download, "ok"))) {
return R.l(F.__("[وصل :type ولم يُنزَّل — :why. اطلب إعادةَ إرساله.]", R.m(["type", CrmWhatsApp.typeWord($type)], ["why", F.mb_substr(R.s(R.at($download, "message")), 0, 120)])), F.mb_substr($type, 0, 20), null);
}
$mime = WhatsAppMedia.baseMime((R.t(_t1 = R.at($download, "mime")) ? _t1 : $mime));
$kind = (WhatsAppMedia.inboundKind($type, $mime) ?? WhatsAppMedia.inboundKind($type, R.s((R.at($part, "mime_type") ?? ""))));
$capKb = (($kind == null) ? null : WhatsAppMedia.inboundMaxKb($kind));
if ((($capKb != null) && (F.strlen(R.s(R.at($download, "contents"))) > (R.num($capKb) * 1024)))) {
return R.l(F.__("[وصل :type لكنّه أكبر من :n ميجابايت فلم يُحفظ — اطلب إرسالَه أقصر.]", R.m(["type", CrmWhatsApp.typeWord($type)], ["n", ((R.cmp($capKb, 1024) >= 0) ? R.s(R.int(R.div(R.num($capKb), 1024))) : "0.5")])), F.mb_substr($type, 0, 20), null);
}
$name = F.trim(R.s((R.at($part, "filename") ?? "")));
if (($name === "")) {
$name = ((("whatsapp-" + R.s(R.call(F.now(), "format", ["Ymd-His"]))) + ".") + R.s(WhatsAppMedia.suffix($mime)));
}
return R.l((($caption !== "") ? F.mb_substr($caption, 0, 5000) : CrmWhatsApp.fileLabel($type, R.t((R.at($part, "voice") ?? false)))), F.mb_substr($type, 0, 20), R.m(["contents", R.s(R.at($download, "contents"))], ["mime", $mime], ["name", $name]));
  }

  static async keep($message: any, $contents: any, $mime: any, $name: any): Promise<any> {
let $path: any; $contents = R.s($contents); $mime = R.s($mime); $name = R.s($name); 
$path = ((((("crm/" + R.s(R.prop($message, "lead_id"))) + "/") + R.s(Str.random(40))) + ".") + R.s(WhatsAppMedia.suffix($mime)));
R.call(Storage.disk("local"), "put", [$path, $contents]);
return (await CrmAttachment.query().create(R.m(["message_id", R.prop($message, "id")], ["disk", "local"], ["path", $path], ["name", F.mb_substr($name, 0, 240)], ["mime", $mime], ["size", F.strlen($contents)])));
  }

  static async line(): Promise<any> {
let $connection: any, $notices: any; 
$connection = (await R.call(R.call(R.call(R.call((await R.call(WhatsAppConnection.query(), "platform", [])), "where", ["purpose", WhatsAppMode.PURPOSE_CRM_SALES]), "where", ["status", WhatsAppConnection.ACTIVE]), "orderByDesc", ["id"]), "first", []));
if ((R.t($connection) && R.t((await R.call($connection, "isUsable", []))))) {
return $connection;
}
if (!R.t((await CrmWhatsApp.shared()))) {
return null;
}
$notices = (await WhatsAppConnections.platform());
return ((R.t($notices) && R.t((await R.call($notices, "isUsable", [])))) ? $notices : null);
  }

  static locationText($loc: any): any {
let $lat: any, $lng: any, $label: any; 
$lat = (R.at($loc, "latitude") ?? null);
$lng = (R.at($loc, "longitude") ?? null);
if ((((!F.is_numeric($lat) || !F.is_numeric($lng)) || (F.abs(R.num($lat)) > 90)) || (F.abs(R.num($lng)) > 180))) {
return null;
}
$label = F.trim(F.implode(" — ", F.array_filter(R.l(F.trim(R.s((R.at($loc, "name") ?? ""))), F.trim(R.s((R.at($loc, "address") ?? "")))))));
return F.mb_substr(((((("📍 " + R.s((($label !== "") ? (R.s($label) + "\n") : ""))) + "https://www.google.com/maps?q=") + R.s(R.num($lat))) + ",") + R.s(R.num($lng))), 0, 1000);
  }

  static profileName($message: any): any {
let $name: any; 
$name = F.trim(R.s((R.at(R.at($message, "profile"), "name") ?? "")));
return (($name !== "") ? F.mb_substr($name, 0, 150) : null);
  }

  static async receive($connection: any, $message: any): Promise<any> {
let $sales: any, $wamid: any, $from: any, _t1: any, $body: any, $mediaType: any, $file: any, $profileName: any; 
if (!R.t((await R.call($connection, "isUsable", [])))) {
return null;
}
$sales = R.same(R.prop($connection, "purpose"), WhatsAppMode.PURPOSE_CRM_SALES);
if ((!R.t($sales) && !R.same(R.prop((await CrmWhatsApp.line()), "id"), R.prop($connection, "id")))) {
return null;
}
$wamid = R.s((R.at($message, "id") ?? ""));
if (($wamid === "")) {
return null;
}
if (R.t((await R.call(CrmMessage.query().where("external_message_id", $wamid), "exists", [])))) {
return null;
}
$from = R.s((R.at($message, "from") ?? ""));
if ((WhatsAppPhone.normalize($from) == null)) {
return null;
}
if (R.t(WebsiteLeadWhatsAppAlert.isInternalRecipient($from))) {
return null;
}
if ((!R.t($sales) && !R.t((await CrmWhatsApp.strangerOnSharedLine($from))))) {
return null;
}
(_t1 = (await CrmWhatsApp.inbound($connection, $message)), $body = R.at(_t1, 0), $mediaType = R.at(_t1, 1), $file = R.at(_t1, 2), _t1);
$profileName = CrmWhatsApp.profileName($message);
(await Contention.attempt((async () => (await CrmWhatsApp.store($from, $profileName, $body, $mediaType, $file, $wamid)))));
  }

  static async shared(): Promise<any> {

return (R.s((await R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", "crm_whatsapp_shared"]), "value", ["value"]))) === "1");
  }

  static async sharingNoticeLine(): Promise<any> {
let $line: any; 
$line = (await CrmWhatsApp.line());
return (($line != null) && R.same(R.prop($line, "purpose"), WhatsAppMode.PURPOSE_NOTIFICATIONS));
  }

  static async store($from: any, $profileName: any, $body: any, $mediaType: any, $file: any, $wamid: any): Promise<any> {
let $result: any, $lead: any, $message: any; $from = R.s($from); if ($profileName != null) $profileName = R.s($profileName); $body = R.s($body); if ($mediaType != null) $mediaType = R.s($mediaType); $wamid = R.s($wamid); 
$result = (await CrmLeads.findOrCreateByPhone($from, Crm.SOURCE_WHATSAPP, $profileName));
$lead = R.at($result, "lead");
$message = (await CrmMessage.query().create(R.m(["lead_id", R.prop($lead, "id")], ["direction", CrmMessage.IN], ["body", $body], ["media_type", $mediaType], ["external_message_id", $wamid])));
if (($file != null)) {
(await CrmWhatsApp.keep($message, R.at($file, "contents"), R.at($file, "mime"), R.at($file, "name")));
}
(await R.call(R.call($lead, "forceFill", [R.m(["whatsapp_window_at", F.now()], ["last_contact_at", F.now()])]), "save", []));
if (R.same(R.prop($lead, "stage"), Crm.LOST)) {
(await R.call(R.call($lead, "forceFill", [R.m(["stage", Crm.CONTACTED], ["status", Crm.ACTIVE], ["lost_reason", null], ["lost_note", null])]), "save", []));
(await CrmStageEvent.query().create(R.m(["lead_id", R.prop($lead, "id")], ["from_stage", Crm.LOST], ["to_stage", Crm.CONTACTED], ["user_id", null], ["user_name", F.__("واتساب")], ["reason", F.__("كتب إلينا من جديد")], ["created_at", F.now()])));
}
  }

  static async strangerOnSharedLine($from: any): Promise<any> {
let $phone: any, $user: any; $from = R.s($from); 
$phone = WhatsAppPhone.normalize($from);
if (($phone == null)) {
return false;
}
if (R.t((await R.call(WhatsAppMessage.query().where("recipient_phone", $phone), "exists", [])))) {
return false;
}
L2: for (const [, v2] of R.each((await R.call(R.call(R.call(User.query(), "whereNotNull", ["business_id"]), "whereNotNull", ["phone"]), "cursor", [])))) {
$user = v2;
if (R.same(WhatsAppPhone.normalize(R.prop($user, "phone")), $phone)) {
return false;
}
}
return true;
  }

  static typeWord($type: any): any {
let _t1: any; $type = R.s($type); 
return (_t1 = $type, (_t1 === "image") ? F.__("صورة") : (_t1 === "audio") ? F.__("رسالة صوتية") : (_t1 === "video") ? F.__("مقطعًا") : (_t1 === "sticker") ? F.__("ملصقًا") : F.__("ملفّ"));
  }
}
R.register(CrmWhatsApp)

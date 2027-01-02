// كُتب أوّلَ مرّةٍ مولَّدًا من Laravel، ثمّ عُدّل باليد (31 ديسمبر 2026: أتمتةُ أحداث واتساب) — فلا يُعاد توليدُه فوقه
/* eslint-disable */
import { WhatsAppOptOut } from './WhatsAppOptOut.js'
import { Contention } from './Contention.js'
import { WhatsAppAutoReply } from './WhatsAppAutoReply.js'
import { WhatsAppInboundMessage } from './WhatsAppInboundMessage.js'
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { WhatsAppOrders } from './WhatsAppOrders.js'
import { KeywordMatch } from './KeywordMatch.js'
import { WhatsAppCampaignRecipient } from './WhatsAppCampaignRecipient.js'
import { R, F, Log } from '../../runtime/index.js'

import { marketed } from '../../../../flows/hooks.js'

export class WhatsAppOptOuts {
  static fqcn = "App\\Support\\WhatsAppOptOuts"
  static get STOP(): any { return R.once(this, 'STOP', () => R.l("إيقاف", "إيقاف الرسائل", "وقف الرسائل", "إلغاء الاشتراك", "stop", "stop messages", "unsubscribe")) }
  static get START(): any { return R.once(this, 'START', () => R.l("اشتراك", "start", "subscribe")) }
  static get RECENT_DAYS(): any { return R.once(this, 'RECENT_DAYS', () => 180) }

  static async add($businessId: any, $phone: any, $source: any): Promise<any> {
let $row: any; $businessId = R.int($businessId); $phone = R.s($phone); $source = R.s($source); 
$row = (await Contention.attempt((async () => (await WhatsAppOptOut.query().create(R.m(["business_id", $businessId], ["phone", F.mb_substr($phone, 0, 20)], ["source", $source]))))));
return R.isA($row, "App\\Models\\WhatsAppOptOut");
  }

  static async confirm($connection: any, $row: any, $stop: any, $arabic: any): Promise<any> {
let $reason: any, $text: any, $r: any; $stop = R.t($stop); $arabic = R.t($arabic); 
$reason = (await WhatsAppAutoReply.blocked($connection, $row, true));
if (($reason != null)) {
(await R.call(R.call($row, "forceFill", [R.m(["reply_status", WhatsAppInboundMessage.SKIPPED], ["reply_reason", F.mb_substr(("optout_" + R.s($reason)), 0, 60)])]), "save", []));
return null;
}
$text = (((R.t($stop) && R.t($arabic))) ? "أوقفنا رسائل العروض إليك. تصلك رسائل طلباتك كالمعتاد. للعودة أرسل: اشتراك" : (R.t($stop)) ? "You will no longer get our offers. Messages about your orders continue. To resume, send: START" : (R.t($arabic)) ? "أعدنا رسائل العروض إليك. لإيقافها أرسل: إيقاف" : "You will get our offers again. To stop, send: STOP");
$r = (await MetaWhatsAppClient.sendText($connection, R.s(R.prop($row, "from_phone")), $text));
(await R.call(R.call($row, "forceFill", [(R.t(R.at($r, "ok")) ? R.m(["reply_status", WhatsAppInboundMessage.SENT], ["reply_reason", (R.t($stop) ? "opted_out" : "opted_in")], ["replied_at", F.now()]) : R.m(["reply_status", WhatsAppInboundMessage.FAILED], ["reply_reason", F.mb_substr(R.s(R.at($r, "code")), 0, 60)]))]), "save", []));
if (!R.t(R.at($r, "ok"))) {
Log.warning("whatsapp.optout_confirm_failed", R.m(["business_id", R.prop($connection, "business_id")], ["meta_code", R.at($r, "code")]));
}
  }

  static async has($businessId: any, $phone: any): Promise<any> {
$businessId = R.int($businessId); $phone = R.s($phone); 
return (await R.call(R.call(WhatsAppOptOut.query().where("business_id", $businessId), "where", ["phone", $phone]), "exists", []));
  }

  static async preferences($connection: any, $value: any): Promise<any> {
let $p: any, $phone: any; 
if ((!R.same(R.prop($connection, "owner_type"), WhatsAppMode.OWNER_BUSINESS) || F.blank(R.prop($connection, "business_id")))) {
return null;
}
L1: for (const [, v1] of R.each(R.arr((R.at($value, "user_preferences") ?? R.l())))) {
$p = v1;
$phone = WhatsAppPhone.normalize((R.at($p, "wa_id") ?? null));
if ((($phone == null) || ((R.at($p, "category") ?? "") !== "marketing_messages"))) {
continue L1;
}
if (((R.at($p, "value") ?? "") === "stop")) {
(await WhatsAppOptOuts.add(R.int(R.prop($connection, "business_id")), $phone, WhatsAppOptOut.META));
} else if (((R.at($p, "value") ?? "") === "resume")) {
(await R.call(R.call(R.call(WhatsAppOptOut.query().where("business_id", R.prop($connection, "business_id")), "where", ["phone", $phone]), "where", ["source", WhatsAppOptOut.META]), "delete", []));
}
}
  }

  static async receive($connection: any, $message: any, $row: any): Promise<any> {
let $e: any; 
try {
return (await WhatsAppOptOuts.take($connection, $message, $row));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
return false;
}
}
  }

  static async take($connection: any, $message: any, $row: any): Promise<any> {
let $businessId: any, $text: any, $said: any, $is: any, $stop: any, $start: any, $phone: any, $campaigned: any, $mine: any; 
$businessId = R.int(R.prop($connection, "business_id"));
$text = F.trim(R.s((R.at(R.at($message, "button"), "text") ?? (R.at(R.at($message, "button"), "payload") ?? R.at(WhatsAppOrders.input($message), "text")))));
$said = KeywordMatch.normalize($text);
$is = (($words: any): any => F.in_array($said, F.array_map((($w: any): any => KeywordMatch.normalize($w)), $words), true));
$stop = (($said !== "") && R.t($is(WhatsAppOptOuts.STOP)));
$start = ((!R.t($stop) && ($said !== "")) && R.t($is(WhatsAppOptOuts.START)));
if ((!R.t($stop) && !R.t($start))) {
return false;
}
$phone = R.s(R.prop($row, "from_phone"));
$campaigned = (await R.call(R.call(R.call(R.call(WhatsAppCampaignRecipient.query().where("business_id", $businessId), "where", ["phone", $phone]), "whereIn", ["status", WhatsAppCampaignRecipient.OUT]), "where", ["sent_at", ">", R.call(F.now(), "subDays", [WhatsAppOptOuts.RECENT_DAYS])]), "exists", []));
if (!R.t($campaigned) && !(await marketed($businessId, $phone, R.s(R.call(R.call(F.now(), "subDays", [WhatsAppOptOuts.RECENT_DAYS]), "format", ["Y-m-d H:i:s"]))))) {
return false;
}
if (R.t($start)) {
$mine = (await R.call(R.call(R.call(WhatsAppOptOut.query().where("business_id", $businessId), "where", ["phone", $phone]), "where", ["source", WhatsAppOptOut.CUSTOMER]), "delete", []));
if (($mine === 0)) {
return false;
}
} else {
(await WhatsAppOptOuts.add($businessId, $phone, WhatsAppOptOut.CUSTOMER));
}
(await WhatsAppOptOuts.confirm($connection, $row, $stop, (F.preg_match("/\\p{Arabic}/u", $text) === 1)));
return true;
  }
}
R.register(WhatsAppOptOuts)

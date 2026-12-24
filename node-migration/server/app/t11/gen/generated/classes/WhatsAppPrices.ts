// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppMessagePrice } from './WhatsAppMessagePrice.js'
import { Contention } from './Contention.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppMessage } from './WhatsAppMessage.js'
import { WhatsAppChatMessage } from './WhatsAppChatMessage.js'
import { WhatsAppCampaignRecipient } from './WhatsAppCampaignRecipient.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppPrices {
  static fqcn = "App\\Support\\WhatsAppPrices"

  static async record($c: any, $status: any): Promise<any> {
let $id: any, $state: any, $said: any, $row: any, $at: any, $e: any; 
$id = F.mb_substr(R.s((R.at($status, "id") ?? "")), 0, 191);
$state = R.s((R.at($status, "status") ?? ""));
if ((($id === "") || !F.in_array($state, R.l("sent", "delivered", "read", "failed"), true))) {
return null;
}
try {
$said = WhatsAppPrices.said((F.is_array((R.at($status, "pricing") ?? null)) ? R.at($status, "pricing") : R.l()));
$row = (await R.call(WhatsAppMessagePrice.query().where("wamid", $id), "first", []));
if (($row == null)) {
if (R.same($said, R.l())) {
return null;
}
$row = ((await Contention.attempt((async () => (await WhatsAppMessagePrice.query().create(R.add(R.add($said, (await WhatsAppPrices.whose($c, $id))), R.m(["whatsapp_connection_id", R.prop($c, "id")], ["owner_type", R.s(R.prop($c, "owner_type"))], ["waba_id", R.prop($c, "waba_id")], ["phone_number_id", R.prop($c, "phone_number_id")], ["wamid", $id]))))))) ?? (await R.call(WhatsAppMessagePrice.query().where("wamid", $id), "first", [])));
}
if ((($row == null) || !R.same(R.int(R.prop($row, "whatsapp_connection_id")), R.int(R.prop($c, "id"))))) {
return null;
}
$at = (((R.at($status, "timestamp") != null) && F.is_numeric(R.at($status, "timestamp"))) ? R.call(F.now(), "setTimestamp", [R.int(R.at($status, "timestamp"))]) : F.now());
(await R.call(R.call($row, "fill", [R.add((await F.array_filter($said, (async ($v: any, $k: any) => (void $v, ((await R.propd($row, $k)) == null))), 1)), R.m(["last_status", $state], ["delivered_at", (R.prop($row, "delivered_at") ?? (F.in_array($state, R.l("delivered", "read"), true) ? $at : null))]))]), "save", []));
} catch (err: any) {
{
$e = err;
F.report($e);
}
}
  }

  static said($pricing: any): any {
let $word: any; 
$word = (($key: any, $max: any): any => { $key = R.s($key); $max = R.int($max); return ((F.is_string((R.at($pricing, $key) ?? null)) && R.t(F.preg_match((("/^[A-Za-z0-9_\\-]{1," + R.s($max)) + "}$/"), R.at($pricing, $key)))) ? R.at($pricing, $key) : null) });
return F.array_filter(R.m(["billable", (R.t(F.is_bool((R.at($pricing, "billable") ?? null))) ? R.at($pricing, "billable") : null)], ["pricing_model", $word("pricing_model", 20)], ["pricing_type", $word("type", 40)], ["category", $word("category", 40)], ["subtype", $word("subtype", 40)]), (($v: any): any => ($v != null)));
  }

  static async whose($c: any, $wamid: any): Promise<any> {
let $own: any, $notice: any, $chat: any; $wamid = R.s($wamid); 
$own = ((R.prop($c, "business_id") != null) ? R.int(R.prop($c, "business_id")) : null);
if (R.same(R.prop($c, "purpose"), WhatsAppMode.PURPOSE_CRM_SALES)) {
return R.m(["business_id", $own], ["kind", "crm"]);
}
$notice = (await R.call(R.call(WhatsAppMessage.query().where("provider_message_id", $wamid), "where", ["whatsapp_connection_id", R.prop($c, "id")]), "value", ["business_id"]));
if (($notice != null)) {
return R.m(["business_id", R.int($notice)], ["kind", "notice"]);
}
$chat = (await R.call(R.call(WhatsAppChatMessage.query().where("wamid", $wamid), "where", ["whatsapp_connection_id", R.prop($c, "id")]), "value", ["business_id"]));
if (($chat != null)) {
return R.m(["business_id", R.int($chat)], ["kind", "chat"]);
}
return R.m(["business_id", $own], ["kind", ((($own != null) && R.t((await R.call(WhatsAppCampaignRecipient.query().where("wamid", $wamid), "exists", [])))) ? "campaign" : "other")]);
  }
}
R.register(WhatsAppPrices)

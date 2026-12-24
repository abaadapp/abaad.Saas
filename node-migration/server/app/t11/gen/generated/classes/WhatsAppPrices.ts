// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppMessagePrice } from './WhatsAppMessagePrice.js'
import { Contention } from './Contention.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppMessage } from './WhatsAppMessage.js'
import { WhatsAppChatMessage } from './WhatsAppChatMessage.js'
import { WhatsAppCampaignRecipient } from './WhatsAppCampaignRecipient.js'
import { R, F, Carbon } from '../../runtime/index.js'

export class WhatsAppPrices {
  static fqcn = "App\\Support\\WhatsAppPrices"
  static get REGULAR(): any { return R.once(this, 'REGULAR', () => "regular") }
  static get DAYS(): any { return R.once(this, 'DAYS', () => 30) }

  static category($category: any): any {
let _t1: any; if ($category != null) $category = R.s($category); 
return (_t1 = $category, (_t1 === "marketing" || _t1 === "marketing_lite") ? F.__("تسويق") : (_t1 === "utility") ? F.__("إشعار") : (_t1 === "service") ? F.__("ردّ خدمة") : (_t1 === "authentication" || _t1 === "authentication-international") ? F.__("رمز تحقق") : (R.same(_t1, null) || _t1 === "") ? F.__("لم تقل Meta") : $category);
  }

  static charged($m: any): any {

return ((R.prop($m, "pricing_type") != null) ? R.same(R.prop($m, "pricing_type"), WhatsAppPrices.REGULAR) : R.prop($m, "billable"));
  }

  static estimateView($e: any): any {

if ((!F.is_array($e) || !(R.at($e, "state") != null))) {
return null;
}
return R.m(["state", R.s(R.at($e, "state"))], ["cost", ((R.at($e, "cost") != null) ? R.num(R.at($e, "cost")) : null)], ["volume", R.int((R.at($e, "volume") ?? 0))], ["charged", R.int((R.at($e, "charged") ?? 0))], ["rows", F.array_map((($r: any): any => R.m(["category", WhatsAppPrices.category(F.strtolower(R.s((R.at($r, "category") ?? ""))))], ["charged", R.same(F.strtolower(R.s((R.at($r, "type") ?? ""))), WhatsAppPrices.REGULAR)], ["volume", R.int((R.at($r, "volume") ?? 0))], ["cost", ((R.at($r, "cost") != null) ? R.num(R.at($r, "cost")) : null)])), R.arr((R.at($e, "rows") ?? R.l())))], ["from", R.s((R.at($e, "from") ?? ""))], ["to", R.s((R.at($e, "to") ?? ""))], ["read_at", ((R.at($e, "read_at") != null) ? WhatsAppBillingLock.stamp(Carbon.parse(R.s(R.at($e, "read_at")))) : null)]);
  }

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

  static async summary($c: any, $days: any = WhatsAppPrices.DAYS): Promise<any> {
let $out: any; $days = R.int($days); 
$out = R.m(["total", 0], ["charged", 0], ["free", 0], ["unknown", 0], ["days", $days]);
if (($c == null)) {
return $out;
}
(await R.call((await R.call(R.call(R.call(R.call(R.call(WhatsAppMessagePrice.query().where("whatsapp_connection_id", R.prop($c, "id")), "whereNotNull", ["delivered_at"]), "where", ["delivered_at", ">=", R.call(F.now(), "subDays", [$days])]), "selectRaw", ["pricing_type, billable, count(*) as n"]), "groupBy", ["pricing_type", "billable"]), "get", [])), "each", [(($m: any): any => { let _t1c1: any, $key: any; $key = (_t1c1 = WhatsAppPrices.charged($m), (R.same(_t1c1, true)) ? "charged" : (R.same(_t1c1, false)) ? "free" : "unknown");
$out = R.put($out, [$key], R.add(R.at($out, $key), R.int(R.prop($m, "n"))));
$out = R.put($out, ["total"], R.add(R.at($out, "total"), R.int(R.prop($m, "n")))); })]));
return $out;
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

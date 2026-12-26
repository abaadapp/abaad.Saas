// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppMessagePrice } from './WhatsAppMessagePrice.js'
import { Contention } from './Contention.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { Setting } from './Setting.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { Business } from './Business.js'
import { WhatsAppMessage } from './WhatsAppMessage.js'
import { WhatsAppChatMessage } from './WhatsAppChatMessage.js'
import { WhatsAppCampaignRecipient } from './WhatsAppCampaignRecipient.js'
import { R, F, Carbon } from '../../runtime/index.js'

export class WhatsAppPrices {
  static fqcn = "App\\Support\\WhatsAppPrices"
  static get COST_HIDDEN(): any { return R.once(this, 'COST_HIDDEN', () => "cost_hidden") }
  static get REGULAR(): any { return R.once(this, 'REGULAR', () => "regular") }
  static get SHARED_KEY(): any { return R.once(this, 'SHARED_KEY', () => "whatsapp_shared_cost_estimate") }
  static get DAYS(): any { return R.once(this, 'DAYS', () => 30) }

  static category($category: any): any {
let _t1: any; if ($category != null) $category = R.s($category); 
return (_t1 = $category, (_t1 === "marketing" || _t1 === "marketing_lite") ? F.__("تسويق") : (_t1 === "utility") ? F.__("إشعار") : (_t1 === "service") ? F.__("ردّ خدمة") : (_t1 === "authentication" || _t1 === "authentication-international") ? F.__("رمز تحقق") : (R.same(_t1, null) || _t1 === "") ? F.__("لم تقل Meta") : $category);
  }

  static charged($m: any): any {

return ((R.prop($m, "pricing_type") != null) ? R.same(R.prop($m, "pricing_type"), WhatsAppPrices.REGULAR) : R.prop($m, "billable"));
  }

  static async estimate($c: any, $days: any = WhatsAppPrices.DAYS): Promise<any> {
let $from: any, $to: any, $out: any, $r: any, $rows: any, $priced: any, $p: any, $key: any, _t1: any; $days = R.int($days); 
$from = R.call(R.call(F.now(), "subDays", [$days]), "startOfDay", []);
$to = F.now();
$out = R.m(["state", "failed"], ["cost", null], ["volume", 0], ["charged", 0], ["rows", R.l()], ["from", R.call($from, "toDateString", [])], ["to", R.call($to, "toDateString", [])], ["read_at", R.call($to, "toIso8601String", [])], ["code", null]);
if (F.blank(R.prop($c, "waba_id"))) {
return R.add(R.m(["code", "no_waba"]), $out);
}
$r = (await MetaWhatsAppClient.pricingAnalytics($c, R.call($from, "getTimestamp", []), R.call($to, "getTimestamp", [])));
if (!R.t(R.at($r, "ok"))) {
return R.add(R.m(["code", R.at($r, "code")]), $out);
}
$rows = R.l();
$priced = false;
L1: for (const [, v1] of R.each(R.at($r, "points"))) {
$p = v1;
$key = ((R.s((R.at($p, "category") ?? "")) + "|") + R.s((R.at($p, "type") ?? "")));
(R.at($rows, $key) ?? (_t1 = R.m(["category", R.s((R.at($p, "category") ?? ""))], ["type", R.s((R.at($p, "type") ?? ""))], ["volume", 0], ["cost", null]), $rows = R.put($rows, [$key], _t1), _t1));
$rows = R.put($rows, [$key, "volume"], R.add(R.at(R.at($rows, $key), "volume"), R.at($p, "volume")));
$out = R.put($out, ["volume"], R.add(R.at($out, "volume"), R.at($p, "volume")));
if (R.same(F.strtolower(R.at(R.at($rows, $key), "type")), WhatsAppPrices.REGULAR)) {
$out = R.put($out, ["charged"], R.add(R.at($out, "charged"), R.at($p, "volume")));
}
if ((R.at($p, "cost") != null)) {
$priced = true;
$rows = R.put($rows, [$key, "cost"], R.cp(F.round(R.add((R.at(R.at($rows, $key), "cost") ?? 0), R.at($p, "cost")), 6)));
$out = R.put($out, ["cost"], R.cp(F.round(R.add((R.at($out, "cost") ?? 0), R.at($p, "cost")), 6)));
}
}
$out = R.put($out, ["rows"], R.cp(F.array_values(R.cp($rows))));
$out = R.put($out, ["state"], R.cp((((R.at($out, "volume") === 0)) ? "none" : ((!R.t($priced) && (R.cmp(R.at($out, "charged"), 0) > 0))) ? WhatsAppPrices.COST_HIDDEN : "read")));
return $out;
  }

  static estimateView($e: any): any {

if ((!F.is_array($e) || !(R.at($e, "state") != null))) {
return null;
}
return R.m(["state", R.s(R.at($e, "state"))], ["cost", ((R.at($e, "cost") != null) ? R.num(R.at($e, "cost")) : null)], ["volume", R.int((R.at($e, "volume") ?? 0))], ["charged", R.int((R.at($e, "charged") ?? 0))], ["rows", F.array_map((($r: any): any => R.m(["category", WhatsAppPrices.category(F.strtolower(R.s((R.at($r, "category") ?? ""))))], ["charged", R.same(F.strtolower(R.s((R.at($r, "type") ?? ""))), WhatsAppPrices.REGULAR)], ["volume", R.int((R.at($r, "volume") ?? 0))], ["cost", ((R.at($r, "cost") != null) ? R.num(R.at($r, "cost")) : null)])), R.arr((R.at($e, "rows") ?? R.l())))], ["from", R.s((R.at($e, "from") ?? ""))], ["to", R.s((R.at($e, "to") ?? ""))], ["read_at", ((R.at($e, "read_at") != null) ? WhatsAppBillingLock.stamp(Carbon.parse(R.s(R.at($e, "read_at")))) : null)]);
  }

  static free($type: any): any {
let _t1: any; if ($type != null) $type = R.s($type); 
return (_t1 = $type, (_t1 === "free_customer_service") ? F.__("مجانية داخل نافذة الخدمة") : (_t1 === "free_entry_point") ? F.__("مجانية: بدأ العميل من إعلان أو صفحة") : (_t1 === "free_tier") ? F.__("ضمن الردود المجانية الشهرية") : (_t1 === "paid_exempt") ? F.__("معفاة عند Meta") : F.__("مجانية عند Meta"));
  }

  static kind($kind: any): any {
let _t1: any; $kind = R.s($kind); 
return (_t1 = $kind, (_t1 === "notice") ? F.__("إشعار من النظام") : (_t1 === "campaign") ? F.__("حملة") : (_t1 === "chat") ? F.__("محادثة") : (_t1 === "crm") ? F.__("مبيعات أبعاد") : F.__("أخرى"));
  }

  static async line($m: any): Promise<any> {
let _t1: any; 
return R.m(["id", R.int(R.prop($m, "id"))], ["tail", F.mb_substr(R.prop($m, "wamid"), (-8))], ["at", WhatsAppBillingLock.stamp(R.prop($m, "created_at"))], ["kind", WhatsAppPrices.kind(R.prop($m, "kind"))], ["category", WhatsAppPrices.category((await R.prop($m, "category")))], ["status", R.prop($m, "last_status")], ["delivered", (R.prop($m, "delivered_at") != null)], ["charged", WhatsAppPrices.charged($m)], ["why_free", ((WhatsAppPrices.charged($m) === false) ? WhatsAppPrices.free((R.t(_t1 = R.prop($m, "subtype")) ? _t1 : R.prop($m, "pricing_type"))) : null)]);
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
(await R.call((await R.call($row, "fill", [R.add((await F.array_filter($said, (($row: any): any => (async ($v: any, $k: any) => (void $v, ((await R.propd($row, $k)) == null))))($row), 1)), R.m(["last_status", $state], ["delivered_at", (R.prop($row, "delivered_at") ?? (F.in_array($state, R.l("delivered", "read"), true) ? $at : null))]))])), "save", []));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
}
}
  }

  static async refresh($c: any): Promise<any> {
let $estimate: any, $row: any; 
if (!R.t(WhatsAppBillingLock.reviewable($c))) {
return null;
}
$estimate = (await WhatsAppPrices.estimate($c));
$row = (await WhatsAppBillingLock.open($c));
if ((R.at($estimate, "state") !== "failed")) {
(await R.call($row, "update", [R.m(["facts", R.add(R.m(["estimate", $estimate]), R.arr(R.prop($row, "facts")))])]));
}
return $estimate;
  }

  static async refreshShared(): Promise<any> {
let $c: any, $estimate: any; 
$c = (await WhatsAppConnections.platform());
if ((($c == null) || F.blank(R.prop($c, "waba_id")))) {
return null;
}
$estimate = (await WhatsAppPrices.estimate($c));
if ((R.at($estimate, "state") !== "failed")) {
(await Setting.query().updateOrCreate(R.m(["business_id", null], ["key", WhatsAppPrices.SHARED_KEY]), R.m(["value", R.s(F.json_encode($estimate))])));
}
return $estimate;
  }

  static said($pricing: any): any {
let $word: any; 
$word = (($key: any, $max: any): any => { $key = R.s($key); $max = R.int($max); return ((F.is_string((R.at($pricing, $key) ?? null)) && R.t(F.preg_match((("/^[A-Za-z0-9_\\-]{1," + R.s($max)) + "}$/"), R.at($pricing, $key)))) ? R.at($pricing, $key) : null) });
return F.array_filter(R.m(["billable", (R.t(F.is_bool((R.at($pricing, "billable") ?? null))) ? R.at($pricing, "billable") : null)], ["pricing_model", $word("pricing_model", 20)], ["pricing_type", $word("type", 40)], ["category", $word("category", 40)], ["subtype", $word("subtype", 40)]), (($v: any): any => ($v != null)));
  }

  static async sharedView(): Promise<any> {
let $c: any, $saved: any, $rows: any, $names: any; 
$c = (await WhatsAppConnections.platform());
$saved = (await R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", WhatsAppPrices.SHARED_KEY]), "value", ["value"]));
$rows = (await R.call(R.call(R.call(R.call(R.call(WhatsAppMessagePrice.query().where("owner_type", WhatsAppMode.OWNER_PLATFORM), "whereNotNull", ["delivered_at"]), "where", ["delivered_at", ">=", R.call(F.now(), "subDays", [WhatsAppPrices.DAYS])]), "selectRaw", ["business_id, kind, category, pricing_type, billable, count(*) as n"]), "groupBy", ["business_id", "kind", "category", "pricing_type", "billable"]), "get", []));
$names = (await R.call(Business.query().whereIn("id", R.call(R.call((await R.call($rows, "pluck", ["business_id"])), "filter", []), "unique", [])), "pluck", ["name", "id"]));
return R.m(["linked", ($c != null)], ["days", WhatsAppPrices.DAYS], ["estimate", WhatsAppPrices.estimateView((F.is_string($saved) ? F.json_decode($saved, true) : null))], ["classified", (await WhatsAppPrices.summary($c))], ["by_category", R.call(R.call(R.call((await R.call((await R.call(R.call($rows, "filter", [(($m: any): any => (WhatsAppPrices.charged($m) === true))]), "groupBy", [(async ($m: any) => WhatsAppPrices.category((await R.prop($m, "category"))))])), "map", [(async ($g: any, $label: any) => R.m(["label", R.s($label)], ["n", R.int((await R.call($g, "sum", ["n"])))]))])), "sortByDesc", ["n"]), "values", []), "all", [])], ["by_shop", R.call(R.call(R.call(R.call((await R.call(R.call(R.call($rows, "filter", [(($m: any): any => (WhatsAppPrices.charged($m) === true))]), "groupBy", [(($m: any): any => R.int(R.prop($m, "business_id")))]), "map", [(async ($g: any, $id: any) => R.m(["business", ((R.cmp($id, 0) > 0) ? R.s((R.at($names, $id) ?? "—")) : F.__("غير منسوبة لمتجر"))], ["n", R.int((await R.call($g, "sum", ["n"])))]))])), "sortByDesc", ["n"]), "take", [10]), "values", []), "all", [])]);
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

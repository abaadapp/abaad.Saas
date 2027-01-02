// Written from Laravel once, changed by hand since: no generator is run over it again.
/* eslint-disable */
import { WhatsAppCampaignsSwitch } from './WhatsAppCampaignsSwitch.js'
import { WhatsAppCampaign } from './WhatsAppCampaign.js'
import { WhatsAppCampaignRecipient } from './WhatsAppCampaignRecipient.js'
import { WhatsAppCampaignTemplates } from './WhatsAppCampaignTemplates.js'
import { WhatsAppCampaignTemplate } from './WhatsAppCampaignTemplate.js'
import { WhatsAppCampaignAudience } from './WhatsAppCampaignAudience.js'
import { Business } from './Business.js'
import { Activity } from './Activity.js'
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppAutoReply } from './WhatsAppAutoReply.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { ChannelAutomations } from './ChannelAutomations.js'
import { WhatsAppOptOut } from './WhatsAppOptOut.js'
import { Branch } from './Branch.js'
import { R, F, Carbon, DB, Cache } from '../../runtime/index.js'

export class WhatsAppCampaigns {
  static fqcn = "App\\Support\\WhatsAppCampaigns"
  static get SCHEDULE_DAYS(): any { return R.once(this, 'SCHEDULE_DAYS', () => 30) }
  static get STOP_BY_MERCHANT(): any { return R.once(this, 'STOP_BY_MERCHANT', () => "merchant") }
  static get QUIET_FROM(): any { return R.once(this, 'QUIET_FROM', () => 22) }
  static get QUIET_TO(): any { return R.once(this, 'QUIET_TO', () => 8) }
  static get LIST_LIMIT(): any { return R.once(this, 'LIST_LIMIT', () => 30) }
  static get PER_RUN(): any { return R.once(this, 'PER_RUN', () => 25) }
  static get META_OPTED_OUT(): any { return R.once(this, 'META_OPTED_OUT', () => "131050") }
  static get OPTED_OUT(): any { return R.once(this, 'OPTED_OUT', () => "opted_out") }
  static get INTERRUPTED(): any { return R.once(this, 'INTERRUPTED', () => "interrupted") }
  static get QUALITY_RED(): any { return R.once(this, 'QUALITY_RED', () => "RED") }
  static get QUALITY_GREEN(): any { return R.once(this, 'QUALITY_GREEN', () => "GREEN") }
  static get QUALITY_YELLOW(): any { return R.once(this, 'QUALITY_YELLOW', () => "YELLOW") }
  static get WAITS_DAILY_LIMIT(): any { return R.once(this, 'WAITS_DAILY_LIMIT', () => "daily_limit") }
  static get STOP_RESTORED(): any { return R.once(this, 'STOP_RESTORED', () => "restored") }
  static get STOP_MANY_FAILURES(): any { return R.once(this, 'STOP_MANY_FAILURES', () => "many_failures") }
  static get STOP_CLOSED(): any { return R.once(this, 'STOP_CLOSED', () => "closed") }
  static get STOP_QUALITY(): any { return R.once(this, 'STOP_QUALITY', () => "quality_low") }
  static get LIMITS_TTL_MINUTES(): any { return R.once(this, 'LIMITS_TTL_MINUTES', () => 10) }

  static async available($business: any): Promise<any> {

return (($business != null) && R.t((await WhatsAppCampaignsSwitch.allows(R.int(R.prop($business, "id"))))));
  }

  static async cancel($c: any): Promise<any> {

return (await WhatsAppCampaigns.move($c, WhatsAppCampaign.OPEN, R.m(["status", WhatsAppCampaign.CANCELLED], ["finished_at", F.now()]), "أُلغيت"));
  }

  static async counts($campaignId: any): Promise<any> {
let $n: any, $of: any; $campaignId = R.int($campaignId); 
$n = (await R.call(R.call(R.call(WhatsAppCampaignRecipient.query().where("campaign_id", $campaignId), "selectRaw", ["status, count(*) as n"]), "groupBy", ["status"]), "pluck", ["n", "status"]));
$of = (async (...$s$: any[]) => { let $s: any = R.l(...$s$); return R.int((await R.call(F.collect($s), "sum", [(($x: any): any => R.int((R.at($n, $x) ?? 0)))]))) });
return R.m(["pending", (await $of(WhatsAppCampaignRecipient.PENDING, WhatsAppCampaignRecipient.SENDING))], ["out", (await $of(...R.vals(WhatsAppCampaignRecipient.OUT)))], ["delivered", (await $of(WhatsAppCampaignRecipient.DELIVERED, WhatsAppCampaignRecipient.READ))], ["read", (await $of(WhatsAppCampaignRecipient.READ))], ["failed", (await $of(WhatsAppCampaignRecipient.FAILED))], ["skipped", (await $of(WhatsAppCampaignRecipient.SKIPPED))]);
  }

  static failWhy($code: any): any {
let _t1: any; $code = R.s($code); 
return (_t1 = $code, (_t1 === "131026") ? F.__("لا واتساب على الرقم، أو لا يستقبل") : (_t1 === "131049" || _t1 === "130472") ? F.__("حدّ واتساب لرسائل العروض التي تصل هذا العميل") : (R.same(_t1, WhatsAppCampaigns.META_OPTED_OUT) || R.same(_t1, WhatsAppCampaigns.OPTED_OUT)) ? F.__("أوقف رسائل العروض") : (_t1 === "130403") ? F.__("حظر رقمك") : (_t1 === "131021") ? F.__("رقم المتجر نفسه") : (_t1 === "network_error" || R.same(_t1, WhatsAppCampaigns.INTERRUPTED)) ? F.__("انقطع الاتصال — قد تكون وصلت فلم تُعد") : F.__("رفضه واتساب (:code)", R.m(["code", $code])));
  }

  static async launch($business: any, $data: any, $user: any): Promise<any> {
let $refused: any, $why: any, $connection: any, $template: any, $at: any, $filter: any, $people: any, $count: any, $campaign: any; 
$refused = (($field: any, $why: any): any => { $field = R.s($field); $why = R.s($why); return R.m(["ok", false], ["campaign", null], ["field", $field], ["message", $why]) });
if ((($why = (await WhatsAppCampaigns.obstacle($business))) != null)) {
return $refused("name", $why);
}
if (!R.t(R.at($data, "consent"))) {
return $refused("consent", F.__("أقرّ أولًا بأن عملاءك وافقوا على استلام عروضك."));
}
$connection = (await WhatsAppCampaignTemplates.connection($business));
$template = (await R.call(R.call(WhatsAppCampaignTemplate.query().where("business_id", R.prop($business, "id")), "whereKey", [(R.at($data, "template_id") ?? 0)]), "first", []));
if (((($connection == null) || ($template == null)) || !R.same(R.prop($template, "waba_id"), R.s(R.prop($connection, "waba_id"))))) {
return $refused("template_id", F.__("اختر قالبًا من قوالب رقمك المربوط."));
}
if (!R.same(R.prop($template, "status"), WhatsAppCampaignTemplate.APPROVED)) {
return $refused("template_id", F.__("هذا القالب لم يعتمده واتساب بعد."));
}
// الشاشةُ ترسل اللحظةَ بتوقيت UTC (Z)، وsetTimezone هنا لا تحوّل: من لحظتها تُقرأ بتوقيت المتجر، وإلّا خرجت الحملة قبل موعدها بأربع ساعات
$at = (F.filled((R.at($data, "scheduled_at") ?? null)) ? Carbon.createFromTimestamp(Carbon.parse(R.s(R.at($data, "scheduled_at"))).getTimestamp()) : null);
if ((($at != null) && (R.t(R.call($at, "lt", [R.call(F.now(), "addMinutes", [5])])) || R.t(R.call($at, "gt", [R.call(F.now(), "addDays", [WhatsAppCampaigns.SCHEDULE_DAYS])]))))) {
return $refused("scheduled_at", F.__("اختر وقتًا بعد خمس دقائق على الأقل وخلال :n يومًا.", R.m(["n", WhatsAppCampaigns.SCHEDULE_DAYS])));
}
const seen = R.at($data, "last_campaign") ?? null;
$filter = (await WhatsAppCampaignAudience.clean($business, R.arr((R.at($data, "audience") ?? R.l()))));
if ((R.at($filter, "limit") ?? null) === 0) {
return $refused("audience", F.__("اكتب عدد الأشخاص: رقمًا من 1 فأكثر."));
}
$people = R.at((await WhatsAppCampaignAudience.resolve($business, $filter, R.prop($template, "id"))), "people");
$count = F.count($people);
if (($count === 0)) {
return $refused("audience", F.__("لا عميل تصله هذه الحملة — وسّع الاختيار."));
}
if ((R.cmp($count, WhatsAppCampaignAudience.MAX_RECIPIENTS) > 0)) {
return $refused("audience", F.__("جمهور الحملة :n أكثر من :max — ضيّق الاختيار.", R.m(["n", $count], ["max", WhatsAppCampaignAudience.MAX_RECIPIENTS])));
}
if (!R.same(R.int((R.at($data, "confirm_count") ?? 0)), $count)) {
return $refused("confirm_count", F.__("تغيّر العدد إلى :n منذ عرضناه — راجعه وأكّده.", R.m(["n", $count])));
}
$campaign = (await DB.transaction((async () => { let $twin: any, $campaign: any, $chunk: any; (await R.call(R.call(Business.query().whereKey(R.prop($business, "id")), "lockForUpdate", []), "first", []));
$twin = (await R.call(R.call(R.call(R.call(WhatsAppCampaign.query().where("business_id", R.prop($business, "id")), "where", ["template_id", R.prop($template, "id")]), "whereIn", ["status", R.l(WhatsAppCampaign.SCHEDULED, WhatsAppCampaign.SENDING)]), "where", ["created_at", ">", R.call(F.now(), "subMinutes", [2])]), "exists", []));
if (R.t($twin)) {
return null;
}
// Pressed again after a lost answer, or from another tab: a set number would go to the next people and be charged again
if (seen === null ? (R.at($filter, "limit") ?? null) !== null : (await WhatsAppCampaignAudience.last($business, R.prop($template, "id"))) !== R.int(seen)) {
return false;
}
$campaign = (await WhatsAppCampaign.query().create(R.m(["business_id", R.prop($business, "id")], ["template_id", R.prop($template, "id")], ["whatsapp_connection_id", R.prop($connection, "id")], ["name", F.mb_substr(F.trim(R.s(R.at($data, "name"))), 0, 80)], ["message", R.m(["meta_name", R.prop($template, "meta_name")], ["language", R.prop($template, "language")], ["body", R.prop($template, "body")], ["variables", R.arr(R.prop($template, "variables"))], ["button", R.prop($template, "button")])], ["audience", $filter], ["status", (($at != null) ? WhatsAppCampaign.SCHEDULED : WhatsAppCampaign.SENDING)], ["total", $count], ["scheduled_at", $at], ["started_at", (($at == null) ? F.now() : null)], ["created_by", R.prop($user, "id")], ["consent_at", F.now()])));
L1: for (const [, v1] of R.each(F.array_chunk($people, 500))) {
$chunk = v1;
(await WhatsAppCampaignRecipient.query().insert(F.array_map((($campaign: any): any => (($p: any): any => R.m(["business_id", R.prop($business, "id")], ["campaign_id", R.prop($campaign, "id")], ["customer_id", R.at($p, "customer_id")], ["phone", R.at($p, "phone")], ["name", R.at($p, "name")], ["status", WhatsAppCampaignRecipient.PENDING], ["created_at", F.now()], ["updated_at", F.now()])))($campaign), $chunk)));
}
return $campaign; })));
if ($campaign === false) {
return $refused("audience", F.__("خرجت حملة بهذا القالب بعد أن حسبنا العدد — انظر القائمة قبل أن ترسل ثانية."));
}
if (($campaign == null)) {
return $refused("name", F.__("بدأت حملة بهذا القالب قبل لحظات — انظر القائمة."));
}
(await Activity.log("settings", (((((("حملات واتساب: «" + R.s(R.prop($campaign, "name"))) + "» إلى ") + R.s($count)) + " عميلًا") + R.s((($at != null) ? (" في " + R.s(R.call($at, "format", ["Y-m-d H:i"]))) : " الآن"))) + " — أقرّ بموافقة العملاء وبأنّ الكلفة على حسابه"), R.m(["subject_type", "App\\Models\\WhatsAppCampaign"], ["subject_id", R.prop($campaign, "id")])));
return R.m(["ok", true], ["campaign", $campaign], ["field", ""], ["message", null]);
  }

  static async limits($connection: any): Promise<any> {

return (await Cache.remember(((("whatsapp_campaign_limits:" + R.s(R.prop($connection, "id"))) + ":") + R.s(R.prop($connection, "phone_number_id"))), R.call(F.now(), "addMinutes", [WhatsAppCampaigns.LIMITS_TTL_MINUTES]), (async () => { let $r: any; $r = (await MetaWhatsAppClient.limits($connection));
return R.m(["tier", R.s(R.at($r, "tier"))], ["quality", (F.filled((R.at($r, "quality") ?? null)) ? F.strtoupper(R.s(R.at($r, "quality"))) : null)]); })));
  }

  static async move($c: any, $from: any, $to: any, $said: any): Promise<any> {
let $moved: any; $said = R.s($said); 
$moved = (await R.call(R.call(WhatsAppCampaign.query().whereKey(R.prop($c, "id")), "whereIn", ["status", $from]), "update", [R.add($to, R.m(["updated_at", F.now()]))]));
if (($moved !== 1)) {
return R.m(["ok", false], ["message", F.__("تبدّلت حال الحملة — حدّث الصفحة.")]);
}
(await R.call($c, "refresh", []));
(await Activity.log("settings", (((("حملات واتساب: «" + R.s(R.prop($c, "name"))) + "» ") + R.s($said)) + R.s((R.t((R.at($to, "stop_reason") ?? null)) ? ((" (" + R.s(R.at($to, "stop_reason"))) + ")") : ""))), R.m(["business_id", R.prop($c, "business_id")], ["subject_type", "App\\Models\\WhatsAppCampaign"], ["subject_id", R.prop($c, "id")])));
return R.m(["ok", true], ["message", null]);
  }

  static async obstacle($business: any): Promise<any> {
let $connection: any, $reason: any; 
$connection = (await WhatsAppConnections.forBusiness(R.int(R.prop($business, "id"))));
if ((($connection == null) || R.same(R.prop($connection, "status"), WhatsAppConnection.INACTIVE))) {
return F.__("الحملات تخرج من رقم متجرك — اربطه أولًا.");
}
$reason = (await WhatsAppAutoReply.blocked($connection));
if (($reason != null)) {
return ((R.t(WhatsAppBillingLock.owns($reason)) && !R.t(WhatsAppOwnApp.is($connection))) ? R.at(WhatsAppBillingLock.says($reason), "text") : (WhatsAppStatus.reason($reason) ?? F.__("رقم متجرك لا يرسل الآن — راجع صفحة الربط.")));
}
if (F.blank(R.prop($connection, "waba_id"))) {
return F.__("لا معرّف حساب أعمال على هذه الوصلة.");
}
return (R.same((await WhatsAppCampaigns.quality($connection)), WhatsAppCampaigns.QUALITY_RED) ? F.__("انخفضت جودة رقمك عند واتساب — لا تُرسل حملات حتى تتحسّن، لحماية رقمك ورسائل طلباتك.") : null);
  }

  static async pause($c: any, $reason: any = WhatsAppCampaigns.STOP_BY_MERCHANT): Promise<any> {
$reason = R.s($reason); 
return (await WhatsAppCampaigns.move($c, R.l(WhatsAppCampaign.SENDING, WhatsAppCampaign.SCHEDULED), R.m(["status", WhatsAppCampaign.PAUSED], ["stop_reason", F.mb_substr($reason, 0, 60)]), "أُوقفت"));
  }

  static async quality($connection: any): Promise<any> {
let $q: any; 
$q = R.at((await WhatsAppCampaigns.limits($connection)), "quality");
return (F.in_array($q, R.l(WhatsAppCampaigns.QUALITY_GREEN, WhatsAppCampaigns.QUALITY_YELLOW, WhatsAppCampaigns.QUALITY_RED), true) ? $q : null);
  }

  static quietNow($at: any = null): any {
let $hour: any; 
$hour = R.prop(($at ?? F.now()), "hour");
return ((R.cmp($hour, WhatsAppCampaigns.QUIET_FROM) >= 0) || (R.cmp($hour, WhatsAppCampaigns.QUIET_TO) < 0));
  }

  static async resume($business: any, $c: any): Promise<any> {
let $why: any, $later: any; 
if ((($why = (await WhatsAppCampaigns.obstacle($business))) != null)) {
return R.m(["ok", false], ["message", $why]);
}
$later = (((R.prop($c, "started_at") == null) && (R.prop($c, "scheduled_at") != null)) && R.t(R.call(R.prop($c, "scheduled_at"), "isFuture", [])));
return (await WhatsAppCampaigns.move($c, R.l(WhatsAppCampaign.PAUSED), R.m(["status", (R.t($later) ? WhatsAppCampaign.SCHEDULED : WhatsAppCampaign.SENDING)], ["stop_reason", null], ["started_at", (R.t($later) ? null : (R.prop($c, "started_at") ?? F.now()))]), "استُؤنفت"));
  }

  static stopWhy($reason: any): any {
if ($reason != null) $reason = R.s($reason); 
return ((($reason == null) || ($reason === "") || R.same($reason, WhatsAppCampaigns.STOP_BY_MERCHANT)) ? null : (R.same($reason, WhatsAppCampaigns.WAITS_DAILY_LIMIT)) ? F.__("بلغت حدّ اليوم عند واتساب لرقمك — تكمل وحدها حين يتجدد.") : (R.same($reason, WhatsAppCampaigns.STOP_RESTORED)) ? F.__("استُعيد متجرك من نسخة احتياطية — أنشئ الحملة من جديد.") : (R.same($reason, WhatsAppCampaigns.STOP_MANY_FAILURES)) ? F.__("فشل أكثر من نصف ما خرج — راجع الأرقام والقالب قبل الاستئناف.") : (R.same($reason, WhatsAppCampaigns.STOP_CLOSED)) ? F.__("أُغلقت الحملات لمتجرك من إدارة أبعاد.") : (R.same($reason, WhatsAppCampaigns.STOP_QUALITY)) ? F.__("انخفضت جودة رقمك عند واتساب فتوقّفت الحملة لحماية رقمك — تُستأنف حين تتحسّن.") : (($reason === "131042")) ? F.__("وسيلة الدفع في حسابك عند Meta تحتاج تحديثًا.") : (F.in_array($reason, R.l("368", "131031", "131048", "131064"), true)) ? F.__("قيّد واتساب رقمك أو حسابك — راجع جودة الرقم عند Meta.") : (F.in_array($reason, R.l("132000", "132001", "132005", "132007", "132012", "132015", "132016"), true)) ? F.__("القالب لم يعد صالحًا عند واتساب — حدّث حال القوالب.") : (($reason === "131063")) ? F.__("رسائل العروض موقوفة لحسابك عند Meta.") : (R.t(WhatsAppBillingLock.owns($reason))) ? R.at(WhatsAppBillingLock.says($reason), "text") : (WhatsAppStatus.reason($reason) ?? F.__("توقّف الإرسال من واتساب (:code).", R.m(["code", $reason]))));
  }

  static async view($business: any, $mayManage: any): Promise<any> {
let $connection: any, $campaigns: any, $fails: any; $mayManage = R.t($mayManage); 
$connection = (await WhatsAppCampaignTemplates.connection($business));
$campaigns = (await R.call(R.call(R.call(WhatsAppCampaign.query().where("business_id", R.prop($business, "id")), "orderByDesc", ["id"]), "limit", [WhatsAppCampaigns.LIST_LIMIT]), "get", []));
$fails = R.call((await R.call(R.call(R.call(R.call(WhatsAppCampaignRecipient.query().whereIn("campaign_id", (await R.call($campaigns, "pluck", ["id"]))), "whereNotNull", ["error_code"]), "selectRaw", ["campaign_id, error_code, count(*) as n"]), "groupBy", ["campaign_id", "error_code"]), "get", [])), "groupBy", ["campaign_id"]);
return R.m(["may_manage", $mayManage], ["obstacle", (await WhatsAppCampaigns.obstacle($business))], ["number", R.prop($connection, "display_phone_number")], ["quality", (($connection != null) ? (await WhatsAppCampaigns.quality($connection)) : null)], ["number_kind", R.call($connection, "kind", [], true)], ["store", R.s(R.prop($business, "name"))], ["store_link", (await ChannelAutomations.storeLink($business))], ["templates", R.call(R.call(R.call((await R.call(R.call(WhatsAppCampaignTemplate.query().where("business_id", R.prop($business, "id")), "orderByDesc", ["id"]), "get", [])), "map", [(($t: any): any => R.m(["id", R.prop($t, "id")], ["title", R.prop($t, "title")], ["language", R.prop($t, "language")], ["body", R.prop($t, "body")], ["preview", WhatsAppCampaignTemplates.preview($business, R.prop($t, "body"), R.prop($t, "language"), ((R.prop($t, "language") === "en") ? "Sara" : "سارة"))], ["footer", R.prop($t, "footer")], ["button", R.prop($t, "button")], ["opt_out", (R.at(WhatsAppCampaignTemplates.OPT_OUT, R.prop($t, "language")) ?? "")], ["status", R.prop($t, "status")], ["label", WhatsAppCampaignTemplates.label(R.prop($t, "status"))], ["why", WhatsAppCampaignTemplates.why(R.prop($t, "rejected_reason"))], ["usable", ((R.same(R.prop($t, "status"), WhatsAppCampaignTemplate.APPROVED) && ($connection != null)) && R.same(R.prop($t, "waba_id"), R.s(R.prop($connection, "waba_id"))))], ["checked_at", R.call(R.prop($t, "checked_at"), "toIso8601String", [], true)]))]), "values", []), "all", [])], ["campaigns", R.call(R.call((await R.call($campaigns, "map", [(async ($c: any) => { let $live: any, $counts: any; $live = (await WhatsAppCampaigns.counts(R.prop($c, "id")));
$counts = (((F.array_sum($live) === 0) && F.is_array(R.prop($c, "stats"))) ? R.prop($c, "stats") : $live);
return R.m(["id", R.prop($c, "id")], ["name", R.prop($c, "name")], ["status", R.prop($c, "status")], ["why", WhatsAppCampaigns.stopWhy(R.prop($c, "stop_reason"))], ["total", R.prop($c, "total")], ["counts", $counts], ["body", R.s((R.at((await R.prop($c, "message")), "body") ?? ""))], ["failures", R.call(R.call(R.call((await R.call(R.call(R.call(F.collect((await R.call($fails, "get", [R.prop($c, "id"), R.l()]))), "map", [(($f: any): any => R.m(["why", WhatsAppCampaigns.failWhy(R.s(R.prop($f, "error_code")))], ["n", R.int(R.prop($f, "n"))]))]), "groupBy", ["why"]), "map", [(async ($g: any, $why: any) => R.m(["why", R.s($why)], ["n", R.int((await R.call($g, "sum", ["n"])))]))])), "sortByDesc", ["n"]), "values", []), "all", [])], ["scheduled_at", R.call(R.prop($c, "scheduled_at"), "toIso8601String", [], true)], ["started_at", R.call(R.prop($c, "started_at"), "toIso8601String", [], true)], ["finished_at", R.call(R.prop($c, "finished_at"), "toIso8601String", [], true)]); })])), "values", []), "all", [])], ["optouts", R.m(["total", (await R.call(WhatsAppOptOut.query().where("business_id", R.prop($business, "id")), "count", []))], ["by", R.call(R.call((await R.call(R.call(R.call(WhatsAppOptOut.query().where("business_id", R.prop($business, "id")), "selectRaw", ["source, count(*) as n"]), "groupBy", ["source"]), "pluck", ["n", "source"])), "map", [(($n: any): any => R.int($n))]), "all", [])])], ["branches", R.call((await R.call(R.call(Branch.query().where("business_id", R.prop($business, "id")), "orderBy", ["name"]), "get", [R.l("id", "name")])), "all", [])], ["limits", R.m(["body", WhatsAppCampaignTemplates.MAX_BODY], ["title", WhatsAppCampaignTemplates.MAX_TITLE], ["button", WhatsAppCampaignTemplates.MAX_BUTTON], ["templates", WhatsAppCampaignTemplates.MAX_TEMPLATES], ["days", WhatsAppCampaignAudience.DAYS], ["quiet", WhatsAppCampaignAudience.QUIET], ["recipients", WhatsAppCampaignAudience.MAX_RECIPIENTS], ["per_hour", (R.num(WhatsAppCampaigns.PER_RUN) * 60)], ["quiet_from", WhatsAppCampaigns.QUIET_FROM], ["quiet_to", WhatsAppCampaigns.QUIET_TO], ["schedule_days", WhatsAppCampaigns.SCHEDULE_DAYS])], ["footers", WhatsAppCampaignTemplates.FOOTER], ["opt_out_titles", WhatsAppCampaignTemplates.OPT_OUT]);
  }
}
R.register(WhatsAppCampaigns)

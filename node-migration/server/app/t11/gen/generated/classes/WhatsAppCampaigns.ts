// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppCampaignRecipient } from './WhatsAppCampaignRecipient.js'
import { WhatsAppOptOut } from './WhatsAppOptOut.js'
import { WhatsAppOptOuts } from './WhatsAppOptOuts.js'
import { WhatsAppCampaignsSwitch } from './WhatsAppCampaignsSwitch.js'
import { Business } from './Business.js'
import { WhatsAppCampaignTemplates } from './WhatsAppCampaignTemplates.js'
import { WhatsAppAutoReply } from './WhatsAppAutoReply.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppCampaign } from './WhatsAppCampaign.js'
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { Activity } from './Activity.js'
import { WhatsAppCampaignTemplate } from './WhatsAppCampaignTemplate.js'
import { R, F, Cache, Log } from '../../runtime/index.js'

export class WhatsAppCampaigns {
  static fqcn = "App\\Support\\WhatsAppCampaigns"
  static get RUN_SECONDS(): any { return R.once(this, 'RUN_SECONDS', () => 40) }
  static get STOP_CLOSED(): any { return R.once(this, 'STOP_CLOSED', () => "closed") }
  static get QUALITY_RED(): any { return R.once(this, 'QUALITY_RED', () => "RED") }
  static get STOP_QUALITY(): any { return R.once(this, 'STOP_QUALITY', () => "quality_low") }
  static get WAITS_DAILY_LIMIT(): any { return R.once(this, 'WAITS_DAILY_LIMIT', () => "daily_limit") }
  static get PER_RUN(): any { return R.once(this, 'PER_RUN', () => 25) }
  static get OPTED_OUT(): any { return R.once(this, 'OPTED_OUT', () => "opted_out") }
  static get STOP_MANY_FAILURES(): any { return R.once(this, 'STOP_MANY_FAILURES', () => "many_failures") }
  static get QUIET_FROM(): any { return R.once(this, 'QUIET_FROM', () => 22) }
  static get QUIET_TO(): any { return R.once(this, 'QUIET_TO', () => 8) }
  static get META_OPTED_OUT(): any { return R.once(this, 'META_OPTED_OUT', () => "131050") }
  static get INTERRUPTED(): any { return R.once(this, 'INTERRUPTED', () => "interrupted") }
  static get STUCK_MINUTES(): any { return R.once(this, 'STUCK_MINUTES', () => 10) }
  static get STOP_RESTORED(): any { return R.once(this, 'STOP_RESTORED', () => "restored") }
  static get STOP_BY_MERCHANT(): any { return R.once(this, 'STOP_BY_MERCHANT', () => "merchant") }
  static get QUALITY_GREEN(): any { return R.once(this, 'QUALITY_GREEN', () => "GREEN") }
  static get QUALITY_YELLOW(): any { return R.once(this, 'QUALITY_YELLOW', () => "YELLOW") }
  static get TIERS(): any { return R.once(this, 'TIERS', () => R.m(["TIER_50", 50], ["TIER_250", 250], ["TIER_1K", 1000], ["TIER_2K", 2000], ["TIER_10K", 10000], ["TIER_100K", 100000], ["TIER_UNLIMITED", Number.MAX_SAFE_INTEGER])) }
  static get TIER_UNKNOWN(): any { return R.once(this, 'TIER_UNKNOWN', () => 250) }
  static get THROTTLED(): any { return R.once(this, 'THROTTLED', () => R.l("4", "80007", "130429", "131056", "131057", "429")) }
  static get FATAL(): any { return R.once(this, 'FATAL', () => R.l("0", "3", "10", "190", "200", "299", "368", "131005", "131031", "131042", "131048", "131063", "131064", "132000", "132001", "132005", "132007", "132012", "132015", "132016", "133010")) }
  static get CONNECTION_PROBLEMS(): any { return R.once(this, 'CONNECTION_PROBLEMS', () => WhatsAppBillingLock.STOPS) }
  static get MIN_TO_JUDGE(): any { return R.once(this, 'MIN_TO_JUDGE', () => 20) }
  static get LIMITS_TTL_MINUTES(): any { return R.once(this, 'LIMITS_TTL_MINUTES', () => 10) }

  static async applyStatus($connection: any, $wamid: any, $status: any): Promise<any> {
let $row: any, $stamp: any, $rank: any, $state: any, $code: any; $wamid = R.s($wamid); 
$row = (await R.call(R.call(WhatsAppCampaignRecipient.query().where("wamid", $wamid), "whereHas", ["campaign", (($q: any): any => R.call($q, "where", ["whatsapp_connection_id", R.prop($connection, "id")]))]), "first", []));
if (($row == null)) {
return false;
}
$stamp = ((R.at($status, "timestamp") != null) ? R.call(F.now(), "setTimestamp", [R.int(R.at($status, "timestamp"))]) : F.now());
$rank = R.m([WhatsAppCampaignRecipient.SENT, 1], [WhatsAppCampaignRecipient.DELIVERED, 2], [WhatsAppCampaignRecipient.READ, 3]);
$state = R.s((R.at($status, "status") ?? ""));
if (($state === "failed")) {
$code = R.s((R.at(R.at(R.at($status, "errors"), 0), "code") ?? "provider_failed"));
(await R.call(R.call($row, "forceFill", [R.m(["status", WhatsAppCampaignRecipient.FAILED], ["error_code", F.mb_substr($code, 0, 60)])]), "save", []));
if (R.same($code, WhatsAppCampaigns.META_OPTED_OUT)) {
(await WhatsAppOptOuts.add(R.int(R.prop($row, "business_id")), R.prop($row, "phone"), WhatsAppOptOut.META));
}
} else if ((R.at($rank, $state) != null)) {
(await R.call(R.call($row, "forceFill", [F.array_filter(R.m(["status", ((R.cmp(R.at($rank, $state), (R.at($rank, R.prop($row, "status")) ?? 99)) > 0) ? $state : null)], ["delivered_at", (($state === "delivered") ? (R.prop($row, "delivered_at") ?? $stamp) : null)], ["read_at", (($state === "read") ? (R.prop($row, "read_at") ?? $stamp) : null)]))]), "save", []));
}
return true;
  }

  static async available($business: any): Promise<any> {

return (($business != null) && R.t((await WhatsAppCampaignsSwitch.allows(R.int(R.prop($business, "id"))))));
  }

  static async batch($campaign: any, $until: any): Promise<any> {
let $business: any, $connection: any, $reason: any, $room: any, $sent: any, $waits: any, $next: any, $outcome: any; $until = R.num($until); 
$business = (await Business.query().find(R.prop($campaign, "business_id")));
$connection = (($business == null) ? null : (await WhatsAppCampaignTemplates.connection($business)));
if ((($business == null) || !R.t((await WhatsAppCampaigns.available($business))))) {
(await WhatsAppCampaigns.pause($campaign, WhatsAppCampaigns.STOP_CLOSED));
return 0;
}
if (((($connection == null) || !R.same(R.int(R.prop($connection, "id")), R.int(R.prop($campaign, "whatsapp_connection_id")))) || (($reason = (await WhatsAppAutoReply.blocked($connection))) != null))) {
(await WhatsAppCampaigns.pause($campaign, ($reason ?? ((await WhatsAppBillingLock.stop((await WhatsAppConnections.forBusiness(R.int(R.prop($business, "id")))))) ?? WhatsAppStatus.SKIP_NO_CONNECTION))));
return 0;
}
if (R.same((await WhatsAppCampaigns.quality($connection)), WhatsAppCampaigns.QUALITY_RED)) {
(await WhatsAppCampaigns.pause($campaign, WhatsAppCampaigns.STOP_QUALITY));
return 0;
}
(await WhatsAppCampaigns.closeStuck($campaign));
$room = (await WhatsAppCampaigns.room($connection));
$sent = 0;
$waits = (($room === 0) ? WhatsAppCampaigns.WAITS_DAILY_LIMIT : null);
if (!R.same(R.prop($campaign, "stop_reason"), $waits)) {
(await R.call(R.call(WhatsAppCampaign.query().whereKey(R.prop($campaign, "id")), "where", ["status", WhatsAppCampaign.SENDING]), "update", [R.m(["stop_reason", $waits], ["updated_at", F.now()])]));
}
L1: while ((((R.cmp($room, 0) > 0) && (R.cmp($sent, WhatsAppCampaigns.PER_RUN) < 0)) && (R.cmp(F.microtime(true), $until) < 0))) {
$next = (await WhatsAppCampaigns.claim($campaign));
if (($next == null)) {
break L1;
}
if (R.t((await WhatsAppOptOuts.has(R.int(R.prop($business, "id")), R.prop($next, "phone"))))) {
(await R.call(R.call($next, "forceFill", [R.m(["status", WhatsAppCampaignRecipient.SKIPPED], ["error_code", WhatsAppCampaigns.OPTED_OUT])]), "save", []));
continue L1;
}
$outcome = (await WhatsAppCampaigns.send($business, $connection, $campaign, $next));
if ((($outcome === "stop") || ($outcome === "later"))) {
return $sent;
}
(($sent = R.num($sent) + 1) - 1);
(($room = R.num($room) + -1) - -1);
if (R.t((await WhatsAppCampaigns.tooManyFailures($campaign)))) {
(await WhatsAppCampaigns.pause($campaign, WhatsAppCampaigns.STOP_MANY_FAILURES));
return $sent;
}
}
(await WhatsAppCampaigns.finishIfDone($campaign));
return $sent;
  }

  static async claim($campaign: any): Promise<any> {
let $i: any, $id: any, $mine: any; 
if (!R.same((await R.call(WhatsAppCampaign.query().whereKey(R.prop($campaign, "id")), "value", ["status"])), WhatsAppCampaign.SENDING)) {
return null;
}
L2: for (($i = 0); (R.cmp($i, 5) < 0); (($i = R.num($i) + 1) - 1)) {
$id = (await R.call(R.call(R.call(WhatsAppCampaignRecipient.query().where("campaign_id", R.prop($campaign, "id")), "where", ["status", WhatsAppCampaignRecipient.PENDING]), "orderBy", ["id"]), "value", ["id"]));
if (($id == null)) {
return null;
}
$mine = (await R.call(R.call(WhatsAppCampaignRecipient.query().whereKey($id), "where", ["status", WhatsAppCampaignRecipient.PENDING]), "update", [R.m(["status", WhatsAppCampaignRecipient.SENDING], ["claimed_at", F.now()], ["updated_at", F.now()])]));
if (($mine === 1)) {
return (await WhatsAppCampaignRecipient.query().find($id));
}
}
return null;
  }

  static async closeStuck($campaign: any): Promise<any> {

(await R.call(R.call(R.call(WhatsAppCampaignRecipient.query().where("campaign_id", R.prop($campaign, "id")), "where", ["status", WhatsAppCampaignRecipient.SENDING]), "where", ["claimed_at", "<", R.call(F.now(), "subMinutes", [WhatsAppCampaigns.STUCK_MINUTES])]), "update", [R.m(["status", WhatsAppCampaignRecipient.FAILED], ["error_code", WhatsAppCampaigns.INTERRUPTED], ["updated_at", F.now()])]));
  }

  static async counts($campaignId: any): Promise<any> {
let $n: any, $of: any; $campaignId = R.int($campaignId); 
$n = (await R.call(R.call(R.call(WhatsAppCampaignRecipient.query().where("campaign_id", $campaignId), "selectRaw", ["status, count(*) as n"]), "groupBy", ["status"]), "pluck", ["n", "status"]));
$of = (async (...$s$: any[]) => { let $s: any = (R.l as any)(...$s$); return R.int((await R.call(F.collect($s), "sum", [(($x: any): any => R.int((R.at($n, $x) ?? 0)))]))) });
return R.m(["pending", (await $of(WhatsAppCampaignRecipient.PENDING, WhatsAppCampaignRecipient.SENDING))], ["out", (await $of(...R.vals(WhatsAppCampaignRecipient.OUT)))], ["delivered", (await $of(WhatsAppCampaignRecipient.DELIVERED, WhatsAppCampaignRecipient.READ))], ["read", (await $of(WhatsAppCampaignRecipient.READ))], ["failed", (await $of(WhatsAppCampaignRecipient.FAILED))], ["skipped", (await $of(WhatsAppCampaignRecipient.SKIPPED))]);
  }

  static async finishIfDone($campaign: any): Promise<any> {
let $left: any; 
if (!R.t((await R.call(WhatsAppCampaignRecipient.query().where("campaign_id", R.prop($campaign, "id")), "exists", [])))) {
(await R.call(R.call(WhatsAppCampaign.query().whereKey(R.prop($campaign, "id")), "where", ["status", WhatsAppCampaign.SENDING]), "update", [R.m(["status", WhatsAppCampaign.CANCELLED], ["stop_reason", WhatsAppCampaigns.STOP_RESTORED], ["finished_at", F.now()], ["updated_at", F.now()])]));
return null;
}
$left = (await R.call(R.call(WhatsAppCampaignRecipient.query().where("campaign_id", R.prop($campaign, "id")), "whereIn", ["status", R.l(WhatsAppCampaignRecipient.PENDING, WhatsAppCampaignRecipient.SENDING)]), "exists", []));
if (!R.t($left)) {
(await R.call(R.call(WhatsAppCampaign.query().whereKey(R.prop($campaign, "id")), "where", ["status", WhatsAppCampaign.SENDING]), "update", [R.m(["status", WhatsAppCampaign.DONE], ["finished_at", F.now()], ["stats", F.json_encode((await WhatsAppCampaigns.counts(R.prop($campaign, "id"))))], ["updated_at", F.now()])]));
}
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

  static async pause($c: any, $reason: any = WhatsAppCampaigns.STOP_BY_MERCHANT): Promise<any> {
$reason = R.s($reason); 
return (await WhatsAppCampaigns.move($c, R.l(WhatsAppCampaign.SENDING, WhatsAppCampaign.SCHEDULED), R.m(["status", WhatsAppCampaign.PAUSED], ["stop_reason", F.mb_substr($reason, 0, 60)]), "أُوقفت"));
  }

  static async putBack($to: any): Promise<any> {

(await R.call(R.call($to, "forceFill", [R.m(["status", WhatsAppCampaignRecipient.PENDING], ["claimed_at", null])]), "save", []));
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

  static async room($connection: any): Promise<any> {
let $tier: any, $cap: any, $used: any; 
$tier = R.at((await WhatsAppCampaigns.limits($connection)), "tier");
$cap = (R.at(WhatsAppCampaigns.TIERS, $tier) ?? WhatsAppCampaigns.TIER_UNKNOWN);
if (R.same($cap, Number.MAX_SAFE_INTEGER)) {
return WhatsAppCampaigns.PER_RUN;
}
$used = (await R.call(R.call(R.call(R.call(WhatsAppCampaignRecipient.query().where("business_id", R.prop($connection, "business_id")), "whereIn", ["status", WhatsAppCampaignRecipient.OUT]), "where", ["sent_at", ">", R.call(F.now(), "subDay", [])]), "distinct", []), "count", ["phone"]));
return F.max(0, (R.int(F.floor((R.num($cap) * 0.9))) - R.num($used)));
  }

  static async run(): Promise<any> {
let $sent: any, $touched: any, $until: any, $campaign: any, $e: any; 
$sent = 0;
$touched = 0;
if (R.t(WhatsAppCampaigns.quietNow())) {
return R.m(["sent", 0], ["campaigns", 0]);
}
(await R.call(R.call(WhatsAppCampaign.query().where("status", WhatsAppCampaign.SCHEDULED), "where", ["scheduled_at", "<=", F.now()]), "update", [R.m(["status", WhatsAppCampaign.SENDING], ["started_at", F.now()], ["updated_at", F.now()])]));
$until = R.add(F.microtime(true), WhatsAppCampaigns.RUN_SECONDS);
L3: for (const [, v3] of R.each((await R.call(R.call(R.call(R.call(WhatsAppCampaign.query().where("status", WhatsAppCampaign.SENDING), "orderByRaw", ["last_run_at is not null"]), "orderBy", ["last_run_at"]), "orderBy", ["id"]), "get", [])))) {
$campaign = v3;
if ((R.cmp(F.microtime(true), $until) >= 0)) {
break L3;
}
(($touched = R.num($touched) + 1) - 1);
(await R.call(R.call($campaign, "forceFill", [R.m(["last_run_at", F.now()])]), "save", []));
try {
$sent = R.add($sent, (await WhatsAppCampaigns.batch($campaign, $until)));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
}
}
}
return R.m(["sent", R.cp($sent)], ["campaigns", $touched]);
  }

  static async send($business: any, $connection: any, $campaign: any, $to: any): Promise<any> {
let $m: any, $r: any, _t1: any, $code: any; 
$m = R.arr((await R.prop($campaign, "message")));
$r = (await MetaWhatsAppClient.sendTemplate($connection, R.prop($to, "phone"), R.s(R.at($m, "meta_name")), (R.at(WhatsAppCampaignTemplates.META_LANGUAGE, R.at($m, "language")) ?? "ar"), WhatsAppCampaignTemplates.values($business, R.arr(R.at($m, "variables")), R.s(R.at($m, "language")), R.prop($to, "name"))));
if (R.t(R.at($r, "ok"))) {
(await R.call(R.call($to, "forceFill", [R.m(["status", WhatsAppCampaignRecipient.SENT], ["wamid", F.mb_substr(R.s(R.at($r, "id")), 0, 191)], ["sent_at", F.now()], ["error_code", null])]), "save", []));
return "sent";
}
$code = R.s((R.t(_t1 = R.at($r, "code")) ? _t1 : "provider_failed"));
if (F.in_array($code, WhatsAppCampaigns.THROTTLED, true)) {
(await WhatsAppCampaigns.putBack($to));
return "later";
}
if ((F.in_array($code, WhatsAppCampaigns.FATAL, true) || F.in_array($code, WhatsAppCampaigns.CONNECTION_PROBLEMS, true))) {
(await WhatsAppCampaigns.putBack($to));
(await WhatsAppCampaigns.pause($campaign, $code));
Log.warning("whatsapp.campaign_stopped", R.m(["business_id", R.prop($business, "id")], ["campaign_id", R.prop($campaign, "id")], ["meta_code", $code]));
return "stop";
}
if (R.same($code, WhatsAppCampaigns.META_OPTED_OUT)) {
(await WhatsAppOptOuts.add(R.int(R.prop($business, "id")), R.prop($to, "phone"), WhatsAppOptOut.META));
}
(await R.call(R.call($to, "forceFill", [R.m(["status", WhatsAppCampaignRecipient.FAILED], ["error_code", F.mb_substr($code, 0, 60)])]), "save", []));
return "failed";
  }

  static async templatesWaiting(): Promise<any> {

try {
return (await R.call(WhatsAppCampaignTemplate.query().whereIn("status", WhatsAppCampaignTemplates.UNDER_REVIEW), "exists", []));
} catch (err: any) {
R.fatal(err);
{
return false;
}
}
  }

  static async tooManyFailures($campaign: any): Promise<any> {
let $counts: any, $tried: any; 
$counts = (await WhatsAppCampaigns.counts(R.prop($campaign, "id")));
$tried = R.add(R.at($counts, "out"), R.at($counts, "failed"));
return ((R.cmp($tried, WhatsAppCampaigns.MIN_TO_JUDGE) >= 0) && (R.cmp($tried, (R.num(R.at($counts, "failed")) * 2)) < 0));
  }

  static async waiting(): Promise<any> {

try {
return (await R.call(WhatsAppCampaign.query().whereIn("status", R.l(WhatsAppCampaign.SENDING, WhatsAppCampaign.SCHEDULED)), "exists", []));
} catch (err: any) {
R.fatal(err);
{
return false;
}
}
  }
}
R.register(WhatsAppCampaigns)

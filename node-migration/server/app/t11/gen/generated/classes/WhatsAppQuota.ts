// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { WhatsAppUsagePeriod } from './WhatsAppUsagePeriod.js'
import { R, F, DB } from '../../runtime/index.js'

export class WhatsAppQuota {
  static fqcn = "App\\Support\\WhatsAppQuota"
  static get SOURCE_MONTHLY(): any { return R.once(this, 'SOURCE_MONTHLY', () => "monthly") }
  static get DEFAULT_KEY(): any { return R.once(this, 'DEFAULT_KEY', () => "whatsapp_shared_default_monthly_limit") }
  static get FALLBACK_DEFAULT(): any { return R.once(this, 'FALLBACK_DEFAULT', () => 100) }
  static get SOURCE_CREDIT(): any { return R.once(this, 'SOURCE_CREDIT', () => "credit") }
  static get UNLIMITED(): any { return R.once(this, 'UNLIMITED', () => (-1)) }

  static async bump($businessId: any, $limit: any): Promise<any> {
let _t1: any, $year: any, $month: any, $q: any; $businessId = R.int($businessId); if ($limit != null) $limit = R.int($limit); 
(_t1 = WhatsAppQuota.period(), $year = R.at(_t1, 0), $month = R.at(_t1, 1), _t1);
$q = R.call(R.call(R.call(DB.table("whatsapp_usage_periods"), "where", ["business_id", $businessId]), "where", ["period_year", $year]), "where", ["period_month", $month]);
if (($limit != null)) {
R.call($q, "where", ["used", "<", $limit]);
}
return (await R.call($q, "update", [R.m(["used", DB.raw("used + 1")], ["updated_at", F.now()])]));
  }

  static async credits($business: any): Promise<any> {

return R.int((await R.call(R.call(DB.table("businesses"), "where", ["id", R.prop($business, "id")]), "value", ["whatsapp_message_credits"])));
  }

  static async effectiveLimit($business: any): Promise<any> {
let $own: any, $limit: any; 
$own = R.prop($business, "whatsapp_monthly_limit");
$limit = (($own == null) ? (await WhatsAppQuota.platformDefault()) : R.int($own));
return ((R.cmp($limit, 0) < 0) ? WhatsAppQuota.UNLIMITED : $limit);
  }

  static async ensureRow($businessId: any): Promise<any> {
let _t1: any, $year: any, $month: any; $businessId = R.int($businessId); 
(_t1 = WhatsAppQuota.period(), $year = R.at(_t1, 0), $month = R.at(_t1, 1), _t1);
(await R.call(DB.table("whatsapp_usage_periods"), "insertOrIgnore", [R.m(["business_id", $businessId], ["period_year", $year], ["period_month", $month], ["used", 0], ["created_at", F.now()], ["updated_at", F.now()])]));
  }

  static async grant($business: any, $messages: any): Promise<any> {
$messages = R.int($messages); 
if ((R.cmp($messages, 0) <= 0)) {
return null;
}
(await R.call(R.call(DB.table("businesses"), "where", ["id", R.prop($business, "id")]), "update", [R.m(["whatsapp_message_credits", DB.raw(("whatsapp_message_credits + " + R.s(R.int($messages))))])]));
  }

  static period(): any {
let $now: any; 
$now = F.now();
return R.l(R.int(R.prop($now, "year")), R.int(R.prop($now, "month")));
  }

  static async platformDefault(): Promise<any> {
let $raw: any; 
$raw = (await R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", WhatsAppQuota.DEFAULT_KEY]), "value", ["value"]));
return ((($raw == null) || ($raw === "")) ? WhatsAppQuota.FALLBACK_DEFAULT : R.int($raw));
  }

  static async release($business: any, $source: any = WhatsAppQuota.SOURCE_MONTHLY): Promise<any> {
let _t1: any, $year: any, $month: any; if ($source != null) $source = R.s($source); 
if (R.same($source, WhatsAppQuota.SOURCE_CREDIT)) {
(await WhatsAppQuota.grant($business, 1));
return null;
}
(_t1 = WhatsAppQuota.period(), $year = R.at(_t1, 0), $month = R.at(_t1, 1), _t1);
(await R.call(R.call(R.call(R.call(R.call(DB.table("whatsapp_usage_periods"), "where", ["business_id", R.prop($business, "id")]), "where", ["period_year", $year]), "where", ["period_month", $month]), "where", ["used", ">", 0]), "update", [R.m(["used", DB.raw("used - 1")], ["updated_at", F.now()])]));
  }

  static async reserve($business: any): Promise<any> {
let $limit: any; 
$limit = (await WhatsAppQuota.effectiveLimit($business));
if (R.same($limit, WhatsAppQuota.UNLIMITED)) {
(await WhatsAppQuota.ensureRow(R.prop($business, "id")));
(await WhatsAppQuota.bump(R.prop($business, "id"), null));
return WhatsAppQuota.SOURCE_MONTHLY;
}
(await WhatsAppQuota.ensureRow(R.prop($business, "id")));
if (((R.cmp($limit, 0) > 0) && ((await WhatsAppQuota.bump(R.prop($business, "id"), $limit)) === 1))) {
return WhatsAppQuota.SOURCE_MONTHLY;
}
return (R.t((await WhatsAppQuota.takeCredit(R.prop($business, "id")))) ? WhatsAppQuota.SOURCE_CREDIT : null);
  }

  static async snapshot($business: any): Promise<any> {
let $limit: any, $used: any, $unlimited: any, $credits: any, $monthlyGone: any; 
$limit = (await WhatsAppQuota.effectiveLimit($business));
$used = (await WhatsAppQuota.used($business));
$unlimited = R.same($limit, WhatsAppQuota.UNLIMITED);
$credits = (await WhatsAppQuota.credits($business));
$monthlyGone = (!R.t($unlimited) && (R.cmp($used, $limit) >= 0));
return R.m(["used", $used], ["limit", $limit], ["unlimited", $unlimited], ["remaining", (R.t($unlimited) ? null : F.max(0, (R.num($limit) - R.num($used))))], ["percentage", ((R.t($unlimited) || (R.cmp($limit, 0) <= 0)) ? null : F.min(100, R.int(F.round((R.div(R.num($used), R.num($limit)) * 100)))))], ["credits", $credits], ["monthly_exhausted", $monthlyGone], ["is_exhausted", (R.t($monthlyGone) && (R.cmp($credits, 0) <= 0))]);
  }

  static async takeCredit($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return ((await R.call(R.call(R.call(DB.table("businesses"), "where", ["id", $businessId]), "where", ["whatsapp_message_credits", ">", 0]), "update", [R.m(["whatsapp_message_credits", DB.raw("whatsapp_message_credits - 1")])])) === 1);
  }

  static async used($business: any): Promise<any> {
let _t1: any, $year: any, $month: any; 
(_t1 = WhatsAppQuota.period(), $year = R.at(_t1, 0), $month = R.at(_t1, 1), _t1);
return R.int((await R.call(R.call(R.call(WhatsAppUsagePeriod.query().where("business_id", R.prop($business, "id")), "where", ["period_year", $year]), "where", ["period_month", $month]), "value", ["used"])));
  }
}
R.register(WhatsAppQuota)

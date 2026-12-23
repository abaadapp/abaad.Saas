// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { WhatsAppUsagePeriod } from './WhatsAppUsagePeriod.js'
import { R, F, DB } from '../../runtime/index.js'

export class WhatsAppQuota {
  static fqcn = "App\\Support\\WhatsAppQuota"
  static get UNLIMITED(): any { return R.once(this, 'UNLIMITED', () => (-1)) }
  static get DEFAULT_KEY(): any { return R.once(this, 'DEFAULT_KEY', () => "whatsapp_shared_default_monthly_limit") }
  static get FALLBACK_DEFAULT(): any { return R.once(this, 'FALLBACK_DEFAULT', () => 100) }

  static async credits($business: any): Promise<any> {

return R.int((await R.call(R.call(DB.table("businesses"), "where", ["id", R.prop($business, "id")]), "value", ["whatsapp_message_credits"])));
  }

  static async effectiveLimit($business: any): Promise<any> {
let $own: any, $limit: any; 
$own = R.prop($business, "whatsapp_monthly_limit");
$limit = (($own == null) ? (await WhatsAppQuota.platformDefault()) : R.int($own));
return ((R.cmp($limit, 0) < 0) ? WhatsAppQuota.UNLIMITED : $limit);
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

  static async snapshot($business: any): Promise<any> {
let $limit: any, $used: any, $unlimited: any, $credits: any, $monthlyGone: any; 
$limit = (await WhatsAppQuota.effectiveLimit($business));
$used = (await WhatsAppQuota.used($business));
$unlimited = R.same($limit, WhatsAppQuota.UNLIMITED);
$credits = (await WhatsAppQuota.credits($business));
$monthlyGone = (!R.t($unlimited) && (R.cmp($used, $limit) >= 0));
return R.m(["used", $used], ["limit", $limit], ["unlimited", $unlimited], ["remaining", (R.t($unlimited) ? null : F.max(0, (R.num($limit) - R.num($used))))], ["percentage", ((R.t($unlimited) || (R.cmp($limit, 0) <= 0)) ? null : F.min(100, R.int(F.round((R.div(R.num($used), R.num($limit)) * 100)))))], ["credits", $credits], ["monthly_exhausted", $monthlyGone], ["is_exhausted", (R.t($monthlyGone) && (R.cmp($credits, 0) <= 0))]);
  }

  static async used($business: any): Promise<any> {
let _t1: any, $year: any, $month: any; 
(_t1 = WhatsAppQuota.period(), $year = R.at(_t1, 0), $month = R.at(_t1, 1), _t1);
return R.int((await R.call(R.call(R.call(WhatsAppUsagePeriod.query().where("business_id", R.prop($business, "id")), "where", ["period_year", $year]), "where", ["period_month", $month]), "value", ["used"])));
  }
}
R.register(WhatsAppQuota)

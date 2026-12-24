// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppCampaignTemplate } from './WhatsAppCampaignTemplate.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppCampaignTemplates {
  static fqcn = "App\\Support\\WhatsAppCampaignTemplates"
  static get META_LANGUAGE(): any { return R.once(this, 'META_LANGUAGE', () => R.m(["ar", "ar"], ["en", "en_US"])) }

  static async apply($t: any, $now: any): Promise<any> {
let _t1: any, $status: any, $was: any; 
$status = (_t1 = R.s((R.at($now, "status") ?? "")), (_t1 === "" || _t1 === "FLAGGED") ? R.prop($t, "status") : (_t1 === "REINSTATED" || _t1 === "UNARCHIVED") ? WhatsAppCampaignTemplate.APPROVED : F.mb_substr(R.s(R.at($now, "status")), 0, 24));
$was = R.l(R.prop($t, "status"), (await R.prop($t, "category")), R.prop($t, "rejected_reason"), R.prop($t, "quality"));
(await R.call(R.call($t, "forceFill", [R.m(["status", $status], ["category", (F.filled((R.at($now, "category") ?? null)) ? F.mb_substr(R.s(R.at($now, "category")), 0, 20) : (await R.prop($t, "category")))], ["rejected_reason", ((F.filled((R.at($now, "reason") ?? null)) && (R.at($now, "reason") !== "NONE")) ? F.mb_substr(R.s(R.at($now, "reason")), 0, 60) : (($status === "REJECTED") ? R.prop($t, "rejected_reason") : null))], ["quality", (F.filled((R.at($now, "quality") ?? null)) ? F.mb_substr(R.s(R.at($now, "quality")), 0, 12) : R.prop($t, "quality"))], ["checked_at", F.now()])]), "save", []));
return !R.same($was, R.l(R.prop($t, "status"), (await R.prop($t, "category")), R.prop($t, "rejected_reason"), R.prop($t, "quality")));
  }

  static async statusChanged($waba: any, $value: any, $pinned: any = null): Promise<any> {
let $language: any; $waba = R.s($waba); 
if ((($waba === "") || (($pinned != null) && !R.same(R.s(R.prop($pinned, "waba_id")), $waba)))) {
return null;
}
$language = F.str_replace("-", "_", R.s((R.at($value, "message_template_language") ?? "")));
(await R.call(R.call((await R.call(R.call(R.call(WhatsAppCampaignTemplate.query().where("waba_id", $waba), "where", ["meta_name", R.s((R.at($value, "message_template_name") ?? ""))]), "when", [($pinned != null), (($q: any): any => R.call($q, "where", ["business_id", R.prop($pinned, "business_id")]))]), "get", [])), "filter", [(($t: any): any => (($language === "") || R.same(R.at(WhatsAppCampaignTemplates.META_LANGUAGE, R.prop($t, "language")), $language)))]), "each", [(async ($t: any) => (await WhatsAppCampaignTemplates.apply($t, R.m(["status", (R.at($value, "event") ?? null)], ["category", (R.at($value, "message_template_category") ?? null)], ["reason", (R.at($value, "reason") ?? null)]))))]));
  }
}
R.register(WhatsAppCampaignTemplates)

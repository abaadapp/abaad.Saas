// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppCampaignTemplate } from './WhatsAppCampaignTemplate.js'
import { WhatsAppNumberChoice } from './WhatsAppNumberChoice.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppCampaignTemplates {
  static fqcn = "App\\Support\\WhatsAppCampaignTemplates"
  static get UNDER_REVIEW(): any { return R.once(this, 'UNDER_REVIEW', () => R.l("PENDING", "IN_APPEAL", "PAUSED")) }
  static get META_LANGUAGE(): any { return R.once(this, 'META_LANGUAGE', () => R.m(["ar", "ar"], ["en", "en_US"])) }
  static get NO_NAME(): any { return R.once(this, 'NO_NAME', () => R.m(["ar", "عميلنا العزيز"], ["en", "dear customer"])) }

  static async apply($t: any, $now: any): Promise<any> {
let _t1: any, $status: any, $was: any; 
$status = (_t1 = R.s((R.at($now, "status") ?? "")), (_t1 === "" || _t1 === "FLAGGED") ? R.prop($t, "status") : (_t1 === "REINSTATED" || _t1 === "UNARCHIVED") ? WhatsAppCampaignTemplate.APPROVED : F.mb_substr(R.s(R.at($now, "status")), 0, 24));
$was = R.l(R.prop($t, "status"), (await R.prop($t, "category")), R.prop($t, "rejected_reason"), R.prop($t, "quality"));
(await R.call(R.call($t, "forceFill", [R.m(["status", $status], ["category", (F.filled((R.at($now, "category") ?? null)) ? F.mb_substr(R.s(R.at($now, "category")), 0, 20) : (await R.prop($t, "category")))], ["rejected_reason", ((F.filled((R.at($now, "reason") ?? null)) && (R.at($now, "reason") !== "NONE")) ? F.mb_substr(R.s(R.at($now, "reason")), 0, 60) : (($status === "REJECTED") ? R.prop($t, "rejected_reason") : null))], ["quality", (F.filled((R.at($now, "quality") ?? null)) ? F.mb_substr(R.s(R.at($now, "quality")), 0, 12) : R.prop($t, "quality"))], ["checked_at", F.now()])]), "save", []));
return !R.same($was, R.l(R.prop($t, "status"), (await R.prop($t, "category")), R.prop($t, "rejected_reason"), R.prop($t, "quality")));
  }

  static async connection($business: any): Promise<any> {
let $c: any; 
$c = ((await WhatsAppNumberChoice.connection(R.int(R.prop($business, "id")), WhatsAppNumberChoice.CAMPAIGNS)) ?? (await WhatsAppConnections.forBusiness(R.int(R.prop($business, "id")))));
return (((($c != null) && R.t((await R.call($c, "isUsable", [])))) && F.filled(R.prop($c, "waba_id"))) ? $c : null);
  }

  static async statusChanged($waba: any, $value: any, $pinned: any = null): Promise<any> {
let $language: any; $waba = R.s($waba); 
if ((($waba === "") || (($pinned != null) && !R.same(R.s(R.prop($pinned, "waba_id")), $waba)))) {
return null;
}
$language = F.str_replace("-", "_", R.s((R.at($value, "message_template_language") ?? "")));
(await R.call(R.call((await R.call(R.call(R.call(WhatsAppCampaignTemplate.query().where("waba_id", $waba), "where", ["meta_name", R.s((R.at($value, "message_template_name") ?? ""))]), "when", [($pinned != null), (($q: any): any => R.call($q, "where", ["business_id", R.prop($pinned, "business_id")]))]), "get", [])), "filter", [(($t: any): any => (($language === "") || R.same(R.at(WhatsAppCampaignTemplates.META_LANGUAGE, R.prop($t, "language")), $language)))]), "each", [(async ($t: any) => (await WhatsAppCampaignTemplates.apply($t, R.m(["status", (R.at($value, "event") ?? null)], ["category", (R.at($value, "message_template_category") ?? null)], ["reason", (R.at($value, "reason") ?? null)]))))]));
  }

  static store($business: any, $language: any): any {
let _t1: any; $language = R.s($language); 
return F.trim(R.s((($language === "en") ? (R.t(_t1 = R.prop($business, "name_en")) ? _t1 : R.prop($business, "name")) : R.prop($business, "name"))));
  }

  static async sync($business: any): Promise<any> {
let $connection: any, $ours: any, $r: any, $seen: any, $changed: any, $t: any, $row: any; 
$connection = (await WhatsAppCampaignTemplates.connection($business));
if (($connection == null)) {
return R.m(["ok", false], ["changed", 0], ["message", F.__("الحملات تخرج من رقم متجرك — اربطه أولًا.")]);
}
$ours = (await R.call(R.call(WhatsAppCampaignTemplate.query().where("business_id", R.prop($business, "id")), "where", ["waba_id", R.s(R.prop($connection, "waba_id"))]), "get", []));
if (R.t(R.call($ours, "isEmpty", []))) {
return R.m(["ok", true], ["changed", 0], ["message", null]);
}
$r = (await MetaWhatsAppClient.templateRows($connection));
if (!R.t(R.at($r, "ok"))) {
return R.m(["ok", false], ["changed", 0], ["message", R.at($r, "message")]);
}
$seen = R.call(F.collect(R.at($r, "rows")), "keyBy", [(($row: any): any => ((R.s((R.at($row, "name") ?? "")) + "|") + R.s((R.at($row, "language") ?? ""))))]);
$changed = 0;
L1: for (const [, v1] of R.each($ours)) {
$t = v1;
$row = (await R.call($seen, "get", [((R.s(R.prop($t, "meta_name")) + "|") + R.s(R.at(WhatsAppCampaignTemplates.META_LANGUAGE, R.prop($t, "language"))))]));
$changed = R.add($changed, (R.t((await WhatsAppCampaignTemplates.apply($t, (($row == null) ? R.m(["status", "DELETED"]) : R.m(["status", (R.at($row, "status") ?? null)], ["category", (R.at($row, "category") ?? null)], ["reason", (R.at($row, "rejected_reason") ?? null)], ["quality", (R.at(R.at($row, "quality_score"), "score") ?? null)]))))) ? 1 : 0));
}
return R.m(["ok", true], ["changed", R.cp($changed)], ["message", null]);
  }

  static values($business: any, $variables: any, $language: any, $name: any): any {
let $clean: any; $language = R.s($language); if ($name != null) $name = R.s($name); 
$clean = (($v: any): any => { $v = R.s($v); return F.trim(R.s(F.preg_replace("/\\s+/u", " ", $v))) });
return F.array_map((($v: any): any => { let _t1c1: any; return (($v === "store") ? $clean(WhatsAppCampaignTemplates.store($business, $language)) : (R.t(_t1c1 = $clean(R.s($name))) ? _t1c1 : R.at(WhatsAppCampaignTemplates.NO_NAME, $language))) }), $variables);
  }
}
R.register(WhatsAppCampaignTemplates)

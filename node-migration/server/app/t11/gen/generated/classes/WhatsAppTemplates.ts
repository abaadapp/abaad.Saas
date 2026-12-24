// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppInbox } from './WhatsAppInbox.js'
import { WhatsAppTemplateMapping } from './WhatsAppTemplateMapping.js'
import { PublicDocument } from './PublicDocument.js'
import { Money } from './Money.js'
import { WhatsAppEvent } from './WhatsAppEvent.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppTemplates {
  static fqcn = "App\\Support\\WhatsAppTemplates"
  static get APPROVED(): any { return R.once(this, 'APPROVED', () => "APPROVED") }

  static async approvalState($scope: any, $businessId: any = null): Promise<any> {
let $rows: any; $scope = R.s($scope); if ($businessId != null) $businessId = R.int($businessId); 
$rows = (await R.call(R.call(R.call(R.call(R.call(WhatsAppTemplateMapping.query().where("scope_type", $scope), "when", [($businessId == null), (($q: any): any => R.call($q, "whereNull", ["business_id"]))]), "when", [($businessId != null), (($q: any): any => R.call($q, "where", ["business_id", $businessId]))]), "where", ["enabled", true]), "where", ["event_type", "!=", WhatsAppInbox.FOLLOW_UP_EVENT]), "get", [R.l("meta_status")]));
if ((R.t(R.call($rows, "isEmpty", [])) || R.t(R.call($rows, "every", [(($r: any): any => F.blank(R.prop($r, "meta_status")))])))) {
return null;
}
return R.call($rows, "every", [(($r: any): any => R.same(R.prop($r, "meta_status"), WhatsAppTemplates.APPROVED))]);
  }

  static async invoiceSendVariables($business: any, $invoice: any): Promise<any> {
let $url: any; 
$url = (await PublicDocument.url($invoice));
return (($url == null) ? null : R.m(R.spread(WhatsAppTemplates.invoiceVariables($business, $invoice)), [R.NEXT, $url]));
  }

  static invoiceVariables($business: any, $invoice: any): any {
let _t1: any; 
return R.l(R.s((R.t(_t1 = R.prop($business, "name")) ? _t1 : F.__("متجر"))), R.s(R.prop($invoice, "number")));
  }

  static async paidVariables($business: any, $invoice: any, $amount: any): Promise<any> {
$amount = R.num($amount); 
return R.m(R.spread(WhatsAppTemplates.invoiceVariables($business, $invoice)), [R.NEXT, Money.format($amount, (await Money.of(R.int(R.prop($business, "id")))))]);
  }

  static async platformStatus(): Promise<any> {
let $rows: any; 
$rows = (await R.call(R.call((await R.call(WhatsAppTemplateMapping.query(), "platform", [])), "orderBy", ["id"]), "get", []));
return R.m(["synced_at", R.call(F.optional((await R.call($rows, "max", ["meta_synced_at"]))), "format", ["Y-m-d H:i"])], ["approved", (await R.call(R.call($rows, "where", ["meta_status", WhatsAppTemplates.APPROVED]), "count", []))], ["total", (await R.call($rows, "count", []))], ["rows", R.call(R.call($rows, "map", [(($m: any): any => R.m(["event", WhatsAppEvent.label(R.prop($m, "event_type"))], ["name", R.prop($m, "template_name")], ["status", R.prop($m, "meta_status")]))]), "all", [])]);
  }

  static async resolve($business: any, $event: any, $mode: any, $wantedLanguage: any = null): Promise<any> {
let $mapping: any, $english: any; $event = R.s($event); $mode = R.s($mode); if ($wantedLanguage != null) $wantedLanguage = R.s($wantedLanguage); 
$mapping = (R.same($mode, WhatsAppMode.BUSINESS_OWN) ? (await R.call(R.call(R.call(R.call(WhatsAppTemplateMapping.query().where("scope_type", WhatsAppMode.OWNER_BUSINESS), "where", ["business_id", R.prop($business, "id")]), "where", ["event_type", $event]), "where", ["enabled", true]), "first", [])) : (await R.call(R.call(R.call((await R.call(WhatsAppTemplateMapping.query(), "platform", [])), "where", ["event_type", $event]), "where", ["enabled", true]), "first", [])));
if (((($mapping != null) && F.filled(R.prop($mapping, "meta_status"))) && !R.same(R.prop($mapping, "meta_status"), WhatsAppTemplates.APPROVED))) {
return null;
}
if ((((($mapping != null) && R.same($mode, WhatsAppMode.BUSINESS_OWN)) && R.t(WhatsAppEvent.isRibbonBusiness(R.int(R.prop($business, "id"))))) && !R.same(R.prop($mapping, "meta_status"), WhatsAppTemplates.APPROVED))) {
return null;
}
if ((((((($mapping != null) && R.same($mode, WhatsAppMode.BUSINESS_OWN)) && R.t(WhatsAppEvent.isRibbonBusiness(R.int(R.prop($business, "id"))))) && R.same($event, WhatsAppEvent.ORDER_RECEIVED)) && F.str_starts_with(F.strtolower(R.s($wantedLanguage)), "en")) && F.in_array("en", R.arr((R.prop($mapping, "approved_languages") ?? R.l())), true))) {
$english = R.clone($mapping);
R.setProp($english, "template_name", WhatsAppEvent.templateNameForBusinessLanguage(R.int(R.prop($business, "id")), $event, "en"));
R.setProp($english, "language_code", "en");
R.setProp($english, "approved_languages", R.l("en"));
return $english;
}
return $mapping;
  }

  static async seed($scope: any, $businessId: any, $language: any): Promise<any> {
let $event: any; $scope = R.s($scope); if ($businessId != null) $businessId = R.int($businessId); if ($language != null) $language = R.s($language); 
$language ??= R.s(F.config("whatsapp.language", "ar"));
L1: for (const [, v1] of R.each(F.array_diff(WhatsAppEvent.DEFAULT_EVENTS, WhatsAppEvent.ON_APPROVAL))) {
$event = v1;
(await WhatsAppTemplateMapping.query().firstOrCreate(R.m(["scope_type", $scope], ["business_id", $businessId], ["event_type", $event]), R.m(["template_name", (($businessId != null) ? WhatsAppEvent.templateNameForBusiness($businessId, $event) : R.at(WhatsAppEvent.DEFAULT_TEMPLATES, $event))], ["language_code", $language], ["enabled", true], ["variable_mapping", R.m(["1", "business_name"], ["2", "order_number"])])));
}
  }

  static async seedBusinessDefaults($businessId: any, $language: any = null): Promise<any> {
let $event: any, $name: any, $row: any; $businessId = R.int($businessId); if ($language != null) $language = R.s($language); 
$language ??= R.s(F.config("whatsapp.language", "ar"));
if (!R.t(WhatsAppEvent.isRibbonBusiness($businessId))) {
(await WhatsAppTemplates.seed(WhatsAppMode.OWNER_BUSINESS, $businessId, $language));
return null;
}
(await R.call(R.call(R.call(WhatsAppTemplateMapping.query().where("scope_type", WhatsAppMode.OWNER_BUSINESS), "where", ["business_id", $businessId]), "whereNotIn", ["event_type", R.m(R.spread(WhatsAppEvent.RIBBON_EVENTS), [R.NEXT, WhatsAppInbox.FOLLOW_UP_EVENT], R.spread(WhatsAppEvent.GUIDED_ORDER), R.spread(WhatsAppEvent.MANUAL))]), "delete", []));
L2: for (const [, v2] of R.each(WhatsAppEvent.RIBBON_EVENTS)) {
$event = v2;
$name = WhatsAppEvent.templateNameForBusiness($businessId, $event);
$row = (await WhatsAppTemplateMapping.query().firstOrNew(R.m(["scope_type", WhatsAppMode.OWNER_BUSINESS], ["business_id", $businessId], ["event_type", $event])));
if ((R.t(R.prop($row, "exists")) && !R.same(R.prop($row, "template_name"), $name))) {
R.call($row, "forceFill", [R.m(["meta_status", null], ["meta_synced_at", null], ["approved_languages", null], ["body_by_language", null])]);
}
(await R.call(R.call($row, "forceFill", [R.m(["template_name", $name], ["language_code", $language], ["enabled", true], ["variable_mapping", R.l()])]), "save", []));
}
  }

  static async seedPlatformDefaults($language: any = null): Promise<any> {
if ($language != null) $language = R.s($language); 
(await WhatsAppTemplates.seed(WhatsAppMode.OWNER_PLATFORM, null, $language));
  }

  static async snapshot($scope: any, $businessId: any, $template: any, $language: any, $variables: any): Promise<any> {
let $mappingQuery: any, $mapping: any, $body: any, $values: any, $known: any, $text: any; $scope = R.s($scope); if ($businessId != null) $businessId = R.int($businessId); if ($template != null) $template = R.s($template); if ($language != null) $language = R.s($language); 
if (F.blank($template)) {
return null;
}
$mappingQuery = R.call(R.call(WhatsAppTemplateMapping.query().where("scope_type", $scope), "when", [($businessId == null), (($q: any): any => R.call($q, "whereNull", ["business_id"]))]), "when", [($businessId != null), (($q: any): any => R.call($q, "where", ["business_id", $businessId]))]);
if (((($businessId != null) && R.t(WhatsAppEvent.isRibbonBusiness(R.int($businessId)))) && R.same($template, WhatsAppEvent.templateNameForBusinessLanguage(R.int($businessId), WhatsAppEvent.ORDER_RECEIVED, "en")))) {
R.call($mappingQuery, "where", ["event_type", WhatsAppEvent.ORDER_RECEIVED]);
} else {
R.call($mappingQuery, "where", ["template_name", $template]);
}
$mapping = (await R.call(R.call((await R.call(R.call($mappingQuery, "orderBy", ["id"]), "get", [R.l("body_by_language")])), "map", [(($m: any): any => R.arr((R.prop($m, "body_by_language") ?? R.l())))]), "first", [(($bodies: any): any => (R.at($bodies, R.s($language)) != null))]));
$body = (R.at($mapping, R.s($language)) ?? null);
if ((!F.is_string($body) || ($body === ""))) {
return null;
}
$values = F.array_values($variables);
$known = true;
$text = F.preg_replace_callback("/\\{\\{\\s*([^}]*?)\\s*\\}\\}/u", (($m: any): any => { let $n: any; $n = (R.t(F.ctype_digit(R.at($m, 1))) ? R.int(R.at($m, 1)) : 0);
if (((R.cmp($n, 1) < 0) || !F.array_key_exists((R.num($n) - 1), $values))) {
$known = false;
return R.at($m, 0);
}
return R.s(R.at($values, (R.num($n) - 1))); }), $body);
return ((R.t($known) && F.is_string($text)) ? $text : null);
  }

  static taskVariables($business: any, $invoice: any, $mode: any = null): any {
if ($mode != null) $mode = R.s($mode); 
if ((R.t(WhatsAppEvent.isRibbonBusiness(R.int(R.prop($business, "id")))) && R.same($mode, WhatsAppMode.BUSINESS_OWN))) {
return R.l();
}
return WhatsAppTemplates.invoiceVariables($business, $invoice);
  }

  static variables($business: any, $order: any, $mode: any = null): any {
let _t1: any; if ($mode != null) $mode = R.s($mode); 
if ((R.t(WhatsAppEvent.isRibbonBusiness(R.int(R.prop($business, "id")))) && R.same($mode, WhatsAppMode.BUSINESS_OWN))) {
return R.l();
}
return R.l(R.s((R.t(_t1 = R.prop($business, "name")) ? _t1 : F.__("متجر"))), R.s(R.prop($order, "number")));
  }
}
R.register(WhatsAppTemplates)

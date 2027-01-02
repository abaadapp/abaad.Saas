// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (حالُ القوالب لغةً لغة): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppInbox } from './WhatsAppInbox.js'
import { WhatsAppTemplateMapping } from './WhatsAppTemplateMapping.js'
import { WhatsAppOrders } from './WhatsAppOrders.js'
import { WhatsAppEvent } from './WhatsAppEvent.js'
import { PublicDocument } from './PublicDocument.js'
import { Money } from './Money.js'
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { R, F } from '../../runtime/index.js'
import { approvedElsewhere, noticeRead, noticeTold, readStarts } from '../../../../flows/hooks.js'
import { toJs } from '../../../../runtime/core.js'

export class WhatsAppTemplates {
  static fqcn = "App\\Support\\WhatsAppTemplates"
  static get MISSING(): any { return R.once(this, 'MISSING', () => "MISSING") }
  static get APPROVED(): any { return R.once(this, 'APPROVED', () => "APPROVED") }

  /** أسماءُ قوالب إشعارات النظام كلِّها: ما لأبعاد وما للمتجر وما لسعود */
  static names(): string[] {
const $maps: any[] = [WhatsAppEvent.DEFAULT_TEMPLATES, WhatsAppEvent.GUIDED_TEMPLATES, WhatsAppEvent.RIBBON_TEMPLATES, WhatsAppEvent.RIBBON_GUIDED_TEMPLATES];
return [...new Set([...$maps.flatMap(($m: any) => Object.values(toJs($m))), ...Object.values(toJs(WhatsAppEvent.RIBBON_LANGUAGE_TEMPLATES)).flatMap(($m: any) => Object.values($m)), WhatsAppEvent.INVOICE_SEND_TEMPLATE, WhatsAppInbox.FOLLOW_UP_TEMPLATE])] as string[];
  }

  /**
   * إشعارُ Meta بحال قالبٍ من إشعارات النظام: تُكتب حالُ لغته، ويُحدَّث الصفُّ الذي يسأله الإرسال (`resolve`) كما تفعل القراءةُ كلَّ ساعة.
   * والمتجرُ الذي رقمُ إشعاراته على حسابٍ آخر لا يُمسّ صفُّه.
   */
  static async statusChanged($waba: any, $value: any, $time: any = null, $pinned: any = null): Promise<void> {
$waba = R.s($waba);
if ($pinned != null && R.s(R.prop($pinned, "waba_id")) !== $waba) return;
await noticeTold($waba, toJs($value), $pinned == null ? null : Number(R.prop($pinned, "business_id")), $time, WhatsAppTemplates.names(), async ($businessId: number | null, $name: string, $language: string, $status: string) => {
const $line: any = ($businessId == null) ? (await WhatsAppConnections.platform()) : (await WhatsAppConnections.forBusiness($businessId));
if ($line == null || R.s(R.prop($line, "waba_id")) !== $waba) return;
// قالبٌ صفُّه يُنشأ عند اعتماده (`ON_APPROVAL`): يُربط بحدثه الآن لا بعد ساعة. بلغة المتجر وحدها، فلا تسبقها الأخرى؛ وما جاء بغيرها تربطه القراءة
if ($businessId != null && $status === WhatsAppTemplates.APPROVED && $language === R.s(F.config("whatsapp.language", "ar")) && !R.t(WhatsAppEvent.isRibbonBusiness($businessId))) (await WhatsAppTemplates.adopt(R.m([$name, R.m([$language, $status])]), WhatsAppMode.OWNER_BUSINESS, $businessId));
const $query: any = ($businessId == null) ? (await R.call(WhatsAppTemplateMapping.query(), "platform", [])) : R.call(WhatsAppTemplateMapping.query().where("scope_type", WhatsAppMode.OWNER_BUSINESS), "where", ["business_id", $businessId]);
for (const [, $row] of R.each((await R.call($query, "get", [])))) {
const $event = R.s(R.prop($row, "event_type")), $own = R.s(R.prop($row, "template_name")) === $name;
// قالبُ سعود الإنجليزيّ باسمٍ آخر: لغةٌ معتمدةٌ في الصفّ نفسه، لا حالُ الصفّ
const $alternate = !$own && $businessId != null && $event === WhatsAppEvent.ORDER_RECEIVED && $language.toLowerCase().startsWith("en") && R.t(WhatsAppEvent.isRibbonBusiness($businessId)) && WhatsAppEvent.templateNameForBusinessLanguage($businessId, $event, "en") === $name;
if (!$own && !$alternate) continue;
if ($event === R.s(WhatsAppInbox.FOLLOW_UP_EVENT) && $businessId != null && $status !== WhatsAppTemplates.APPROVED && (await approvedElsewhere($businessId, $waba, $name))) continue;
const $lang = $alternate ? "en" : $language, $has: string[] = toJs(R.prop($row, "approved_languages") ?? R.l()).map(String).filter(($l: string) => $l !== $lang);
if ($status === WhatsAppTemplates.APPROVED) $has.push($lang);
(await R.call(R.call($row, "forceFill", [R.m(["approved_languages", R.l(...$has)], ...(($own && R.s(R.prop($row, "language_code")) === $language) ? [["meta_status", ($status === "DELETED") ? WhatsAppTemplates.MISSING : $status]] : []) as any)]), "save", []));
}
});
  }

  static async adopt($templates: any, $scope: any, $businessId: any): Promise<any> {
let $preferred: any, $approved: any, $event: any, $name: any, $language: any; $scope = R.s($scope); if ($businessId != null) $businessId = R.int($businessId); 
$preferred = R.s(F.config("whatsapp.language", "ar"));
if ((R.same($scope, WhatsAppMode.OWNER_BUSINESS) && ($businessId != null))) {
$approved = F.array_keys(F.array_filter(R.arr((R.at($templates, WhatsAppInbox.FOLLOW_UP_TEMPLATE) ?? R.l())), (($status: any): any => R.same($status, WhatsAppTemplates.APPROVED))));
if (!R.same($approved, R.l())) {
(await WhatsAppTemplateMapping.query().firstOrCreate(R.m(["scope_type", $scope], ["business_id", $businessId], ["event_type", WhatsAppInbox.FOLLOW_UP_EVENT]), R.m(["template_name", WhatsAppInbox.FOLLOW_UP_TEMPLATE], ["language_code", ((F.in_array($preferred, $approved, true) || F.in_array("*", $approved, true)) ? $preferred : R.s(R.at($approved, 0)))], ["enabled", true], ["variable_mapping", R.m(["1", "business_name"])])));
}
}
if (((R.same($scope, WhatsAppMode.OWNER_BUSINESS) && ($businessId != null)) && R.t(WhatsAppOrders.allowed($businessId)))) {
L1: for (const [, v1] of R.each(WhatsAppEvent.GUIDED_ORDER)) {
$event = v1;
$name = WhatsAppEvent.guidedTemplateName($businessId, $event);
$approved = F.array_keys(F.array_filter(R.arr((R.at($templates, $name) ?? R.l())), (($status: any): any => R.same($status, WhatsAppTemplates.APPROVED))));
if (R.same($approved, R.l())) {
continue L1;
}
(await WhatsAppTemplateMapping.query().firstOrCreate(R.m(["scope_type", $scope], ["business_id", $businessId], ["event_type", $event]), R.m(["template_name", $name], ["language_code", ((F.in_array($preferred, $approved, true) || F.in_array("*", $approved, true)) ? $preferred : R.s(R.at($approved, 0)))], ["enabled", true], ["variable_mapping", (R.same($event, WhatsAppEvent.ORDER_PAYMENT_LINK) ? R.m(["1", "customer_name"], ["2", "invoice_number"], ["3", "amount"], ["4", "payment_link"]) : R.m(["1", "customer_name"], ["2", "invoice_number"], ["3", "amount"], ["4", "schedule"]))])));
}
}
L2: for (const [, v2] of R.each(WhatsAppEvent.MANUAL)) {
$event = v2;
$approved = F.array_keys(F.array_filter(R.arr((R.at($templates, WhatsAppEvent.INVOICE_SEND_TEMPLATE) ?? R.l())), (($status: any): any => R.same($status, WhatsAppTemplates.APPROVED))));
if (R.same($approved, R.l())) {
continue L2;
}
(await WhatsAppTemplateMapping.query().firstOrCreate(R.m(["scope_type", $scope], ["business_id", $businessId], ["event_type", $event]), R.m(["template_name", WhatsAppEvent.INVOICE_SEND_TEMPLATE], ["language_code", ((F.in_array($preferred, $approved, true) || F.in_array("*", $approved, true)) ? $preferred : R.s(R.at($approved, 0)))], ["enabled", true], ["variable_mapping", R.m(["1", "business_name"], ["2", "invoice_number"], ["3", "invoice_link"])])));
}
L3: for (const [, v3] of R.each(WhatsAppEvent.ON_APPROVAL)) {
$event = v3;
if ((($businessId != null) && !R.t(WhatsAppEvent.allowedForBusiness($businessId, $event)))) {
continue L3;
}
$name = (($businessId != null) ? WhatsAppEvent.templateNameForBusiness($businessId, $event) : R.at(WhatsAppEvent.DEFAULT_TEMPLATES, $event));
$approved = F.array_keys(F.array_filter(R.arr((R.at($templates, $name) ?? R.l())), (($status: any): any => R.same($status, WhatsAppTemplates.APPROVED))));
if (R.same($approved, R.l())) {
continue L3;
}
$language = ((F.in_array($preferred, $approved, true) || F.in_array("*", $approved, true)) ? $preferred : R.s(R.at($approved, 0)));
(await WhatsAppTemplateMapping.query().firstOrCreate(R.m(["scope_type", $scope], ["business_id", $businessId], ["event_type", $event]), R.m(["template_name", $name], ["language_code", $language], ["enabled", true], ["variable_mapping", R.m(["1", "business_name"], ["2", "invoice_number"], ["3", "amount"])])));
}
  }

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
L4: for (const [, v4] of R.each(F.array_diff(WhatsAppEvent.DEFAULT_EVENTS, WhatsAppEvent.ON_APPROVAL))) {
$event = v4;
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
L5: for (const [, v5] of R.each(WhatsAppEvent.RIBBON_EVENTS)) {
$event = v5;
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

  /** ‎$followUp‎: رقمٌ لا تخرج منه الإشعارات — لا يُقرأ منه إلّا قالبُ متابعة المحادثات: المحادثةُ تُجاب من رقمها هي */
  static async sync($connection: any, $scope: any, $businessId: any = null, $followUp: boolean = false): Promise<any> {
let $result: any, $rows: any, $approved: any, $row: any, $byLanguage: any, $status: any, $approvedLanguages: any, $alternateEnglishName: any, $alternateStatuses: any, $englishApproved: any, $bodies: any, $lang: any, $text: any; $scope = R.s($scope); if ($businessId != null) $businessId = R.int($businessId); 
const $since = readStarts(), $account = R.s(R.prop($connection, "waba_id"));
$result = (await MetaWhatsAppClient.templates($connection));
(await noticeRead($businessId, $account, R.t(R.at($result, "ok")) ? toJs(R.at($result, "rows")) : null, WhatsAppTemplates.names(), $since));
if (!R.t(R.at($result, "ok"))) {
return R.m(["ok", false], ["checked", 0], ["approved", 0], ["message", R.at($result, "message")]);
}
(await WhatsAppTemplates.adopt($followUp ? R.m([WhatsAppInbox.FOLLOW_UP_TEMPLATE, R.at(R.at($result, "templates"), WhatsAppInbox.FOLLOW_UP_TEMPLATE) ?? R.l()]) : R.at($result, "templates"), $scope, $businessId));
$rows = (await R.call(R.call(R.call(WhatsAppTemplateMapping.query().where("scope_type", $scope), "when", [($businessId == null), (($q: any): any => R.call($q, "whereNull", ["business_id"]))]), "when", [($businessId != null), (($q: any): any => R.call($q, "where", ["business_id", $businessId]))]), "get", []));
$approved = 0;
L6: for (const [, v6] of R.each($rows)) {
$row = v6;
const $inbox = R.same(R.prop($row, "event_type"), WhatsAppInbox.FOLLOW_UP_EVENT);
if ($followUp && !$inbox) continue L6;
$byLanguage = (R.at(R.at($result, "templates"), R.prop($row, "template_name")) ?? R.l());
$status = (R.at($byLanguage, R.prop($row, "language_code")) ?? (R.at($byLanguage, "*") ?? WhatsAppTemplates.MISSING));
// صفٌّ واحدٌ لقالب المتابعة ورقمان: ما اعتُمد على حساب الآخر لا يُكتب فوقه
if ($inbox && $businessId != null && !R.same($status, WhatsAppTemplates.APPROVED) && (await approvedElsewhere(Number($businessId), $account, R.s(R.prop($row, "template_name"))))) continue L6;
$approvedLanguages = R.cp(R.call(R.call(R.call(R.call(R.call(R.call(F.collect($byLanguage), "filter", [(($s: any): any => R.same($s, WhatsAppTemplates.APPROVED))]), "keys", []), "map", [(($row: any): any => (($lang: any): any => (($lang === "*") ? R.s(R.prop($row, "language_code")) : R.s($lang))))($row)]), "unique", []), "values", []), "all", []));
$alternateEnglishName = (((($businessId != null) && R.t(WhatsAppEvent.isRibbonBusiness(R.int($businessId)))) && R.same(R.prop($row, "event_type"), WhatsAppEvent.ORDER_RECEIVED)) ? WhatsAppEvent.templateNameForBusinessLanguage(R.int($businessId), R.prop($row, "event_type"), "en") : null);
if ((($alternateEnglishName != null) && !R.same($alternateEnglishName, R.prop($row, "template_name")))) {
$alternateStatuses = R.arr((R.at(R.at($result, "templates"), $alternateEnglishName) ?? R.l()));
$englishApproved = R.call(F.collect($alternateStatuses), "contains", [(($s: any, $lang: any): any => (F.str_starts_with(F.strtolower(R.s($lang)), "en") && R.same($s, WhatsAppTemplates.APPROVED)))]);
if ((R.t($englishApproved) && !F.in_array("en", R.cp($approvedLanguages), true))) {
$approvedLanguages = R.put($approvedLanguages, [R.NEXT], "en");
}
}
$bodies = R.l();
L7: for (const [k7, v7] of R.each(R.arr((R.at(R.at($result, "bodies"), R.prop($row, "template_name")) ?? R.l())))) {
$lang = k7;
$text = v7;
$bodies = R.put($bodies, [(($lang === "*") ? R.s(R.prop($row, "language_code")) : R.s($lang))], R.s($text));
}
if ((($alternateEnglishName != null) && !R.same($alternateEnglishName, R.prop($row, "template_name")))) {
L8: for (const [k8, v8] of R.each(R.arr((R.at(R.at($result, "bodies"), $alternateEnglishName) ?? R.l())))) {
$lang = k8;
$text = v8;
if (F.str_starts_with(F.strtolower(R.s($lang)), "en")) {
$bodies = R.put($bodies, ["en"], R.s($text));
break L8;
}
}
}
(await R.call(R.call($row, "forceFill", [R.m(["meta_status", $status], ["approved_languages", R.cp($approvedLanguages)], ["body_by_language", (R.same($bodies, R.l()) ? null : $bodies)], ["meta_synced_at", F.now()])]), "save", []));
if (R.same($status, WhatsAppTemplates.APPROVED)) {
(($approved = R.num($approved) + 1) - 1);
}
}
return R.m(["ok", true], ["checked", (await R.call($rows, "count", []))], ["approved", $approved], ["message", null], ["rows", R.at($result, "rows")]);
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

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppCampaignTemplate } from './WhatsAppCampaignTemplate.js'
import { ChannelAutomations } from './ChannelAutomations.js'
import { WhatsAppNumberChoice } from './WhatsAppNumberChoice.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { Activity } from './Activity.js'
import { WhatsAppCampaign } from './WhatsAppCampaign.js'
import { R, F, Str } from '../../runtime/index.js'

export class WhatsAppCampaignTemplates {
  static fqcn = "App\\Support\\WhatsAppCampaignTemplates"
  static get MAX_TITLE(): any { return R.once(this, 'MAX_TITLE', () => 80) }
  static get LANGUAGES(): any { return R.once(this, 'LANGUAGES', () => R.l("ar", "en")) }
  static get MAX_BODY(): any { return R.once(this, 'MAX_BODY', () => 900) }
  static get MAX_BUTTON(): any { return R.once(this, 'MAX_BUTTON', () => 25) }
  static get MAX_TEMPLATES(): any { return R.once(this, 'MAX_TEMPLATES', () => 30) }
  static get PREFIX(): any { return R.once(this, 'PREFIX', () => "abaad_offer_") }
  static get META_LANGUAGE(): any { return R.once(this, 'META_LANGUAGE', () => R.m(["ar", "ar"], ["en", "en_US"])) }
  static get FOOTER(): any { return R.once(this, 'FOOTER', () => R.m(["ar", "لا تريد عروضنا؟ اضغط «إيقاف الرسائل»"], ["en", "No more offers? Tap “Stop messages”"])) }
  static get OPT_OUT(): any { return R.once(this, 'OPT_OUT', () => R.m(["ar", "إيقاف الرسائل"], ["en", "Stop messages"])) }
  static get VARIABLES(): any { return R.once(this, 'VARIABLES', () => R.m(["name", R.l("{الاسم}", "{name}")], ["store", R.l("{المتجر}", "{store}")])) }
  static get NO_NAME(): any { return R.once(this, 'NO_NAME', () => R.m(["ar", "عميلنا العزيز"], ["en", "dear customer"])) }

  static async apply($t: any, $now: any): Promise<any> {
let _t1: any, $status: any, $was: any; 
$status = (_t1 = R.s((R.at($now, "status") ?? "")), (_t1 === "" || _t1 === "FLAGGED") ? R.prop($t, "status") : (_t1 === "REINSTATED" || _t1 === "UNARCHIVED") ? WhatsAppCampaignTemplate.APPROVED : F.mb_substr(R.s(R.at($now, "status")), 0, 24));
$was = R.l(R.prop($t, "status"), (await R.prop($t, "category")), R.prop($t, "rejected_reason"), R.prop($t, "quality"));
(await R.call(R.call($t, "forceFill", [R.m(["status", $status], ["category", (F.filled((R.at($now, "category") ?? null)) ? F.mb_substr(R.s(R.at($now, "category")), 0, 20) : (await R.prop($t, "category")))], ["rejected_reason", ((F.filled((R.at($now, "reason") ?? null)) && (R.at($now, "reason") !== "NONE")) ? F.mb_substr(R.s(R.at($now, "reason")), 0, 60) : (($status === "REJECTED") ? R.prop($t, "rejected_reason") : null))], ["quality", (F.filled((R.at($now, "quality") ?? null)) ? F.mb_substr(R.s(R.at($now, "quality")), 0, 12) : R.prop($t, "quality"))], ["checked_at", F.now()])]), "save", []));
return !R.same($was, R.l(R.prop($t, "status"), (await R.prop($t, "category")), R.prop($t, "rejected_reason"), R.prop($t, "quality")));
  }

  static async button($business: any, $data: any): Promise<any> {
let $title: any, $url: any; 
$title = F.mb_substr(F.trim(R.s((R.at($data, "title") ?? ""))), 0, WhatsAppCampaignTemplates.MAX_BUTTON);
if (($title === "")) {
return null;
}
$url = F.trim(R.s((R.at($data, "url") ?? "")));
if (F.in_array($url, R.at(ChannelAutomations.VARIABLES, "store_link"), true)) {
$url = R.s((await ChannelAutomations.storeLink($business)));
}
return ((R.t(F.preg_match("~^https://[^\\s]+$~i", $url)) && (F.strlen($url) <= 2000)) ? R.m(["title", $title], ["url", $url]) : false);
  }

  static compile($body: any): any {
let $order: any, $tokens: any, $key: any, $list: any, $t: any, $pattern: any, $out: any; $body = R.s($body); 
$order = R.l();
$tokens = R.l();
L1: for (const [k1, v1] of R.each(WhatsAppCampaignTemplates.VARIABLES)) {
$key = k1;
$list = v1;
L2: for (const [, v2] of R.each($list)) {
$t = v2;
$tokens = R.put($tokens, [$t], R.cp($key));
}
}
$pattern = (("/" + F.implode("|", F.array_map((($t: any): any => F.preg_quote($t, "/")), F.array_keys(R.cp($tokens))))) + "/u");
$out = F.preg_replace_callback($pattern, (($tokens: any): any => (($m: any): any => { $order = R.put($order, [R.NEXT], R.cp(R.at($tokens, R.at($m, 0))));
return (("{{" + R.s(F.count(R.cp($order)))) + "}}"); }))(R.cp($tokens)), F.trim($body));
return R.m(["body", R.s($out)], ["variables", R.cp($order)]);
  }

  static components($business: any, $language: any, $compiled: any, $button: any): any {
let $body: any, $buttons: any; $language = R.s($language); 
$body = R.m(["type", "BODY"], ["text", R.at($compiled, "body")]);
if (!R.same(R.at($compiled, "variables"), R.l())) {
$body = R.put($body, ["example"], R.m(["body_text", R.l(F.array_map((($v: any): any => (($v === "name") ? (($language === "en") ? "Sara" : "سارة") : WhatsAppCampaignTemplates.store($business, $language))), R.at($compiled, "variables")))]));
}
$buttons = R.l(R.m(["type", "QUICK_REPLY"], ["text", R.at(WhatsAppCampaignTemplates.OPT_OUT, $language)]));
if (($button != null)) {
$buttons = R.put($buttons, [R.NEXT], R.m(["type", "URL"], ["text", R.at($button, "title")], ["url", R.at($button, "url")]));
}
return R.l(R.cp($body), R.m(["type", "FOOTER"], ["text", R.at(WhatsAppCampaignTemplates.FOOTER, $language)]), R.m(["type", "BUTTONS"], ["buttons", R.cp($buttons)]));
  }

  static async connection($business: any): Promise<any> {
let $c: any; 
$c = ((await WhatsAppNumberChoice.connection(R.int(R.prop($business, "id")), WhatsAppNumberChoice.CAMPAIGNS)) ?? (await WhatsAppConnections.forBusiness(R.int(R.prop($business, "id")))));
return (((($c != null) && R.t((await R.call($c, "isUsable", [])))) && F.filled(R.prop($c, "waba_id"))) ? $c : null);
  }

  static async create($business: any, $data: any, $user: any): Promise<any> {
let $refused: any, $connection: any, $problem: any, $language: any, $body: any, $compiled: any, $button: any, $name: any, $r: any, _t1: any, _t2: any, _t3: any, $template: any; 
$refused = (($why: any): any => { $why = R.s($why); return R.m(["ok", false], ["template", null], ["message", $why]) });
$connection = (await WhatsAppCampaignTemplates.connection($business));
if (($connection == null)) {
return $refused(F.__("الحملات تخرج من رقم متجرك — اربطه أولًا."));
}
if ((($problem = WhatsAppCampaignTemplates.problem(R.s((R.at($data, "body") ?? "")))) != null)) {
return $refused($problem);
}
if ((R.cmp((await R.call(WhatsAppCampaignTemplate.query().where("business_id", R.prop($business, "id")), "count", [])), WhatsAppCampaignTemplates.MAX_TEMPLATES) >= 0)) {
return $refused(F.__("وصلت إلى :max قالبًا — احذف واحدًا قبل أن تضيف غيره.", R.m(["max", WhatsAppCampaignTemplates.MAX_TEMPLATES])));
}
$language = (F.in_array((R.at($data, "language") ?? null), WhatsAppCampaignTemplates.LANGUAGES, true) ? R.at($data, "language") : "ar");
$body = F.trim(R.s(R.at($data, "body")));
$compiled = WhatsAppCampaignTemplates.compile($body);
$button = (await WhatsAppCampaignTemplates.button($business, R.arr((R.at($data, "button") ?? R.l()))));
if (($button === false)) {
return $refused(F.__("رابط الزر يبدأ بـ https:// أو يكون رابط متجرك."));
}
$name = (((R.s(WhatsAppCampaignTemplates.PREFIX) + R.s(R.prop($business, "id"))) + "_") + R.s(Str.lower(Str.random(10))));
$r = (await MetaWhatsAppClient.createTemplate($connection, R.m(["name", $name], ["language", R.at(WhatsAppCampaignTemplates.META_LANGUAGE, $language)], ["category", "MARKETING"], ["parameter_format", "POSITIONAL"], ["components", WhatsAppCampaignTemplates.components($business, $language, $compiled, $button)])));
if (!R.t(R.at($r, "ok"))) {
return $refused(F.__("رفض واتساب القالب: :why", R.m(["why", R.at($r, "message")])));
}
$template = (await WhatsAppCampaignTemplate.query().create(R.m(["business_id", R.prop($business, "id")], ["waba_id", R.s(R.prop($connection, "waba_id"))], ["meta_name", $name], ["meta_id", R.at($r, "id")], ["title", F.mb_substr((R.t(_t1 = F.trim(R.s((R.at($data, "title") ?? "")))) ? _t1 : F.mb_substr($body, 0, 30)), 0, WhatsAppCampaignTemplates.MAX_TITLE)], ["language", $language], ["body", $body], ["variables", R.at($compiled, "variables")], ["footer", R.at(WhatsAppCampaignTemplates.FOOTER, $language)], ["button", $button], ["category", F.mb_substr(R.s((R.t(_t2 = R.at($r, "category")) ? _t2 : "MARKETING")), 0, 20)], ["status", F.mb_substr(R.s((R.t(_t3 = R.at($r, "status")) ? _t3 : WhatsAppCampaignTemplate.PENDING)), 0, 24)], ["created_by", R.prop($user, "id")], ["checked_at", F.now()])));
(await Activity.log("settings", (("حملات واتساب: أُرسل القالب «" + R.s(R.prop($template, "title"))) + "» للمراجعة"), R.m(["subject_type", "App\\Models\\WhatsAppCampaignTemplate"], ["subject_id", R.prop($template, "id")])));
return R.m(["ok", true], ["template", $template], ["message", null]);
  }

  static async delete($business: any, $t: any): Promise<any> {
let $connection: any, $r: any, $title: any; 
if (R.t((await R.call(R.call(WhatsAppCampaign.query().where("template_id", R.prop($t, "id")), "whereIn", ["status", WhatsAppCampaign.OPEN]), "exists", [])))) {
return R.m(["ok", false], ["message", F.__("حملة لم تنتهِ تستعمل هذا القالب — ألغها أولًا.")]);
}
$connection = (await WhatsAppCampaignTemplates.connection($business));
if (((($connection != null) && R.same(R.s(R.prop($connection, "waba_id")), R.prop($t, "waba_id"))) && (R.prop($t, "status") !== "DELETED"))) {
$r = (await MetaWhatsAppClient.removeTemplate($connection, R.prop($t, "meta_name")));
if (!R.t(R.at($r, "ok"))) {
return R.m(["ok", false], ["message", F.__("لم يُحذف من واتساب: :why", R.m(["why", R.at($r, "message")]))]);
}
}
$title = R.prop($t, "title");
(await R.call($t, "delete", []));
(await Activity.log("settings", (("حملات واتساب: حُذف القالب «" + R.s($title)) + "»"), R.m(["subject_type", "App\\Models\\WhatsAppCampaignTemplate"], ["subject_id", R.prop($t, "id")])));
return R.m(["ok", true], ["message", null]);
  }

  static label($status: any): any {
let _t1: any; $status = R.s($status); 
return (_t1 = $status, (_t1 === "APPROVED") ? "معتمد" : (_t1 === "PENDING" || _t1 === "IN_APPEAL") ? "قيد مراجعة واتساب" : (_t1 === "REJECTED") ? "مرفوض" : (_t1 === "PAUSED") ? "أوقفه واتساب مؤقتًا" : (_t1 === "DISABLED" || _t1 === "LOCKED") ? "عطّله واتساب" : (_t1 === "ARCHIVED") ? "مؤرشف في واتساب" : (_t1 === "DELETED" || _t1 === "PENDING_DELETION") ? "محذوف من واتساب" : "حال غير معروفة");
  }

  static preview($business: any, $body: any, $language: any, $name: any = null): any {
let $key: any, $tokens: any; $body = R.s($body); $language = R.s($language); if ($name != null) $name = R.s($name); 
L3: for (const [k3, v3] of R.each(WhatsAppCampaignTemplates.VARIABLES)) {
$key = k3;
$tokens = v3;
$body = F.str_replace($tokens, R.at(WhatsAppCampaignTemplates.values($business, R.l($key), $language, $name), 0), $body);
}
return F.trim($body);
  }

  static problem($body: any): any {
let $out: any; $body = R.s($body); 
$body = F.trim($body);
if (($body === "")) {
return F.__("اكتب نص الرسالة.");
}
if ((R.cmp(F.mb_strlen($body), WhatsAppCampaignTemplates.MAX_BODY) > 0)) {
return F.__("النص أطول من :max حرف — قصّره.", R.m(["max", WhatsAppCampaignTemplates.MAX_BODY]));
}
$out = R.at(WhatsAppCampaignTemplates.compile($body), "body");
if ((F.str_contains($body, "{{") || R.t(F.preg_match("/\\{[^{}]*\\}/u", R.s(F.preg_replace("/\\{\\{\\d+\\}\\}/", "", $out)))))) {
return F.__("في النص قوسان لا نعرفهما — استعمل أزرار «الاسم» و«المتجر» وحدها.");
}
if ((R.t(F.preg_match("/^\\{\\{\\d+\\}\\}/", $out)) || R.t(F.preg_match("/\\{\\{\\d+\\}\\}[\\s\\p{P}]*$/u", $out)))) {
return F.__("لا يبدأ النص بالاسم أو المتجر ولا ينتهي بهما — واتساب يرفضه. أضف كلمة قبلهما وبعدهما.");
}
if (R.t(F.preg_match("/\\}\\}\\s*\\{\\{/", $out))) {
return F.__("بين «الاسم» و«المتجر» كلمة على الأقل — واتساب يرفض تلاصقهما.");
}
return null;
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
L4: for (const [, v4] of R.each($ours)) {
$t = v4;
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

  static why($reason: any): any {
let _t1: any; if ($reason != null) $reason = R.s($reason); 
return (_t1 = $reason, (R.same(_t1, null) || _t1 === "" || _t1 === "NONE") ? null : (_t1 === "ABUSIVE_CONTENT") ? F.__("محتوى يخالف سياسة واتساب.") : (_t1 === "INVALID_FORMAT") ? F.__("صيغة النص لا تصلح — راجع المتغيّرات والأسطر.") : (_t1 === "TAG_CONTENT_MISMATCH" || _t1 === "INCORRECT_CATEGORY") ? F.__("النص لا يطابق نوع «عرض».") : (_t1 === "SCAM") ? F.__("رآه واتساب مضلّلًا.") : (_t1 === "PROMOTIONAL") ? F.__("نص ترويجي في قالب ليس للعروض.") : $reason);
  }
}
R.register(WhatsAppCampaignTemplates)

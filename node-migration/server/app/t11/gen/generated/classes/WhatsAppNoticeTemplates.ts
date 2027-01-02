// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (القوالبُ الناقصة لكلّ متجرٍ مربوط): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { WhatsAppEvent } from './WhatsAppEvent.js'
import { WhatsAppLinkCheck } from './WhatsAppLinkCheck.js'
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { MarketingSettings } from './MarketingSettings.js'
import { WhatsAppTemplateMapping } from './WhatsAppTemplateMapping.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppSenderReadiness } from './WhatsAppSenderReadiness.js'
import { R, F, Cache } from '../../runtime/index.js'

export class WhatsAppNoticeTemplates {
  static fqcn = "App\\Support\\WhatsAppNoticeTemplates"
  static get BODIES(): any { return R.once(this, 'BODIES', () => R.m([WhatsAppEvent.ORDER_CONFIRMED, R.m(["ar", "مرحبًا، تم تأكيد طلبك من {{1}}. رقم الطلب {{2}} ونخبرك عند جاهزيته."], ["en", "Hello, your order from {{1}} is confirmed. Order number {{2}}, and we will tell you when it is ready."])], [WhatsAppEvent.ORDER_READY, R.m(["ar", "مرحبًا، طلبك من {{1}} جاهز. رقم الطلب {{2}} وشكرًا لك."], ["en", "Hello, your order from {{1}} is ready. Order number {{2}}, thank you."])], [WhatsAppEvent.ORDER_OUT_FOR_DELIVERY, R.m(["ar", "مرحبًا، خرج طلبك من {{1}} للتوصيل. رقم الطلب {{2}} ويصلك قريبًا."], ["en", "Hello, your order from {{1}} is out for delivery. Order number {{2}}, arriving soon."])], [WhatsAppEvent.ORDER_DELIVERED, R.m(["ar", "مرحبًا، تم تسليم طلبك من {{1}}. رقم الطلب {{2}} وشكرًا لك."], ["en", "Hello, your order from {{1}} has been delivered. Order number {{2}}, thank you."])], [WhatsAppEvent.INVOICE_DUE_SOON, R.m(["ar", "مرحبًا، نذكّرك بفاتورة من {{1}} يقترب موعد سدادها. رقم الفاتورة {{2}} وشكرًا لك."], ["en", "Hello, a reminder that an invoice from {{1}} is due soon. Invoice number {{2}}, thank you."])], [WhatsAppEvent.INVOICE_OVERDUE, R.m(["ar", "مرحبًا، فاتورتك من {{1}} تجاوزت موعد سدادها. رقم الفاتورة {{2}} ونرجو سدادها في أقرب وقت."], ["en", "Hello, your invoice from {{1}} is overdue. Invoice number {{2}}, please settle it when you can."])], [WhatsAppEvent.INVOICE_PAID, R.m(["ar", "مرحبًا، وصلت دفعتك إلى {{1}} عن الفاتورة رقم {{2}} بمبلغ {{3}} وفاتورتك مرفقة. شكرًا لك."], ["en", "Hello, {{1}} received your payment for invoice {{2}} of {{3}}, and your invoice is attached. Thank you."])])) }
  static get REFUSED_HOURS(): any { return R.once(this, 'REFUSED_HOURS', () => 6) }
  static get WAITING(): any { return R.once(this, 'WAITING', () => R.l("PENDING", "IN_APPEAL", "PENDING_DELETION")) }
  static get WITH_DOCUMENT(): any { return R.once(this, 'WITH_DOCUMENT', () => R.l(WhatsAppEvent.INVOICE_PAID)) }
  static get EXAMPLES(): any { return R.once(this, 'EXAMPLES', () => R.m(["ar", R.l("متجر الورد", "1024", "12.500 ر.ع")], ["en", R.l("Rose Shop", "1024", "12.500 OMR")])) }
  static get CATEGORY(): any { return R.once(this, 'CATEGORY', () => "UTILITY") }

  static answer($state: any, $code: any = null, $params: any = R.l()): any {
$state = R.s($state); if ($code != null) $code = R.s($code); 
return R.m(["state", $state], ["code", $code], ["params", $params]);
  }

  static base($language: any): any {
$language = R.s($language); 
return F.strtolower(R.at(F.explode("_", F.str_replace("-", "_", $language)), 0));
  }

  static async create($business: any, $connection: any, $there: any): Promise<any> {
let $event: any, $bodies: any, $name: any, $language: any, $body: any, $key: any, $r: any; 
if (R.t(WhatsAppEvent.isRibbonBusiness(R.int(R.prop($business, "id"))))) {
return null;
}
const $kept = (await WhatsAppNoticeTemplates.chosen($business));
L1: for (const [k1, v1] of R.each(WhatsAppNoticeTemplates.BODIES)) {
$event = k1;
$bodies = v1;
if ($kept.has(R.s($event))) continue L1;
$name = WhatsAppEvent.templateNameForBusiness(R.int(R.prop($business, "id")), $event);
L2: for (const [k2, v2] of R.each($bodies)) {
$language = k2;
$body = v2;
$key = WhatsAppNoticeTemplates.refusedKey($connection, $name, $language);
if (((R.at($there, ((R.s($name) + "|") + R.s($language))) != null) || R.t((await Cache.has($key))))) {
continue L2;
}
$r = (await WhatsAppNoticeTemplates.submit($connection, $event, $name, $language, $body));
if (R.t(R.at($r, "ok"))) {
continue L2;
}
if (WhatsAppNoticeTemplates.unheard(R.at($r, "code"))) {
return null;
}
(await Cache.put($key, F.mb_substr(R.s(R.at($r, "message")), 0, 200), R.call(F.now(), "addHours", [WhatsAppNoticeTemplates.REFUSED_HOURS])));
WhatsAppLinkCheck.log("notice_template_refused", R.int(R.prop($business, "id")), R.m(["code", R.at($r, "code")], ["message", ((((R.s($name) + " ") + R.s($language)) + " ") + R.s(R.at($r, "message")))]));
}
}
  }

  /** لم تحكم Meta على القالب: عطلٌ عندها أو انقطاعٌ أو مفتاحٌ انتهى أو «أبطئ». يُعاد لاحقًا ولا يُكتب ردًّا */
  static unheard($code: any): boolean {
const $c = R.s($code ?? "");
return ["", "network_error", "no_session", "meta_error", "1", "2", "4", "10", "17", "190", "401", "403", "408", "429", "613", "80007", "80008"].includes($c) || /^(2\d\d|5\d\d)$/.test($c);
  }

  /**
   * أيُكتب في هذا الحساب؟ ما يسأله الفحصُ قبل القوالب، من Meta الآن لا من المحفوظ: الرقمُ ما زال في الحساب والمفتاحُ لتطبيقه،
   * والحسابُ ليس لأبعاد ولا لشريكٍ ولا لمتجرٍ آخر. قراءةٌ وحدها: لا تُمسّ حالُ الربط ولا الفوترة
   */
  static async writable($connection: any): Promise<boolean> {
if (F.in_array(R.s(R.prop((await WhatsAppBillingLock.row($connection)), "code")), WhatsAppBillingLock.FOREIGN, true)) return false;
if (R.at(WhatsAppSenderReadiness.link((await WhatsAppLinkCheck.inspect($connection))), "state") !== "ok") return false;
const $billing: any = (await WhatsAppOwnApp.billing(R.prop($connection, "waba_id"), R.prop($connection, "access_token"))), $code = R.at(R.at($billing, "meta"), "code");
// مفتاحٌ لا يُؤذن له بقراءة المالك ليس حسابًا غريبًا: الفحصُ لا يقف به. ويقف بعطلٍ عابر حتى يُعرف
if ($code != null && WhatsAppNoticeTemplates.unheard($code) && !/^(10|2\d\d|403)$/.test(R.s($code))) return false;
return !F.in_array((await WhatsAppBillingLock.refuted($connection, $billing, R.l())), WhatsAppBillingLock.FOREIGN, true);
  }

  /** أحداثٌ لا يُرسل لها قالبُنا: صفُّها مطفأ، أو يرسل بقالبٍ آخر اختير له */
  static async chosen($business: any): Promise<Set<string>> {
const $id = R.int(R.prop($business, "id")), $out = new Set<string>();
for (const [, $row] of R.each((await R.call(R.call(WhatsAppTemplateMapping.query().where("scope_type", WhatsAppMode.OWNER_BUSINESS), "where", ["business_id", $id]), "get", [])))) {
const $event = R.s(R.prop($row, "event_type"));
if (!R.t(R.prop($row, "enabled")) || R.s(R.prop($row, "template_name")) !== R.s(WhatsAppEvent.templateNameForBusiness($id, $event))) $out.add($event);
}
return $out;
  }

  /**
   * يكمل ما نقص لمتجرٍ مربوط بعد قراءةٍ ناجحة لحسابه، كلَّ ساعة: من رُبط قبل الفحص الآليّ، أو بتطبيقه هو، أو اعتُمد رقمُه وقد انقطع إرسالُ قوالبه، أو زاد النظامُ حدثًا بعده.
   * الإرسالُ نفسُه في ‎ensure‎. وما له وجودٌ عند Meta — معتمدًا أو مرفوضًا أو موقوفًا — لا يُرسل ثانية، وما ردّته يُترك مهلتَه.
   */
  static async complete($business: any, $connection: any, $rows: any): Promise<boolean> {
const $id = R.int(R.prop($business, "id")), $waba = R.s(R.prop($connection, "waba_id"));
if (R.t(WhatsAppEvent.isRibbonBusiness($id)) || $waba === "" || (await WhatsAppSenderReadiness.gate($business)) != null) return false;
const $there = new Set<string>(), $kept = (await WhatsAppNoticeTemplates.chosen($business)); let $missing = false;
for (const [, $row] of R.each($rows)) $there.add(R.s(R.at($row, "name") ?? "") + "|" + WhatsAppNoticeTemplates.base(R.s(R.at($row, "language") ?? "")));
L1: for (const [$event, $bodies] of R.each(WhatsAppNoticeTemplates.BODIES)) {
if ($kept.has(R.s($event)) || !R.t(WhatsAppEvent.allowedForBusiness($id, $event))) continue;
const $name = R.s(WhatsAppEvent.templateNameForBusiness($id, $event));
for (const [$language] of R.each($bodies)) if (!$there.has($name + "|" + R.s($language)) && !R.t((await Cache.has(WhatsAppNoticeTemplates.refusedKey($connection, $name, $language))))) { $missing = true; break L1; }
}
if (!$missing) return false;
if (!(await WhatsAppNoticeTemplates.writable($connection))) {
if (R.t((await Cache.add("whatsapp.notice_templates_held." + $waba, 1, R.call(F.now(), "addDay", []))))) WhatsAppLinkCheck.log("notice_templates_held", $id, R.m(["code", "account_not_confirmed"], ["message", "missing notice templates were not submitted: the link or the owner of the account was not confirmed by Meta"]));
return false;
}
// والفحصُ يرسلها أيضًا: واحدٌ منهما لا اثنان
const $lock: any = Cache.lock("whatsapp-sender:" + $id, 180);
if (!R.t((await R.call($lock, "get", [])))) return false;
try {
// صفٌّ جديدٌ لم تُقرأ حالُه يُحسب عند الإرسال صالحًا: يُكتب «غير موجود» حتى تقول القراءةُ غيرَه
(await WhatsAppTemplates.seedBusinessDefaults($id));
(await R.call(R.call(R.call(WhatsAppTemplateMapping.query().where("scope_type", WhatsAppMode.OWNER_BUSINESS), "where", ["business_id", $id]), "whereNull", ["meta_status"]), "update", [R.m(["meta_status", WhatsAppTemplates.MISSING])]));
(await WhatsAppNoticeTemplates.ensure($business, $connection));
return true;
} finally {
(await R.call($lock, "release", []));
}
  }

  static async ensure($business: any, $connection: any): Promise<any> {
let $read: any, $there: any, $row: any, $sync: any; 
(await WhatsAppTemplates.seedBusinessDefaults(R.int(R.prop($business, "id"))));
$read = (await MetaWhatsAppClient.templateRows($connection));
if (!R.t(R.at($read, "ok"))) {
return WhatsAppNoticeTemplates.answer("unknown", "unreachable");
}
$there = R.l();
L3: for (const [, v3] of R.each(R.at($read, "rows"))) {
$row = v3;
$there = R.put($there, [((R.s((R.at($row, "name") ?? "")) + "|") + R.s(WhatsAppNoticeTemplates.base(R.s((R.at($row, "language") ?? "")))))], R.s((R.at($row, "status") ?? "")));
}
(await WhatsAppNoticeTemplates.create($business, $connection, R.cp($there)));
$sync = (await WhatsAppTemplates.sync($connection, WhatsAppMode.OWNER_BUSINESS, R.int(R.prop($business, "id"))));
return (R.t(R.at($sync, "ok")) ? (await WhatsAppNoticeTemplates.verdict($business, $connection)) : WhatsAppNoticeTemplates.answer("unknown", "unreachable"));
  }

  static expected($event: any): any {
$event = R.s($event); 
return ((R.at(WhatsAppNoticeTemplates.BODIES, $event) != null) ? WhatsAppNoticeTemplates.variables(R.at(R.at(WhatsAppNoticeTemplates.BODIES, $event), "ar")) : 2);
  }

  static refusedKey($connection: any, $name: any, $language: any): any {
$name = R.s($name); $language = R.s($language); 
return ((((("whatsapp.notice_template_refused." + R.s(R.prop($connection, "waba_id"))) + ".") + R.s($name)) + ".") + R.s($language));
  }

  static async required($business: any): Promise<any> {
let $on: any; 
$on = (await MarketingSettings.group(R.int(R.prop($business, "id")), "whatsapp"));
return F.array_values((await F.array_filter(F.array_diff(WhatsAppEvent.eventsForBusiness(R.int(R.prop($business, "id"))), WhatsAppEvent.GUIDED_ORDER), (async ($event: any) => { $event = R.s($event); return (((R.at($on, (R.at(WhatsAppEvent.SETTING_KEYS, $event) ?? "")) ?? "0") !== "0") && (!F.in_array($event, WhatsAppEvent.ON_APPROVAL, true) || R.t((await R.call(R.call(R.call(R.call((await R.call(WhatsAppTemplateMapping.query(), "platform", [])), "where", ["event_type", $event]), "where", ["enabled", true]), "where", ["meta_status", WhatsAppTemplates.APPROVED]), "exists", []))))) }))));
  }

  static samplePdf(): any {
let $text: any, $objects: any, $pdf: any, $at: any, $i: any, $body: any, $xref: any, $offset: any; 
$text = "BT /F1 24 Tf 190 700 Td (Invoice No. 1024) Tj 0 -40 Td (Total: 12.500 OMR) Tj ET";
$objects = R.l("<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>", (((("<< /Length " + R.s(F.strlen($text))) + " >>\nstream\n") + R.s($text)) + "\nendstream"), "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
$pdf = "%PDF-1.4\n";
$at = R.l();
L4: for (const [k4, v4] of R.each($objects)) {
$i = k4;
$body = v4;
$at = R.put($at, [R.NEXT], R.cp(F.strlen($pdf)));
$pdf = R.s($pdf) + (((R.s(R.add($i, 1)) + " 0 obj\n") + R.s($body)) + "\nendobj\n");
}
$xref = F.strlen($pdf);
$pdf = R.s($pdf) + (("xref\n0 " + R.s((F.count($objects) + 1))) + "\n0000000000 65535 f \n");
L5: for (const [, v5] of R.each($at)) {
$offset = v5;
$pdf = R.s($pdf) + R.s(F.sprintf("%010d 00000 n \n", $offset));
}
return (((((R.s($pdf) + "trailer\n<< /Size ") + R.s((F.count($objects) + 1))) + " /Root 1 0 R >>\nstartxref\n") + R.s($xref)) + "\n%%EOF\n");
  }

  static async submit($connection: any, $event: any, $name: any, $language: any, $body: any): Promise<any> {
let $components: any, $sample: any; $event = R.s($event); $name = R.s($name); $language = R.s($language); $body = R.s($body); 
$components = R.l();
if (F.in_array($event, WhatsAppNoticeTemplates.WITH_DOCUMENT, true)) {
$sample = (await MetaWhatsAppClient.uploadSample($connection, "sample-invoice.pdf", WhatsAppNoticeTemplates.samplePdf(), "application/pdf"));
if (!R.t(R.at($sample, "ok"))) {
return $sample;
}
$components = R.put($components, [R.NEXT], R.m(["type", "HEADER"], ["format", "DOCUMENT"], ["example", R.m(["header_handle", R.l(R.at($sample, "handle"))])]));
}
$components = R.put($components, [R.NEXT], R.m(["type", "BODY"], ["text", $body], ["example", R.m(["body_text", R.l(F.array_slice(R.at(WhatsAppNoticeTemplates.EXAMPLES, $language), 0, WhatsAppNoticeTemplates.variables($body)))])]));
return (await MetaWhatsAppClient.createTemplate($connection, R.m(["name", $name], ["language", $language], ["category", WhatsAppNoticeTemplates.CATEGORY], ["parameter_format", "POSITIONAL"], ["components", R.cp($components)])));
  }

  static variables($body: any): any {
let $m: any; $body = R.s($body); 
F.preg_match_all("/\\{\\{\\s*(\\d+)\\s*\\}\\}/", $body, (m: any) => ($m = m));
return F.count(F.array_unique(R.at($m, 1)));
  }

  static async verdict($business: any, $connection: any): Promise<any> {
let $required: any, $rows: any, $waiting: any, $event: any, $row: any, $status: any, $label: any, $body: any, $refused: any; 
$required = (await WhatsAppNoticeTemplates.required($business));
$rows = R.call((await R.call(R.call(R.call(R.call(WhatsAppTemplateMapping.query().where("scope_type", WhatsAppMode.OWNER_BUSINESS), "where", ["business_id", R.prop($business, "id")]), "where", ["enabled", true]), "whereIn", ["event_type", $required]), "get", [])), "keyBy", ["event_type"]);
$waiting = R.l();
L6: for (const [, v6] of R.each($required)) {
$event = v6;
$row = (await R.call($rows, "get", [$event]));
$status = R.s(R.prop($row, "meta_status"));
$label = WhatsAppEvent.label($event);
if (R.same($status, WhatsAppTemplates.APPROVED)) {
$body = (R.at(R.arr(R.prop($row, "body_by_language")), R.s(R.prop($row, "language_code"))) ?? null);
if (((F.is_string($body) && !R.t(WhatsAppEvent.isRibbonBusiness(R.int(R.prop($business, "id"))))) && !R.same(WhatsAppNoticeTemplates.variables($body), WhatsAppNoticeTemplates.expected($event)))) {
return WhatsAppNoticeTemplates.answer("fail", "template_mismatch", R.m(["template", $label]));
}
continue L6;
}
if ((($status === "") || R.same($status, WhatsAppTemplates.MISSING))) {
$refused = (await Cache.get(WhatsAppNoticeTemplates.refusedKey($connection, R.s((R.prop($row, "template_name") ?? WhatsAppEvent.templateNameForBusiness(R.int(R.prop($business, "id")), $event))), R.s((R.prop($row, "language_code") ?? "ar")))));
if (($refused != null)) {
return WhatsAppNoticeTemplates.answer("fail", "template_refused", R.m(["template", $label], ["why", R.s($refused)]));
}
} else if (!F.in_array($status, WhatsAppNoticeTemplates.WAITING, true)) {
return WhatsAppNoticeTemplates.answer("fail", "template_rejected", R.m(["template", $label]));
}
$waiting = R.put($waiting, [R.NEXT], R.cp($label));
}
return (R.same($waiting, R.l()) ? WhatsAppNoticeTemplates.answer("ok") : WhatsAppNoticeTemplates.answer("wait", "templates_pending", R.m(["n", R.s(F.count(R.cp($waiting)))], ["total", R.s(F.count($required))])));
  }
}
R.register(WhatsAppNoticeTemplates)

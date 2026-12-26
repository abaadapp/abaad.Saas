// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SubscriptionFile } from './SubscriptionFile.js'
import { Billing } from './Billing.js'
import { SignupRequestSend } from './SignupRequestSend.js'
import { SignupRequest } from './SignupRequest.js'
import { Business } from './Business.js'
import { SignupRequestDocument } from './SignupRequestDocument.js'
import { CrmWhatsApp } from './CrmWhatsApp.js'
import { WhatsAppMedia } from './WhatsAppMedia.js'
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { Refusal } from './Refusal.js'
import { Invoice } from './Invoice.js'
import { PlatformPaper } from './PlatformPaper.js'
import { SignupDocuments } from './SignupDocuments.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { Activity } from './Activity.js'
import { SendSignupQuoteWhatsApp } from './SendSignupQuoteWhatsApp.js'
import { CrmLead } from './CrmLead.js'
import { R, F, DomainException, Cache, Storage, DB } from '../../runtime/index.js'

export class SignupQuoteWhatsApp {
  static fqcn = "App\\Support\\Signup\\SignupQuoteWhatsApp"
  static get AFTER_PAYMENT(): any { return R.once(this, 'AFTER_PAYMENT', () => R.l(SignupQuoteWhatsApp.INVOICE, SignupQuoteWhatsApp.CONTRACT, SignupQuoteWhatsApp.FILE)) }
  static get PDF(): any { return R.once(this, 'PDF', () => "pdf") }
  static get PDF_BODIES(): any { return R.once(this, 'PDF_BODIES', () => R.m(["ar", "مرحبًا بك في منصة أبعاد.\n\nبناءً على طلبك، نرفق لك فاتورة الاشتراك رقم {{1}} التي تتضمن الباقة والمزايا والخدمات المتفق عليها.\n\nيرجى مراجعة تفاصيل الفاتورة، ولأي استفسار يمكنك التواصل معنا.\n\nشكرًا لاختيارك أبعاد."], ["en", "Welcome to Abaad.\n\nAs requested, attached is your subscription invoice {{1}} with the agreed plan, features and services.\n\nPlease review the details, and contact us for any question.\n\nThank you for choosing Abaad."])) }
  static get BODIES(): any { return R.once(this, 'BODIES', () => R.m(["ar", "مرحبًا بك في منصة أبعاد.\n\nبناءً على طلبك، نرفق لك فاتورة الاشتراك التي تتضمن الباقة والمزايا والخدمات المتفق عليها: {{1}}\n\nيرجى مراجعة تفاصيل الفاتورة، ولأي استفسار يمكنك التواصل معنا.\n\nشكرًا لاختيارك أبعاد."], ["en", "Welcome to Abaad.\n\nAs requested, here is your subscription invoice with the agreed plan, features and services: {{1}}\n\nPlease review the details, and contact us for any question.\n\nThank you for choosing Abaad."])) }
  static get LINK(): any { return R.once(this, 'LINK', () => "link") }
  static get KINDS(): any { return R.once(this, 'KINDS', () => R.l(SignupQuoteWhatsApp.LINK, SignupQuoteWhatsApp.PDF, SignupQuoteWhatsApp.INVOICE, SignupQuoteWhatsApp.CONTRACT, SignupQuoteWhatsApp.FILE)) }
  static get INVOICE(): any { return R.once(this, 'INVOICE', () => "invoice") }
  static get CONTRACT(): any { return R.once(this, 'CONTRACT', () => "contract") }
  static get FILE(): any { return R.once(this, 'FILE', () => "file") }
  static get AFTER_BODIES(): any { return R.once(this, 'AFTER_BODIES', () => R.m([SignupQuoteWhatsApp.INVOICE, R.m(["ar", "فاتورتكم النهائيّة من أبعاد رقم {{1}}."], ["en", "Your final invoice from Abaad, no. {{1}}."])], [SignupQuoteWhatsApp.CONTRACT, R.m(["ar", "نسختكم من اتفاقية الاشتراك الموقّعة رقم {{1}}."], ["en", "Your copy of the signed subscription agreement, no. {{1}}."])], [SignupQuoteWhatsApp.FILE, R.m(["ar", "ملفّ اشتراككم الكامل في أبعاد: الفاتورة النهائيّة {{1}} والاتفاقية الموقّعة."], ["en", "Your full Abaad subscription file: final invoice {{1}} and the signed agreement."])])) }
  static get DEDUPE_SECONDS(): any { return R.once(this, 'DEDUPE_SECONDS', () => 120) }
  static get IN_FLIGHT(): any { return R.once(this, 'IN_FLIGHT', () => R.l("queued", "sent", "delivered", "read")) }

  static async afterPaymentBlocker($doc: any, $kind: any): Promise<any> {
let $business: any, $parts: any; $kind = R.s($kind); 
$business = (await SignupQuoteWhatsApp.company($doc));
if (($business == null)) {
return F.__("لم يُنشأ حسابُ الشركة بعد — الفاتورةُ النهائيّة تصدر بعد السداد وإنشاء الحساب.");
}
$parts = (await SubscriptionFile.parts($business));
if ((!R.same($kind, SignupQuoteWhatsApp.INVOICE) && (R.at($parts, "agreement") == null))) {
return F.__("لا اتفاقيةَ موقّعةً لهذه الشركة.");
}
if ((!R.same($kind, SignupQuoteWhatsApp.CONTRACT) && ((R.at($parts, "invoice") == null) || !R.same(R.prop(R.at($parts, "invoice"), "status"), Billing.PAID)))) {
return F.__("فاتورةُ الاشتراك لم تُسدَّد بعد — الملفُّ الكامل للفاتورة النهائيّة المدفوعة.");
}
return null;
  }

  static async afterPaymentFile($doc: any, $kind: any): Promise<any> {
let $business: any, $parts: any, $agreement: any, $invoice: any, $full: any; $kind = R.s($kind); 
$business = ((await SignupQuoteWhatsApp.company($doc)) ?? R.raise(new DomainException(F.__("لم يُنشأ حسابُ الشركة بعد — الفاتورةُ النهائيّة تصدر بعد السداد وإنشاء الحساب."))));
$parts = (await SubscriptionFile.parts($business));
if (R.same($kind, SignupQuoteWhatsApp.CONTRACT)) {
$agreement = (R.at($parts, "agreement") ?? R.raise(new DomainException(F.__("لا اتفاقيةَ موقّعةً لهذه الشركة."))));
return R.m(["bytes", (await SubscriptionFile.agreementPdf($agreement))], ["name", (("agreement-" + R.s(R.prop($agreement, "number"))) + ".pdf")], ["number", R.s(R.prop($agreement, "number"))]);
}
$invoice = R.at($parts, "invoice");
if ((($invoice == null) || !R.same(R.prop($invoice, "status"), Billing.PAID))) {
R.raise(new DomainException(F.__("فاتورةُ الاشتراك لم تُسدَّد بعد — الملفُّ الكامل للفاتورة النهائيّة المدفوعة.")));
}
if (R.same($kind, SignupQuoteWhatsApp.FILE)) {
$full = (await SubscriptionFile.full($business, true));
return R.m(["bytes", R.at($full, "bytes")], ["name", R.at($full, "name")], ["number", R.s(R.prop($invoice, "number"))]);
}
return R.m(["bytes", (await SubscriptionFile.invoicePdf($invoice))], ["name", (("invoice-" + R.s(R.prop($invoice, "number"))) + ".pdf")], ["number", R.s(R.prop($invoice, "number"))]);
  }

  static async applyStatus($status: any): Promise<any> {
let $id: any, $state: any, $rank: any, $row: any, $waiting: any, $held: any, $stamp: any; 
$id = R.s((R.at($status, "id") ?? ""));
$state = R.s((R.at($status, "status") ?? ""));
$rank = R.m(["queued", 0], ["sent", 1], ["delivered", 2], ["read", 3]);
if ((($id === "") || !F.in_array($state, R.l("sent", "delivered", "read", "failed"), true))) {
return null;
}
$row = (await R.call(SignupRequestSend.query().where("provider_message_id", $id), "first", []));
if (!R.t($row)) {
$waiting = (await R.call(R.call(R.call(SignupRequestSend.query().where("status", "queued"), "whereNull", ["provider_message_id"]), "where", ["created_at", ">=", R.call(F.now(), "subMinutes", [10])]), "exists", []));
if (R.t($waiting)) {
$held = R.cp(R.arr((await Cache.get(SignupQuoteWhatsApp.statusKey($id), R.l()))));
$held = R.put($held, [R.NEXT], R.m(["id", $id], ["status", $state], ["errors", (R.at($status, "errors") ?? null)]));
(await Cache.put(SignupQuoteWhatsApp.statusKey($id), R.cp($held), R.call(F.now(), "addMinutes", [10])));
}
return null;
}
$stamp = R.at(R.m(["sent", "sent_at"], ["delivered", "delivered_at"], ["read", "read_at"], ["failed", "failed_at"]), $state);
if (($state === "failed")) {
(await R.call($row, "update", [R.m(["status", "failed"], ["failed_at", F.now()], ["error", F.mb_substr(R.s((R.at(R.arr((R.at(R.at($status, "errors"), 0) ?? R.l())), "title") ?? "failed")), 0, 255)])]));
} else if ((R.cmp((R.at($rank, $state) ?? (-1)), (R.at($rank, R.prop($row, "status")) ?? (-1))) > 0)) {
(await R.call($row, "update", [R.m(["status", $state], [$stamp, F.now()])]));
} else {
return null;
}
(await SignupQuoteWhatsApp.lift($row));
  }

  static async company($doc: any): Promise<any> {
let $id: any; 
$id = (await R.call(SignupRequest.query().whereKey(R.prop($doc, "signup_request_id")), "value", ["business_id"]));
return (R.t($id) ? (await Business.query().find($id)) : null);
  }

  static async deliver($row: any, $language: any): Promise<any> {
let $doc: any, $url: any, _t1: any, $why: any, $line: any, $up: any, $r: any; $language = R.s($language); 
$doc = (await SignupRequestDocument.query().find(R.prop($row, "document_id")));
$language = (($language === "en") ? "en" : "ar");
$url = (R.t($doc) ? (await SignupQuoteWhatsApp.linkFor($doc)) : null);
$why = (R.t($doc) ? (await SignupQuoteWhatsApp.unavailable($doc, (R.t(_t1 = R.prop($row, "phone")) ? _t1 : null), $url, $language, R.prop($row, "kind"))) : F.__("الوثيقةُ لم تعد موجودة."));
if (($why != null)) {
(await SignupQuoteWhatsApp.mark($row, "unavailable", $why));
return R.m(["ok", false], ["retryable", false]);
}
$line = (await CrmWhatsApp.line());
(await R.call($row, "increment", ["attempts"]));
if (F.in_array(R.prop($row, "kind"), SignupQuoteWhatsApp.AFTER_PAYMENT, true)) {
return (await SignupQuoteWhatsApp.deliverAfterPayment($row, $doc, $line, $language));
}
if (R.same(R.prop($row, "kind"), SignupQuoteWhatsApp.PDF)) {
$up = (await WhatsAppMedia.upload($line, "local", R.s(R.prop($doc, "pdf_path")), "application/pdf", (R.s(R.prop($doc, "number")) + ".pdf")));
if (!R.t((R.at($up, "ok") ?? false))) {
(await SignupQuoteWhatsApp.mark($row, "failed", R.s((R.at($up, "message") ?? (R.at($up, "code") ?? "upload failed")))));
return R.m(["ok", false], ["retryable", ((R.at($up, "code") ?? null) === "network_error")]);
}
$r = (await MetaWhatsAppClient.sendMedia($line, R.prop($row, "phone"), "document", R.at($up, "id"), F.str_replace("{{1}}", R.prop($doc, "number"), R.at(SignupQuoteWhatsApp.PDF_BODIES, $language)), (R.s(R.prop($doc, "number")) + ".pdf")));
} else {
$r = (await MetaWhatsAppClient.sendText($line, R.prop($row, "phone"), F.str_replace("{{1}}", $url, R.at(SignupQuoteWhatsApp.BODIES, $language))));
}
return (await SignupQuoteWhatsApp.settle($row, $r));
  }

  static async deliverAfterPayment($row: any, $doc: any, $line: any, $language: any): Promise<any> {
let $file: any, $e: any, $tmp: any, $up: any, $caption: any; $language = R.s($language); 
try {
$file = (await SignupQuoteWhatsApp.afterPaymentFile($doc, R.prop($row, "kind")));
} catch (err: any) {
R.fatal(err);
{
$e = err;
(await SignupQuoteWhatsApp.mark($row, "failed", Refusal.message($e)));
return R.m(["ok", false], ["retryable", false]);
}
}
$tmp = (((("tmp/wa-send-" + R.s(R.prop($row, "id"))) + "-") + R.s(F.bin2hex(F.random_bytes(4)))) + ".pdf");
R.call(Storage.disk("local"), "put", [$tmp, R.at($file, "bytes")]);
try {
$up = (await WhatsAppMedia.upload($line, "local", $tmp, "application/pdf", R.at($file, "name")));
} finally {
(await R.call(Storage.disk("local"), "delete", [$tmp]));
}
if (!R.t((R.at($up, "ok") ?? false))) {
(await SignupQuoteWhatsApp.mark($row, "failed", R.s((R.at($up, "message") ?? (R.at($up, "code") ?? "upload failed")))));
return R.m(["ok", false], ["retryable", ((R.at($up, "code") ?? null) === "network_error")]);
}
$caption = F.str_replace("{{1}}", R.at($file, "number"), R.at(R.at(SignupQuoteWhatsApp.AFTER_BODIES, R.prop($row, "kind")), $language));
return (await SignupQuoteWhatsApp.settle($row, (await MetaWhatsAppClient.sendMedia($line, R.prop($row, "phone"), "document", R.at($up, "id"), $caption, R.at($file, "name")))));
  }

  static kindLabel($kind: any): any {
$kind = R.s($kind); 
return (R.at(R.m([SignupQuoteWhatsApp.LINK, "رابط"], [SignupQuoteWhatsApp.PDF, "ملفّ"], [SignupQuoteWhatsApp.INVOICE, "الفاتورة النهائيّة"], [SignupQuoteWhatsApp.CONTRACT, "الاتفاقية الموقّعة"], [SignupQuoteWhatsApp.FILE, "ملفّ الاشتراك الكامل"]), $kind) ?? $kind);
  }

  static async lift($row: any): Promise<any> {
let $latest: any; 
$latest = (await R.call(R.call(SignupRequestSend.query().where("signup_request_id", R.prop($row, "signup_request_id")), "latest", ["id"]), "first", []));
if ((R.t($latest) && R.same(R.prop($latest, "id"), R.prop($row, "id")))) {
(await R.call(SignupRequest.query().whereKey(R.prop($row, "signup_request_id")), "update", [R.m(["send_status", R.prop((await R.call($row, "fresh", [])), "status")])]));
}
  }

  static async linkFor($doc: any): Promise<any> {
let $invoice: any; 
$invoice = (R.t(R.prop($doc, "invoice_id")) ? (await Invoice.query().find(R.prop($doc, "invoice_id"))) : null);
return ((R.t($invoice) ? (await PlatformPaper.shareUrl($invoice)) : null) ?? SignupDocuments.url($doc));
  }

  static async mark($row: any, $status: any, $error: any = null): Promise<any> {
$status = R.s($status); if ($error != null) $error = R.s($error); 
(await R.call($row, "update", [R.add(R.m(["status", $status], ["error", (($error != null) ? F.mb_substr($error, 0, 255) : null)]), (($status === "failed") ? R.m(["failed_at", F.now()]) : R.l()))]));
(await SignupQuoteWhatsApp.lift($row));
  }

  static async recent($doc: any, $kind: any): Promise<any> {
$kind = R.s($kind); 
return (await R.call(R.call(R.call(R.call(R.call(SignupRequestSend.query().where("document_id", R.prop($doc, "id")), "where", ["kind", $kind]), "whereIn", ["status", SignupQuoteWhatsApp.IN_FLIGHT]), "where", ["created_at", ">=", R.call(F.now(), "subSeconds", [SignupQuoteWhatsApp.DEDUPE_SECONDS])]), "latest", ["id"]), "first", []));
  }

  static async replay($id: any): Promise<any> {
let $status: any; $id = R.s($id); 
L1: for (const [, v1] of R.each(R.arr((await Cache.pull(SignupQuoteWhatsApp.statusKey($id), R.l()))))) {
$status = v1;
(await SignupQuoteWhatsApp.applyStatus(R.arr($status)));
}
  }

  static async send($doc: any, $by: any, $language: any = "ar", $kind: any = SignupQuoteWhatsApp.LINK): Promise<any> {
let $request: any, $after: any, $phone: any, $url: any, $manual: any, $recent: any, $why: any, $row: any; $language = R.s($language); $kind = R.s($kind); 
$request = (await R.prop($doc, "request"));
$kind = (F.in_array($kind, SignupQuoteWhatsApp.KINDS, true) ? $kind : SignupQuoteWhatsApp.LINK);
$after = F.in_array($kind, SignupQuoteWhatsApp.AFTER_PAYMENT, true);
$phone = WhatsAppPhone.normalize(R.s((R.at(R.at(R.prop($doc, "snapshot"), "customer"), "phone") ?? R.prop($request, "phone"))));
$url = (await SignupQuoteWhatsApp.linkFor($doc));
$language = (($language === "en") ? "en" : "ar");
$manual = ((($phone == null)) ? null : (R.t($after)) ? ("https://wa.me/" + R.s($phone)) : (($url != null)) ? ((("https://wa.me/" + R.s($phone)) + "?text=") + R.s(F.rawurlencode(F.str_replace("{{1}}", $url, R.at(SignupQuoteWhatsApp.BODIES, $language))))) : null);
if (R.t(($recent = (await SignupQuoteWhatsApp.recent($doc, $kind))))) {
return R.m(["send", $recent], ["state", R.prop($recent, "status")], ["manual_url", $manual], ["message", F.__("أُرسلت قبل لحظات — لم تُكرَّر.")]);
}
$why = (await SignupQuoteWhatsApp.unavailable($doc, $phone, $url, $language, $kind));
$row = (await DB.transaction((async () => { let $row: any; (await R.call(R.call(SignupRequest.query().whereKey(R.prop($request, "id")), "lockForUpdate", []), "first", []));
if (R.t(($recent = (await SignupQuoteWhatsApp.recent($doc, $kind))))) {
return $recent;
}
$row = (await SignupRequestSend.query().create(R.m(["signup_request_id", R.prop($request, "id")], ["document_id", R.prop($doc, "id")], ["kind", $kind], ["phone", ($phone ?? "")], ["status", (($why == null) ? "queued" : "unavailable")], ["error", $why], ["requested_by", R.prop($by, "id")], ["idempotency_key", F.hash("sha256", ((((((((R.s(R.prop($doc, "id")) + "|") + R.s($kind)) + "|") + R.s(($phone ?? ""))) + "|") + R.s(F.microtime(true))) + "|") + R.s(F.random_int(1, Number.MAX_SAFE_INTEGER))))])));
(await R.call(SignupRequest.query().whereKey(R.prop($request, "id")), "update", [R.m(["send_status", R.prop($row, "status")])]));
(await Activity.log("created", ((((("طلب إرسال وثيقة " + R.s(R.prop($doc, "number"))) + " عبر واتساب (") + R.s(SignupQuoteWhatsApp.kindLabel($kind))) + "): ") + R.s(R.prop($row, "status"))), R.m(["business_id", null], ["subject_id", R.prop($request, "id")], ["subject_type", "signup_request"])));
if (($why == null)) {
(await R.dispatch(new SendSignupQuoteWhatsApp(R.prop($row, "id"), $language), []));
}
return $row; })));
if ((R.prop($row, "wasRecentlyCreated") === false)) {
return R.m(["send", $row], ["state", R.prop($row, "status")], ["manual_url", $manual], ["message", F.__("أُرسلت قبل لحظات — لم تُكرَّر.")]);
}
$row = (await R.call($row, "fresh", []));
return R.m(["send", $row], ["state", R.prop($row, "status")], ["manual_url", $manual], ["message", R.prop($row, "error")]);
  }

  static async settle($row: any, $r: any): Promise<any> {
let $retryable: any; 
if (R.t((R.at($r, "ok") ?? false))) {
(await R.call($row, "update", [R.m(["provider_message_id", R.at($r, "id")], ["error", null])]));
(await SignupQuoteWhatsApp.replay(R.s(R.at($r, "id"))));
return R.m(["ok", true], ["retryable", false]);
}
$retryable = R.t((R.at($r, "retryable") ?? false));
if (!R.t($retryable)) {
(await SignupQuoteWhatsApp.mark($row, "failed", R.s((R.at($r, "message") ?? (R.at($r, "code") ?? "failed")))));
} else {
(await R.call($row, "update", [R.m(["error", F.mb_substr(R.s((R.at($r, "message") ?? (R.at($r, "code") ?? "failed"))), 0, 255)])]));
}
return R.m(["ok", false], ["retryable", $retryable]);
  }

  static statusKey($id: any): any {
$id = R.s($id); 
return ("signup-quote-status:" + R.s(F.hash("sha256", $id)));
  }

  static async unavailable($doc: any, $phone: any, $url: any, $language: any, $kind: any = SignupQuoteWhatsApp.LINK): Promise<any> {
let $after: any, $why: any, $line: any; void $language; if ($phone != null) $phone = R.s($phone); if ($url != null) $url = R.s($url); $language = R.s($language); $kind = R.s($kind); 
$after = F.in_array($kind, SignupQuoteWhatsApp.AFTER_PAYMENT, true);
if ((!R.t($after) && (!R.t(R.prop($doc, "is_current")) || ($url == null)))) {
return F.__("هذه الوثيقةُ لم تعد المعتمدة أو رابطُها مُلغى — أصدر رابطًا جديدًا.");
}
if (($phone == null)) {
return F.__("رقمُ العميل غيرُ صالح.");
}
if (R.t($after)) {
if ((($why = (await SignupQuoteWhatsApp.afterPaymentBlocker($doc, $kind))) != null)) {
return $why;
}
}
if ((R.same($kind, SignupQuoteWhatsApp.PDF) && ((await SignupDocuments.archived($doc)) == null))) {
return F.__("ملفُّ الوثيقة لم يُؤرشف — أعد أرشفته من ملفّ الطلب ثمّ أرسله، أو أرسل الرابط.");
}
$line = (await CrmWhatsApp.line());
if (($line == null)) {
return F.__("رقم مبيعات أبعاد غير موصول — شارك الرابط يدويًّا.");
}
if (R.t((await SignupQuoteWhatsApp.windowOpen($doc)))) {
return null;
}
return F.__("نافذة محادثة واتساب مع العميل مغلقة (لم يكتب لرقم أبعاد خلال 24 ساعة) — شارك الملفّ أو الرابط يدويًّا.");
  }

  static async windowOpen($doc: any): Promise<any> {
let $leadId: any, $lead: any; 
$leadId = (await R.call(SignupRequest.query().whereKey(R.prop($doc, "signup_request_id")), "value", ["crm_lead_id"]));
$lead = (R.t($leadId) ? (await CrmLead.query().find($leadId)) : null);
return (($lead != null) && R.t(CrmWhatsApp.windowOpen($lead)));
  }
}
R.register(SignupQuoteWhatsApp)

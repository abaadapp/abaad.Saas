// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { PlatformInvoiceSend } from './PlatformInvoiceSend.js'
import { Billing } from './Billing.js'
import { PlatformPaper } from './PlatformPaper.js'
import { SubscriptionFile } from './SubscriptionFile.js'
import { Invoice } from './Invoice.js'
import { Business } from './Business.js'
import { CrmWhatsApp } from './CrmWhatsApp.js'
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { Refusal } from './Refusal.js'
import { WhatsAppMedia } from './WhatsAppMedia.js'
import { SignupRequest } from './SignupRequest.js'
import { CrmLead } from './CrmLead.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { Activity } from './Activity.js'
import { SendPlatformInvoiceWhatsApp } from './SendPlatformInvoiceWhatsApp.js'
import { R, F, Storage, DomainException, DB } from '../../runtime/index.js'

export class InvoiceSends {
  static fqcn = "App\\Support\\Platform\\InvoiceSends"
  static get LINK(): any { return R.once(this, 'LINK', () => "link") }
  static get CAPTIONS(): any { return R.once(this, 'CAPTIONS', () => R.m([InvoiceSends.INVOICE, R.m(["ar", "فاتورتكم رقم {{1}} من أبعاد."], ["en", "Your Abaad invoice {{1}}."])], [InvoiceSends.CONTRACT, R.m(["ar", "نسخة اتفاقيتكم الموقّعة مع أبعاد ({{1}})."], ["en", "Your signed agreement with Abaad ({{1}})."])], [InvoiceSends.FILE, R.m(["ar", "ملفّ اشتراككم الكامل مع أبعاد — الفاتورة {{1}} والاتفاقية."], ["en", "Your full Abaad subscription file — invoice {{1}} and the agreement."])], [InvoiceSends.LINK, R.m(["ar", "فاتورتكم رقم {{1}} من أبعاد: {{2}}"], ["en", "Your Abaad invoice {{1}}: {{2}}"])])) }
  static get KINDS(): any { return R.once(this, 'KINDS', () => R.l(InvoiceSends.INVOICE, InvoiceSends.CONTRACT, InvoiceSends.FILE, InvoiceSends.LINK)) }
  static get INVOICE(): any { return R.once(this, 'INVOICE', () => "invoice") }
  static get CONTRACT(): any { return R.once(this, 'CONTRACT', () => "contract") }
  static get FILE(): any { return R.once(this, 'FILE', () => "file") }
  static get DEDUPE_SECONDS(): any { return R.once(this, 'DEDUPE_SECONDS', () => 120) }
  static get IN_FLIGHT(): any { return R.once(this, 'IN_FLIGHT', () => R.l("queued", "sent", "delivered", "read")) }

  static async applyStatus($status: any): Promise<any> {
let $id: any, $state: any, $rank: any, $row: any; 
$id = R.s((R.at($status, "id") ?? ""));
$state = R.s((R.at($status, "status") ?? ""));
$rank = R.m(["queued", 0], ["sent", 1], ["delivered", 2], ["read", 3]);
if ((($id === "") || !F.in_array($state, R.l("sent", "delivered", "read", "failed"), true))) {
return null;
}
$row = (await R.call(PlatformInvoiceSend.query().where("provider_message_id", $id), "first", []));
if (!R.t($row)) {
return null;
}
if (($state === "failed")) {
(await R.call($row, "update", [R.m(["status", "failed"], ["failed_at", F.now()], ["error", F.mb_substr(R.s((R.at(R.arr((R.at(R.at($status, "errors"), 0) ?? R.l())), "title") ?? "failed")), 0, 255)])]));
} else if ((R.cmp((R.at($rank, $state) ?? (-1)), (R.at($rank, R.prop($row, "status")) ?? (-1))) > 0)) {
(await R.call($row, "update", [R.m(["status", $state], [(R.s($state) + "_at"), F.now()])]));
}
  }

  static async contentBlocker($invoice: any, $kind: any): Promise<any> {
let $linked: any; $kind = R.s($kind); 
if (R.same(R.prop($invoice, "status"), Billing.CANCELLED)) {
return F.__("الفاتورة ملغاة.");
}
if (!R.same(R.prop($invoice, "status"), Billing.PAID)) {
return F.__("الفاتورة :n لم تُسدَّد بعد — الإرسالُ للعميل بعد تأكيد السداد. قبلَه حمّل الملفَّ أو شارك الوثيقةَ المبدئيّة يدويًّا.", R.m(["n", R.prop($invoice, "number")]));
}
if (R.same($kind, InvoiceSends.INVOICE)) {
return null;
}
if (R.same($kind, InvoiceSends.LINK)) {
return (await PlatformPaper.shareBlocker($invoice));
}
$linked = (await SubscriptionFile.linked($invoice));
if (((R.at($linked, "agreement") == null) && R.same(R.at($linked, "own"), R.l()))) {
return F.__("لا اتفاقيةَ موقّعةً ولا ملحقَ مرتبطٌ بهذه الفاتورة.");
}
return null;
  }

  static async deliver($row: any): Promise<any> {
let $invoice: any, $business: any, $why: any, $line: any, $lang: any, $text: any, $file: any, $e: any, $tmp: any, $up: any, $caption: any; 
$invoice = (await Invoice.query().find(R.prop($row, "invoice_id")));
$business = (await Business.query().find(R.prop($row, "business_id")));
$why = ((R.t($invoice) && R.t($business)) ? (await InvoiceSends.unavailable($business, $invoice, R.prop($row, "kind"))) : F.__("الفاتورةُ لم تعد موجودة."));
if (($why != null)) {
(await InvoiceSends.mark($row, "unavailable", $why));
return R.m(["ok", false], ["retryable", false]);
}
$line = (await CrmWhatsApp.line());
(await R.call($row, "increment", ["attempts"]));
$lang = ((R.prop($row, "language") === "en") ? "en" : "ar");
if (R.same(R.prop($row, "kind"), InvoiceSends.LINK)) {
$text = F.str_replace(R.l("{{1}}", "{{2}}"), R.l(R.prop($invoice, "number"), R.s((await PlatformPaper.shareUrl($invoice)))), R.at(R.at(InvoiceSends.CAPTIONS, InvoiceSends.LINK), $lang));
return (await InvoiceSends.settle($row, (await MetaWhatsAppClient.sendText($line, R.prop($row, "phone"), $text))));
}
try {
$file = (await InvoiceSends.file($business, $invoice, R.prop($row, "kind")));
} catch (err: any) {
R.fatal(err);
{
$e = err;
(await InvoiceSends.mark($row, "failed", Refusal.message($e)));
return R.m(["ok", false], ["retryable", false]);
}
}
$tmp = (((("tmp/wa-invoice-" + R.s(R.prop($row, "id"))) + "-") + R.s(F.bin2hex(F.random_bytes(4)))) + ".pdf");
R.call(Storage.disk("local"), "put", [$tmp, R.at($file, "bytes")]);
try {
$up = (await WhatsAppMedia.upload($line, "local", $tmp, "application/pdf", R.at($file, "name")));
} finally {
(await R.call(Storage.disk("local"), "delete", [$tmp]));
}
if (!R.t((R.at($up, "ok") ?? false))) {
(await InvoiceSends.mark($row, "failed", R.s((R.at($up, "message") ?? (R.at($up, "code") ?? "upload failed")))));
return R.m(["ok", false], ["retryable", ((R.at($up, "code") ?? null) === "network_error")]);
}
$caption = F.str_replace("{{1}}", R.at($file, "number"), R.at(R.at(InvoiceSends.CAPTIONS, R.prop($row, "kind")), $lang));
return (await InvoiceSends.settle($row, (await MetaWhatsAppClient.sendMedia($line, R.prop($row, "phone"), "document", R.at($up, "id"), $caption, R.at($file, "name")))));
  }

  static async file($business: any, $invoice: any, $kind: any): Promise<any> {
let $linked: any, $doc: any, $full: any; $kind = R.s($kind); 
if (R.same($kind, InvoiceSends.CONTRACT)) {
$linked = (await SubscriptionFile.linked($invoice));
$doc = (R.at(R.at($linked, "own"), 0) ?? (R.at($linked, "agreement") ?? R.raise(new DomainException(F.__("لا اتفاقيةَ موقّعةً ولا ملحقَ مرتبطٌ بهذه الفاتورة.")))));
return R.m(["bytes", (await SubscriptionFile.agreementPdf($doc))], ["name", (("agreement-" + R.s(R.prop($doc, "number"))) + ".pdf")], ["number", R.s(R.prop($doc, "number"))]);
}
if (R.same($kind, InvoiceSends.FILE)) {
$full = (await SubscriptionFile.full($business, true, $invoice));
return R.m(["bytes", R.at($full, "bytes")], ["name", R.at($full, "name")], ["number", R.s(R.prop($invoice, "number"))]);
}
return R.m(["bytes", (await SubscriptionFile.invoicePdf($invoice))], ["name", (("invoice-" + R.s(R.prop($invoice, "number"))) + ".pdf")], ["number", R.s(R.prop($invoice, "number"))]);
  }

  static async lead($business: any): Promise<any> {
let $viaRequest: any, $phone: any; 
$viaRequest = (await R.call(R.call(R.call(SignupRequest.query().where((($q: any): any => R.call(R.call($q, "where", ["business_id", R.prop($business, "id")]), "orWhere", ["converts_business_id", R.prop($business, "id")]))), "whereNotNull", ["crm_lead_id"]), "latest", ["id"]), "value", ["crm_lead_id"]));
$phone = InvoiceSends.phone($business);
return ((R.t($viaRequest) ? (await CrmLead.query().find($viaRequest)) : null) ?? ((await R.call(R.call(CrmLead.query().where("converted_business_id", R.prop($business, "id")), "latest", ["id"]), "first", [])) ?? (R.t($phone) ? (await R.call(R.call(CrmLead.query().where("phone", $phone), "latest", ["id"]), "first", [])) : null)));
  }

  static async mark($row: any, $status: any, $error: any = null): Promise<any> {
$status = R.s($status); if ($error != null) $error = R.s($error); 
(await R.call($row, "update", [R.add(R.m(["status", $status], ["error", (($error != null) ? F.mb_substr($error, 0, 255) : null)]), (($status === "failed") ? R.m(["failed_at", F.now()]) : R.l()))]));
  }

  static phone($business: any): any {

return WhatsAppPhone.normalize(R.s(R.prop($business, "phone")));
  }

  static async recent($invoice: any, $kind: any): Promise<any> {
$kind = R.s($kind); 
return (await R.call(R.call(R.call(R.call(R.call(PlatformInvoiceSend.query().where("invoice_id", R.prop($invoice, "id")), "where", ["kind", $kind]), "whereIn", ["status", InvoiceSends.IN_FLIGHT]), "where", ["created_at", ">=", R.call(F.now(), "subSeconds", [InvoiceSends.DEDUPE_SECONDS])]), "latest", ["id"]), "first", []));
  }

  static async send($business: any, $invoice: any, $kind: any, $by: any, $language: any = "ar"): Promise<any> {
let $why: any, $row: any; $kind = R.s($kind); $language = R.s($language); 
if (!R.same(R.int(R.prop($invoice, "business_id")), R.int(R.prop($business, "id")))) {
R.raise(new DomainException(F.__("فاتورةٌ لمتجرٍ آخر.")));
}
$kind = (F.in_array($kind, InvoiceSends.KINDS, true) ? $kind : InvoiceSends.INVOICE);
$language = (($language === "en") ? "en" : "ar");
$why = (await InvoiceSends.unavailable($business, $invoice, $kind));
$row = (await DB.transaction((async () => { let $recent: any, $row: any; (await R.call(R.call(Business.query().whereKey(R.prop($business, "id")), "lockForUpdate", []), "first", []));
if (R.t(($recent = (await InvoiceSends.recent($invoice, $kind))))) {
return $recent;
}
$row = (await PlatformInvoiceSend.query().create(R.m(["business_id", R.prop($business, "id")], ["invoice_id", R.prop($invoice, "id")], ["kind", $kind], ["language", $language], ["phone", (InvoiceSends.phone($business) ?? "")], ["status", (($why == null) ? "queued" : "unavailable")], ["error", $why], ["requested_by", R.prop($by, "id")], ["requested_by_name", R.prop($by, "name")])));
(await Activity.log("created", ((((("طلب إرسال الفاتورة " + R.s(R.prop($invoice, "number"))) + " عبر واتساب (") + R.s($kind)) + "): ") + R.s(R.prop($row, "status"))), R.m(["business_id", null], ["subject_id", R.prop($business, "id")], ["subject_type", "business"])));
if (($why == null)) {
(await R.dispatch(new SendPlatformInvoiceWhatsApp(R.prop($row, "id")), []));
}
return $row; })));
if ((R.prop($row, "wasRecentlyCreated") === false)) {
return R.m(["send", $row], ["state", R.prop($row, "status")], ["message", F.__("أُرسلت قبل لحظات — لم تُكرَّر.")]);
}
$row = (await R.call($row, "fresh", []));
return R.m(["send", $row], ["state", R.prop($row, "status")], ["message", R.prop($row, "error")]);
  }

  static async settle($row: any, $r: any): Promise<any> {
let $retryable: any; 
if (R.t((R.at($r, "ok") ?? false))) {
(await R.call($row, "update", [R.m(["provider_message_id", R.at($r, "id")], ["error", null])]));
return R.m(["ok", true], ["retryable", false]);
}
$retryable = R.t((R.at($r, "retryable") ?? false));
if (!R.t($retryable)) {
(await InvoiceSends.mark($row, "failed", R.s((R.at($r, "message") ?? (R.at($r, "code") ?? "failed")))));
} else {
(await R.call($row, "update", [R.m(["error", F.mb_substr(R.s((R.at($r, "message") ?? (R.at($r, "code") ?? "failed"))), 0, 255)])]));
}
return R.m(["ok", false], ["retryable", $retryable]);
  }

  static async unavailable($business: any, $invoice: any, $kind: any): Promise<any> {
let $why: any; $kind = R.s($kind); 
if ((($why = (await InvoiceSends.contentBlocker($invoice, $kind))) != null)) {
return $why;
}
if ((InvoiceSends.phone($business) == null)) {
return F.__("رقمُ العميل غيرُ صالح.");
}
if (((await CrmWhatsApp.line()) == null)) {
return F.__("رقم مبيعات أبعاد غير موصول — شارك الملفّ أو الرابط يدويًّا.");
}
if (!R.t((await InvoiceSends.windowOpen($business)))) {
return F.__("نافذة محادثة واتساب مع العميل مغلقة (لم يكتب لرقم أبعاد خلال 24 ساعة) — شارك الملفّ أو الرابط يدويًّا.");
}
return null;
  }

  static async windowOpen($business: any): Promise<any> {
let $lead: any; 
$lead = (await InvoiceSends.lead($business));
return (($lead != null) && R.t(CrmWhatsApp.windowOpen($lead)));
  }
}
R.register(InvoiceSends)

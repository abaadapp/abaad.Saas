// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SignupRequest } from './SignupRequest.js'
import { Refusal } from './Refusal.js'
import { Activity } from './Activity.js'
import { PlatformPaper } from './PlatformPaper.js'
import { SignupRequests } from './SignupRequests.js'
import { Contention } from './Contention.js'
import { SignupQuote } from './SignupQuote.js'
import { PlatformBilling } from './PlatformBilling.js'
import { SignupRequestDocument } from './SignupRequestDocument.js'
import { UnifiedAgreement } from './UnifiedAgreement.js'
import { PlatformInvoiceDesign } from './PlatformInvoiceDesign.js'
import { PlatformDocuments } from './PlatformDocuments.js'
import { R, F, RuntimeException, Storage, Log, DomainException, ValidationException, Str, Crypt, DB } from '../../runtime/index.js'
import { Pdf } from '../../native/pdf.js'

export class SignupDocuments {
  static fqcn = "App\\Support\\Signup\\SignupDocuments"
  static get PDF_ARCHIVED(): any { return R.once(this, 'PDF_ARCHIVED', () => "archived") }
  static get PDF_FAILED(): any { return R.once(this, 'PDF_FAILED', () => "failed") }
  static get LINK_DAYS(): any { return R.once(this, 'LINK_DAYS', () => 30) }
  static get PDF_PENDING(): any { return R.once(this, 'PDF_PENDING', () => "pending") }

  static async archive($doc: any): Promise<any> {
let $bytes: any, $ref: any, $path: any, $e: any; 
if ((R.same(R.prop($doc, "pdf_status"), SignupDocuments.PDF_ARCHIVED) && ((await SignupDocuments.archived($doc)) != null))) {
return $doc;
}
try {
$bytes = R.s(R.call((await SignupDocuments.render($doc)), "getContent", []));
if ((F.strncmp($bytes, "%PDF", 4) !== 0)) {
R.raise(new RuntimeException("المحرّك لم يُخرج ملفّ PDF"));
}
$ref = (await R.call(SignupRequest.query().whereKey(R.prop($doc, "signup_request_id")), "value", ["ref"]));
$path = (((((("signup-requests/" + R.s($ref)) + "/") + R.s(R.prop($doc, "number"))) + "-r") + R.s((await R.prop($doc, "revision")))) + ".pdf");
if ((!R.t(R.call(Storage.disk("local"), "put", [$path, $bytes])) || !R.same(R.call(Storage.disk("local"), "size", [$path]), F.strlen($bytes)))) {
R.raise(new RuntimeException("لم يُكتب الملفُّ على القرص كاملًا"));
}
(await R.call($doc, "update", [R.m(["pdf_path", $path], ["pdf_status", SignupDocuments.PDF_ARCHIVED], ["pdf_error", null], ["pdf_sha256", F.hash("sha256", $bytes)], ["pdf_archived_at", F.now()])]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
Log.error("signup document pdf archive failed", R.m(["doc", R.prop($doc, "id")], ["number", R.prop($doc, "number")], ["error", R.call($e, "getMessage", [])]));
(await R.call($doc, "update", [R.m(["pdf_status", SignupDocuments.PDF_FAILED], ["pdf_error", F.mb_substr(Refusal.message($e), 0, 255)])]));
(await Activity.log("updated", (("تعذّرت أرشفة ملفّ الوثيقة " + R.s(R.prop($doc, "number"))) + " — تُعاد من ملفّ الطلب"), R.m(["business_id", null], ["subject_id", R.prop($doc, "signup_request_id")], ["subject_type", "signup_request"])));
}
}
return (await R.call($doc, "fresh", []));
  }

  static async archived($doc: any): Promise<any> {
let $bytes: any; 
if (((!R.same(R.prop($doc, "pdf_status"), SignupDocuments.PDF_ARCHIVED) || !R.t(R.prop($doc, "pdf_path"))) || !R.t((await R.call(Storage.disk("local"), "exists", [R.prop($doc, "pdf_path")]))))) {
return null;
}
$bytes = R.s((await R.call(Storage.disk("local"), "get", [R.prop($doc, "pdf_path")])));
return (((R.prop($doc, "pdf_sha256") != null) && R.t(F.hash_equals(R.prop($doc, "pdf_sha256"), F.hash("sha256", $bytes)))) ? $bytes : null);
  }

  static comparable($snapshot: any): any {
$snapshot = R.cp($snapshot); 
R.unset($snapshot, ["revision"]); R.unset($snapshot, ["issued_at"]); R.unset($snapshot, ["valid_until"]); R.unset($snapshot, ["language"]); R.unset($snapshot, ["paper"]);
return $snapshot;
  }

  static async html($doc: any, $with: any = R.l()): Promise<any> {
let $snap: any, $was: any; 
$snap = R.arr(R.prop($doc, "snapshot"));
if ((R.cmp(R.int((R.at(R.at($snap, "paper"), "version") ?? 0)), PlatformPaper.VERSION) >= 0)) {
return (await PlatformPaper.html($snap, (await SignupDocuments.paperDoc($doc)), $with));
}
$was = R.call(F.app(), "getLocale", []);
R.call(F.app(), "setLocale", [SignupDocuments.languageOf($doc)]);
try {
return (await R.call(F.view("pdf.signup-quote", R.add(R.m(["doc", $doc], ["snap", R.prop($doc, "snapshot")]), $with)), "render", []));
} finally {
R.call(F.app(), "setLocale", [$was]);
}
  }

  static async issue($request: any, $by: any, $reason: any = null): Promise<any> {
let $doc: any, $attempt: any; if ($reason != null) $reason = R.s($reason); 
$request = (await SignupRequests.linkLead($request));
$doc = null;
L1: for (($attempt = 0); ((R.cmp($attempt, 5) < 0) && ($doc == null)); (($attempt = R.num($attempt) + 1) - 1)) {
$doc = (await Contention.attempt((async () => (await SignupDocuments.issueUnderLock(R.prop($request, "id"), $by, $reason)))));
}
if (($doc == null)) {
R.raise(new DomainException(F.__("تعذّر إصدار رقمٍ للوثيقة — أعد المحاولة.")));
}
if (!R.same(R.prop($doc, "pdf_status"), SignupDocuments.PDF_ARCHIVED)) {
$doc = (await SignupDocuments.archive($doc));
}
return $doc;
  }

  static async issueUnderLock($requestId: any, $by: any, $reason: any): Promise<any> {
let $request: any, $payload: any, $problems: any, $field: any, $a: any, $b: any, $current: any, $inputs: any, $language: any, $was: any, $quote: any, $e: any, $snapshot: any, $hash: any, $token: any, $days: any, $doc: any; $requestId = R.int($requestId); if ($reason != null) $reason = R.s($reason); 
$request = (await R.call(R.call(SignupRequest.query().whereKey($requestId), "lockForUpdate", []), "firstOrFail", []));
$payload = R.arr(R.prop($request, "payload"));
if ((!F.in_array(R.prop($request, "status"), R.l(SignupRequests.DRAFT, SignupRequests.AWAITING_APPROVAL, SignupRequests.AWAITING_PAYMENT), true) || (R.prop($request, "payment_status") !== "unpaid"))) {
R.raise(new DomainException(F.__("لا تصدر وثيقةٌ لطلبٍ مغلق.")));
}
$problems = R.l();
L2: for (const [k2, v2] of R.each(R.m(["business.name", R.l("business", "name")], ["owner.name", R.l("owner", "name")]))) {
$field = k2;
$a = R.at(v2, 0); $b = R.at(v2, 1);
if (F.blank((R.at(R.at($payload, $a), $b) ?? null))) {
$problems = R.put($problems, [$field], R.cp(F.__("هذا الحقل مطلوبٌ لإصدار الوثيقة.")));
}
}
if (((R.at(R.at($payload, "subscription"), "mode") ?? null) !== "paid")) {
$problems = R.put($problems, ["subscription.mode"], R.cp(F.__("الوثيقةُ المبدئيّة للاشتراك المدفوع — التجربةُ والمنحةُ بلا فاتورة.")));
}
if (R.t($problems)) {
R.raise(ValidationException.withMessages(R.cp($problems)));
}
$current = (await R.call($request, "currentDocument", []));
$inputs = SignupRequests.inputsHash($payload);
if ((((R.t($current) && R.same(R.prop($current, "inputs_hash"), $inputs)) && (R.prop($request, "document_status") === "issued")) && F.blank($reason))) {
return $current;
}
$language = (await SignupDocuments.language());
$was = R.call(F.app(), "getLocale", []);
R.call(F.app(), "setLocale", [$language]);
try {
$quote = (await SignupQuote.build($payload));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "DomainException")) {
$e = err;
R.raise(ValidationException.withMessages(R.m(["subscription.plan_id", R.call($e, "getMessage", [])])));
} else throw err
} finally {
R.call(F.app(), "setLocale", [$was]);
}
$snapshot = (await SignupDocuments.snapshot($payload, $quote, R.add(((await R.prop($current, "revision")) ?? 0), 1), $language));
$hash = F.hash("sha256", F.json_encode(SignupDocuments.comparable($snapshot), 256));
if (((R.t($current) && R.same(R.prop($current, "snapshot_hash"), $hash)) && (R.prop($request, "document_status") === "issued"))) {
return $current;
}
if ((R.t($current) && (F.mb_strlen(F.trim(R.s($reason))) < 5))) {
R.raise(ValidationException.withMessages(R.m(["reason", F.__("اكتب سبب التعديل — الوثيقةُ الأولى لا تُعدَّل بصمت.")])));
}
if (R.t($current)) {
(await R.call($current, "update", [R.m(["is_current", false], ["status", "superseded"], ["token_revoked_at", F.now()])]));
}
$token = Str.random(48);
$days = F.max(1, R.int((R.at(R.at($payload, "document"), "valid_days") ?? (await PlatformBilling.validDays()))));
$doc = (await SignupRequestDocument.query().create(R.m(["signup_request_id", R.prop($request, "id")], ["number", (await SignupDocuments.nextNumber())], ["revision", R.add(((await R.prop($current, "revision")) ?? 0), 1)], ["is_current", true], ["status", "issued"], ["snapshot", $snapshot], ["snapshot_hash", $hash], ["inputs_hash", $inputs], ["total", R.at($quote, "total")], ["pdf_status", SignupDocuments.PDF_PENDING], ["token_hash", F.hash("sha256", $token)], ["token_enc", Crypt.encryptString($token)], ["token_expires_at", R.call(F.now(), "addDays", [$days])], ["valid_until", R.call(F.now(), "addDays", [$days])], ["change_reason", (R.t($current) ? F.mb_substr(F.trim(R.s($reason)), 0, 255) : null)], ["issued_by", R.prop($by, "id")], ["issued_at", F.now()])));
(await R.call($request, "update", [R.m(["document_status", "issued"], ["approval_status", "pending"], ["approved_at", null], ["approved_document_id", null], ["approved_by", null], ["total", R.at($quote, "total")], ["renewal_amount", R.at($quote, "renewal")], ["status", SignupRequests.AWAITING_APPROVAL])]));
(await UnifiedAgreement.supersede($request));
(await Activity.log("created", ((((R.s((R.t($current) ? "أصدر مراجعةً جديدةً " : "أصدر وثيقةً مبدئيّةً ")) + R.s(R.prop($doc, "number"))) + " لطلب ") + R.s(R.prop($request, "company_name"))) + R.s((R.t($current) ? (" — " + R.s($reason)) : ""))), R.m(["business_id", null], ["subject_id", R.prop($request, "id")], ["subject_type", "signup_request"])));
return $doc;
  }

  static async language(): Promise<any> {

return (await PlatformInvoiceDesign.language());
  }

  static languageOf($doc: any): any {
let $snap: any, $labels: any; 
$snap = R.arr(R.prop($doc, "snapshot"));
if (F.in_array((R.at($snap, "language") ?? null), R.l("ar", "en"), true)) {
return R.at($snap, "language");
}
$labels = F.implode(" ", F.array_map((($l: any): any => R.s((F.is_array($l) ? (R.at($l, "label") ?? "") : ""))), R.arr((R.at(R.at($snap, "quote"), "limits") ?? R.l()))));
return (((F.trim($labels) !== "") && !R.t(F.preg_match("/\\p{Arabic}/u", $labels))) ? "en" : "ar");
  }

  static async nextNumber(): Promise<any> {
let $last: any; 
$last = (await R.call(R.call(SignupRequestDocument.query().where("number", "like", "QT-P-%"), "orderByRaw", ["LENGTH(number) DESC, number DESC"]), "value", ["number"]));
return ("QT-P-" + R.s(F.str_pad(R.s(R.add((R.t($last) ? R.int(F.substr($last, 5)) : 0), 1)), 4, "0", 0)));
  }

  static open($doc: any): any {

return (((R.prop($doc, "token_revoked_at") == null) && R.t(R.call(R.prop($doc, "token_expires_at"), "isFuture", []))) && (R.prop($doc, "status") === "issued"));
  }

  static async paperDoc($doc: any): Promise<any> {
let $snap: any, $request: any, $total: any, $paid: any; 
$snap = R.arr(R.prop($doc, "snapshot"));
$request = (await R.prop($doc, "request"));
$total = R.num((R.at(R.at($snap, "quote"), "total") ?? 0));
$paid = (R.prop($request, "payment_status") === "paid");
return R.m(["kind", "preliminary"], ["number", R.prop($doc, "number")], ["language", SignupDocuments.languageOf($doc)], ["issued_at", (R.at($snap, "issued_at") ?? null)], ["due_at", (R.at($snap, "valid_until") ?? null)], ["status", ((R.cmp($total, 0) <= 0) ? "waived" : (R.t($paid) ? "paid" : "unpaid"))], ["paid", (R.t($paid) ? $total : 0)], ["remaining", ((R.t($paid) || (R.cmp($total, 0) <= 0)) ? 0 : $total)], ["agreement_number", R.call($request, "getAttribute", ["agreement_number"], true)], ["request_ref", R.prop($request, "ref")]);
  }

  static async preview($payload: any, $design: any = null, $request: any = null): Promise<any> {
let $language: any, $was: any, $quote: any, $e: any, $snapshot: any, $number: any; 
$language = (R.at($design, "language") ?? (await SignupDocuments.language()));
$language = (($language === "en") ? "en" : "ar");
$was = R.call(F.app(), "getLocale", []);
R.call(F.app(), "setLocale", [$language]);
try {
$quote = (await SignupQuote.build($payload));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "DomainException")) {
$e = err;
R.raise(ValidationException.withMessages(R.m(["subscription.plan_id", R.call($e, "getMessage", [])])));
} else throw err
} finally {
R.call(F.app(), "setLocale", [$was]);
}
$snapshot = (await SignupDocuments.snapshot($payload, $quote, R.add(((await R.prop((await R.call($request, "currentDocument", [], true)), "revision")) ?? 0), 1), $language, $design));
$number = (R.t($request) ? (await SignupDocuments.nextNumber()) : F.__("معاينة"));
return R.m(["quote", $quote], ["html", (await PlatformPaper.html($snapshot, R.m(["kind", "preliminary"], ["number", $number], ["language", $language], ["issued_at", R.at($snapshot, "issued_at")], ["due_at", R.at($snapshot, "valid_until")], ["status", ((R.num(R.at($quote, "total")) <= 0) ? "waived" : "unpaid")], ["paid", 0], ["remaining", R.num(R.at($quote, "total"))], ["agreement_number", R.call($request, "getAttribute", ["agreement_number"], true)], ["request_ref", R.prop($request, "ref")])))]);
  }

  static async reissueLink($doc: any, $days: any = null): Promise<any> {
if ($days != null) $days = R.int($days); 
return (await DB.transaction((($doc$0: any): any => (async () => { let $token: any; let $doc: any = R.cp($doc$0); $doc = (await R.call(R.call(SignupRequestDocument.query().whereKey(R.prop($doc, "id")), "lockForUpdate", []), "firstOrFail", []));
if ((R.prop($doc, "status") !== "issued")) {
R.raise(new DomainException(F.__("هذه المراجعةُ لم تعد المعتمدة.")));
}
$token = Str.random(48);
(await R.call($doc, "update", [R.m(["token_hash", F.hash("sha256", $token)], ["token_enc", Crypt.encryptString($token)], ["token_expires_at", R.call(F.now(), "addDays", [($days ?? SignupDocuments.LINK_DAYS)])], ["token_revoked_at", null])]));
return (await R.call($doc, "fresh", [])); }))(R.cp($doc))));
  }

  static async render($doc: any): Promise<any> {

return (await Pdf.a4((await SignupDocuments.html($doc)), ("quote-" + R.s(R.prop($doc, "number")))));
  }

  static async revokeLink($doc: any): Promise<any> {

(await R.call($doc, "update", [R.m(["token_revoked_at", F.now()])]));
return (await R.call($doc, "fresh", []));
  }

  static async snapshot($payload: any, $quote: any, $revision: any, $language: any, $design: any = null): Promise<any> {
let $biz: any, $owner: any; $revision = R.int($revision); $language = R.s($language); 
$biz = R.arr((R.at($payload, "business") ?? R.l()));
$owner = R.arr((R.at($payload, "owner") ?? R.l()));
return R.m(["revision", $revision], ["language", $language], ["issued_at", R.call(F.now(), "toDateString", [])], ["valid_until", R.call(R.call(F.now(), "addDays", [F.max(1, R.int((R.at(R.at($payload, "document"), "valid_days") ?? (await PlatformBilling.validDays()))))]), "toDateString", [])], ["customer", R.add(R.m(["company", (R.at($biz, "name") ?? null)], ["type", (R.at($biz, "type") ?? null)], ["city", (R.at($biz, "city") ?? null)], ["address", (R.at($biz, "address") ?? null)], ["owner", (R.at($owner, "name") ?? null)], ["phone", (R.at($owner, "phone") ?? null)], ["email", (R.at($owner, "email") ?? null)]), F.array_filter(R.m(["company_en", (R.at($biz, "name_en") ?? null)], ["cr", (R.at($biz, "cr") ?? null)], ["vat_number", (R.at($biz, "vat_number") ?? null)])))], ["provider", (await PlatformDocuments.provider())], ["platform", (await PlatformBilling.snapshot())], ["paper", R.m(["version", PlatformPaper.VERSION], ["design", (await PlatformInvoiceDesign.snapshot($design))])], ["quote", $quote], ["custom", R.t((R.at(R.at($payload, "agreement"), "custom") ?? false))], ["notes", (R.at(R.at($payload, "document"), "public_notes") ?? null)], ["terms", R.add(R.m(["mode", R.at($quote, "mode")], ["cycle", R.at($quote, "cycle")], ["policy", R.at($quote, "policy")], ["plan", R.at($quote, "plan")], ["custom", R.t((R.at(R.at($payload, "agreement"), "custom") ?? false))], ["reason", (R.at(R.at($payload, "agreement"), "reason") ?? null)], ["strict_integrations", true]), R.at($quote, "entitlements"))]);
  }

  static url($doc: any): any {

if (!R.t(SignupDocuments.open($doc))) {
return null;
}
return F.route("signup-quote.show", R.m(["token", Crypt.decryptString(R.prop($doc, "token_enc"))]));
  }
}
R.register(SignupDocuments)

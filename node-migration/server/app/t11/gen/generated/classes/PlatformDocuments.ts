// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { PlatformDocument } from './PlatformDocument.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { Activity } from './Activity.js'
import { Setting } from './Setting.js'
import { R, F, Str, Storage, DB, Log, RuntimeException } from '../../runtime/index.js'
import { Pdf } from '../../native/pdf.js'

export class PlatformDocuments {
  static fqcn = "App\\Support\\PlatformDocuments"
  static get TIMEZONE(): any { return R.once(this, 'TIMEZONE', () => "Asia/Muscat") }
  static get DEFAULT_DAYS(): any { return R.once(this, 'DEFAULT_DAYS', () => 14) }
  static get FIELDS(): any { return R.once(this, 'FIELDS', () => R.l(R.m(["k", "name"], ["ar", "اسم العميل"], ["en", "Full name"], ["req", true]), R.m(["k", "biz"], ["ar", "اسم النشاط"], ["en", "Business name"], ["req", true]), R.m(["k", "cr"], ["ar", "السجل التجاري"], ["en", "CR number"], ["req", true], ["dir", "ltr"]), R.m(["k", "civil"], ["ar", "الرقم المدني"], ["en", "Civil ID"], ["req", true], ["dir", "ltr"]), R.m(["k", "phone"], ["ar", "الهاتف"], ["en", "Phone"], ["req", true], ["dir", "ltr"], ["type", "tel"]), R.m(["k", "email"], ["ar", "البريد الإلكتروني"], ["en", "Email"], ["req", false], ["dir", "ltr"], ["type", "email"]), R.m(["k", "addr"], ["ar", "العنوان"], ["en", "Address"], ["req", false]), R.m(["k", "branches"], ["ar", "عدد الفروع"], ["en", "Branches"], ["req", false], ["dir", "ltr"], ["type", "number"]))) }

  static async archive($doc: any): Promise<any> {
let $bytes: any, $path: any, $saved: any; 
if ((!R.same(R.prop($doc, "status"), PlatformDocument.SIGNED) || R.t(R.prop($doc, "pdf_path")))) {
return null;
}
$bytes = R.s(R.call((await PlatformDocuments.pdf($doc)), "getContent", []));
$path = (((("documents/" + R.s(R.prop($doc, "id"))) + "/signed-") + R.s(Str.random(16))) + ".pdf");
R.call(Storage.disk("local"), "put", [$path, $bytes]);
$saved = (await R.call(R.call(PlatformDocument.query().whereKey(R.prop($doc, "id")), "whereNull", ["pdf_path"]), "update", [R.m(["pdf_path", $path], ["pdf_hash", F.hash("sha256", $bytes)])]));
if (R.t($saved)) {
R.call($doc, "forceFill", [R.m(["pdf_path", $path], ["pdf_hash", F.hash("sha256", $bytes)])]);
} else {
(await R.call(Storage.disk("local"), "delete", [$path]));
(await R.call($doc, "refresh", []));
}
  }

  static clean($client: any): any {
let $out: any, $k: any, $v: any; 
$out = R.l();
L1: for (const [, v1] of R.each(PlatformDocuments.keys())) {
$k = v1;
$v = F.trim(R.s((R.at($client, $k) ?? "")));
if (($v !== "")) {
$out = R.put($out, [$k], R.cp(F.mb_substr($v, 0, 190)));
}
}
return $out;
  }

  static date($at: any): any {

return (R.t($at) ? R.call(R.call(R.call($at, "copy", []), "timezone", [F.config("app.timezone")]), "format", ["Y-m-d H:i"]) : "—");
  }

  static day($at: any): any {

return (R.t($at) ? R.call($at, "format", ["Y-m-d"]) : "—");
  }

  static async hash($doc: any, $png: any = null): Promise<any> {
let $signed: any; if ($png != null) $png = R.s($png); 
$png ??= (R.t(R.prop($doc, "signature_path")) ? R.s((await R.call(Storage.disk("local"), "get", [R.prop($doc, "signature_path")]))) : "");
$signed = R.m(["number", R.prop($doc, "number")], ["issued", R.call(F.optional(R.prop($doc, "created_at")), "format", ["Y-m-d"])], ["renews", R.prop($doc, "renews_document_id")], ["provider", R.prop($doc, "provider")], ["service", R.prop($doc, "service")], ["title", R.prop($doc, "title")], ["title_en", R.prop($doc, "title_en")], ["terms", R.prop($doc, "terms")], ["plan", (await R.prop($doc, "plan"))], ["term", R.l(R.call(F.optional(R.prop($doc, "term_starts_on")), "format", ["Y-m-d"]), R.call(F.optional(R.prop($doc, "term_ends_on")), "format", ["Y-m-d"]))], ["amount", ((R.prop($doc, "amount") == null) ? null : R.s(R.prop($doc, "amount")))], ["amount_label", R.prop($doc, "amount_label")], ["client", R.prop($doc, "client")], ["consent", R.prop($doc, "consent_text")], ["agreed_at", R.call(F.optional(R.prop($doc, "agreed_at")), "format", ["Y-m-d H:i:s"])], ["signed_at", R.call(F.optional(R.prop($doc, "signed_at")), "format", ["Y-m-d H:i:s"])], ["signer_ip", R.prop($doc, "signer_ip")], ["signer_agent", R.prop($doc, "signer_agent")], ["signature", F.hash("sha256", $png)]);
if ((R.prop($doc, "kind") != null)) {
$signed = R.add($signed, R.m(["kind", R.prop($doc, "kind")], ["id", R.prop($doc, "id")], ["language", R.prop($doc, "language")], ["signer_role", R.prop($doc, "signer_role")], ["consent_version", R.prop($doc, "consent_version")], ["composed", R.prop($doc, "composed")], ["terms_versions", R.prop($doc, "terms_versions")], ["source_hash", R.prop($doc, "source_hash")], ["signup_document_id", R.prop($doc, "signup_document_id")], ["parent", R.prop($doc, "parent_document_id")], ["orders", R.prop($doc, "order_ids")], ["signature_path", R.prop($doc, "signature_path")]));
}
if (R.t(R.prop($doc, "form"))) {
$signed = R.add($signed, R.m(["form", R.prop($doc, "form")], ["team", R.prop($doc, "team")], ["answers", R.prop($doc, "answers")]));
}
return F.hash("sha256", F.json_encode(R.cp($signed), 256));
  }

  static async intact($doc: any): Promise<any> {

if ((R.prop($doc, "content_hash") == null)) {
return false;
}
if (((R.prop($doc, "kind") != null) && !F.str_starts_with(R.s(R.prop($doc, "signature_path")), (("documents/" + R.s(R.prop($doc, "id"))) + "/")))) {
return false;
}
return F.hash_equals(R.prop($doc, "content_hash"), (await PlatformDocuments.hash($doc)));
  }

  static async issueComposed($by: any, $data: any): Promise<any> {
let $token: any, $phone: any, $days: any, $client: any, $doc: any; 
$token = (await PlatformDocuments.token());
$phone = WhatsAppPhone.normalize((R.at(R.at($data, "client"), "phone") ?? null));
$days = F.max(1, F.min(90, R.int((R.at($data, "days") ?? PlatformDocuments.DEFAULT_DAYS))));
$client = PlatformDocuments.clean(R.at($data, "client"));
$doc = (await DB.transaction((async () => { let _t1c1: any, $doc: any; $doc = (await PlatformDocument.query().create(R.m(["number", ("TMP-" + R.s(Str.random(24)))], ["kind", R.at($data, "kind")], ["service", (R.same(R.at($data, "kind"), PlatformDocument.KIND_ADDENDUM) ? "ملحق اتفاقية" : "اتفاقية اشتراك وخدمات")], ["title", R.at($data, "title")], ["title_en", (R.at($data, "title_en") ?? null)], ["terms", F.array_values(R.at($data, "terms"))], ["composed", F.array_values(R.at($data, "composed"))], ["language", R.at($data, "language")], ["terms_versions", R.at($data, "terms_versions")], ["source_hash", (R.at($data, "source_hash") ?? null)], ["signup_request_id", (R.at($data, "signup_request_id") ?? null)], ["signup_document_id", (R.at($data, "signup_document_id") ?? null)], ["parent_document_id", (R.at($data, "parent_document_id") ?? null)], ["client_business_id", (R.at($data, "client_business_id") ?? null)], ["order_ids", (R.at($data, "order_ids") ?? null)], ["amount", (R.at($data, "amount") ?? null)], ["amount_label", (R.at($data, "amount_label") ?? null)], ["provider", R.at($data, "provider")], ["client", $client], ["client_label", PlatformDocuments.label($client)], ["client_phone", $phone], ["token", PlatformDocuments.placeholder($token)], ["token_hash", F.hash("sha256", $token)], ["status", PlatformDocument.SENT], ["expires_at", R.call(R.call(F.now(), "addDays", [$days]), "endOfDay", [])], ["created_by", R.prop($by, "id")], ["created_by_name", R.prop($by, "name")], ["notes", (R.t(_t1c1 = F.trim(R.s((R.at($data, "notes") ?? "")))) ? _t1c1 : null)])));
(await R.call($doc, "update", [R.m(["number", PlatformDocuments.number($doc)])]));
(await Activity.log("created", ((((("أصدر " + R.s((R.same(R.at($data, "kind"), PlatformDocument.KIND_ADDENDUM) ? "ملحق اتفاقيةٍ" : "اتفاقيةً موحّدةً"))) + " للتوقيع: ") + R.s(R.prop($doc, "number"))) + " — ") + R.s((R.at($client, "biz") ?? (R.at($client, "name") ?? "")))), R.m(["business_id", null], ["subject_id", R.prop($doc, "id")], ["subject_type", "App\\Models\\PlatformDocument"])));
return $doc; })));
return R.l($doc, $token);
  }

  static issuedOn($doc: any): any {

return (R.t(R.prop($doc, "created_at")) ? R.call(R.call(R.call(R.prop($doc, "created_at"), "copy", []), "timezone", [PlatformDocuments.TIMEZONE]), "format", ["Y/m/d"]) : "—");
  }

  static keys(): any {

return F.array_column(PlatformDocuments.FIELDS, "k");
  }

  static label($client: any): any {
let $who: any; 
$who = F.implode(" — ", F.array_filter(R.l((R.at($client, "name") ?? null), (R.at($client, "biz") ?? null))));
return F.mb_substr(F.implode(" · ", F.array_filter(R.l($who, (R.at($client, "phone") ?? null)))), 0, 250);
  }

  static number($doc: any): any {

return ((("AB-" + R.s(R.call(R.call(R.call(R.prop($doc, "created_at"), "copy", []), "timezone", [PlatformDocuments.TIMEZONE]), "format", ["Ym"]))) + "-") + R.s(F.str_pad(R.s(R.prop($doc, "id")), 4, "0", 0)));
  }

  static async paper($doc: any): Promise<any> {
let $e: any, $bytes: any; 
if (R.same(R.prop($doc, "status"), PlatformDocument.SIGNED)) {
if ((!R.t(R.prop($doc, "pdf_path")) || !R.t((await R.call(Storage.disk("local"), "exists", [R.prop($doc, "pdf_path")]))))) {
if (R.t(R.prop($doc, "pdf_path"))) {
Log.warning("archived document paper missing", R.m(["document", R.prop($doc, "id")]));
(await R.call(PlatformDocument.query().whereKey(R.prop($doc, "id")), "update", [R.m(["pdf_path", null], ["pdf_hash", null])]));
R.call($doc, "forceFill", [R.m(["pdf_path", null], ["pdf_hash", null])]);
}
try {
(await PlatformDocuments.archive($doc));
} catch (err: any) {
R.fatal(err);
{
$e = err;
Log.warning("signed document paper not archived", R.m(["document", R.prop($doc, "id")], ["error", R.call($e, "getMessage", [])]));
}
}
}
if ((R.t(R.prop($doc, "pdf_path")) && R.t((await R.call(Storage.disk("local"), "exists", [R.prop($doc, "pdf_path")]))))) {
$bytes = R.s((await R.call(Storage.disk("local"), "get", [R.prop($doc, "pdf_path")])));
if ((R.t(R.prop($doc, "pdf_hash")) && R.t(F.hash_equals(R.prop($doc, "pdf_hash"), F.hash("sha256", $bytes))))) {
return F.response($bytes, 200, R.m(["Content-Type", "application/pdf"], ["Content-Disposition", (("inline; filename=\"" + R.s(R.prop($doc, "number"))) + ".pdf\"")]));
}
Log.warning("archived document paper does not match its hash", R.m(["document", R.prop($doc, "id")]));
}
}
return (await PlatformDocuments.pdf($doc));
  }

  static async pdf($doc: any, $preview: any = false): Promise<any> {
let $was: any, $html: any; $preview = R.t($preview); 
$was = R.call(F.app(), "getLocale", []);
if (((R.prop($doc, "kind") != null) && F.in_array(R.prop($doc, "language"), R.l("ar", "en"), true))) {
R.call(F.app(), "setLocale", [R.prop($doc, "language")]);
}
try {
$html = (await R.call(F.view(((R.prop($doc, "kind") != null) ? "pdf.platform-agreement" : "pdf.platform-document"), R.m(["doc", $doc], ["provider", PlatformDocuments.providerOf($doc)], ["fields", PlatformDocuments.FIELDS], ["signature", (await PlatformDocuments.signatureDataUri($doc))], ["preview", $preview])), "render", []));
return (await Pdf.a4($html, R.prop($doc, "number")));
} finally {
R.call(F.app(), "setLocale", [$was]);
}
  }

  static placeholder($token: any): any {
$token = R.s($token); 
return ("h" + F.substr(F.hash("sha256", ("placeholder|" + R.s($token))), 0, 31));
  }

  static async provider(): Promise<any> {
let $s: any, $get: any; 
$s = (await R.call(R.call(Setting.query().whereNull("business_id"), "whereIn", ["key", R.l("official_email", "phone", "website", "legal_name", "legal_trade_name", "legal_cr", "legal_address")]), "pluck", ["value", "key"]));
$get = (async ($k: any) => { $k = R.s($k); return F.trim(R.s((await R.call($s, "get", [$k])))) });
return R.m(["name", (await $get("legal_name"))], ["legal_name", (await $get("legal_name"))], ["trade_name", (await $get("legal_trade_name"))], ["cr", (await $get("legal_cr"))], ["address", (await $get("legal_address"))], ["email", (await $get("official_email"))], ["phone", (await $get("phone"))], ["website", (await $get("website"))]);
  }

  static providerName($provider: any): any {
let _t1: any; 
return (R.t(_t1 = F.trim(R.s((R.at($provider, "trade_name") ?? "")))) ? _t1 : F.trim(R.s((R.at($provider, "name") ?? ""))));
  }

  static providerOf($doc: any): any {

return R.add((R.prop($doc, "provider") ?? R.l()), R.m(["name", ""], ["legal_name", ""], ["trade_name", ""], ["cr", ""], ["address", ""], ["email", ""], ["phone", ""], ["website", ""]));
  }

  static async reissueToken($document: any, $days: any = null): Promise<any> {
if ($days != null) $days = R.int($days); 
return (await DB.transaction((async () => { let $doc: any, $token: any; $doc = (await R.call(R.call(PlatformDocument.query().whereKey(R.prop($document, "id")), "lockForUpdate", []), "firstOrFail", []));
if (((R.prop($doc, "kind") == null) || !R.same(R.prop($doc, "status"), PlatformDocument.SENT))) {
R.raise(new RuntimeException(F.__("يُجدَّد رابطُ اتفاقيةٍ لم تُوقَّع بعد وحدَها.")));
}
$token = (await PlatformDocuments.token());
(await R.call(R.call($doc, "forceFill", [R.m(["token", PlatformDocuments.placeholder($token)], ["token_hash", F.hash("sha256", $token)], ["viewed_at", null], ["expires_at", R.call(R.call(F.now(), "addDays", [F.max(1, F.min(90, ($days ?? PlatformDocuments.DEFAULT_DAYS)))]), "endOfDay", [])])]), "save", []));
(await Activity.log("updated", (("جدّد رابط توقيع الاتفاقية " + R.s(R.prop($doc, "number"))) + " — الرابط السابق لم يعد يعمل"), R.m(["business_id", null], ["subject_id", R.prop($doc, "id")], ["subject_type", "App\\Models\\PlatformDocument"])));
return $token; })));
  }

  static async signatureDataUri($doc: any): Promise<any> {

if ((!R.t(R.prop($doc, "signature_path")) || !R.t((await R.call(Storage.disk("local"), "exists", [R.prop($doc, "signature_path")]))))) {
return null;
}
return ("data:image/png;base64," + R.s(F.base64_encode(R.s((await R.call(Storage.disk("local"), "get", [R.prop($doc, "signature_path")]))))));
  }

  static async token(): Promise<any> {
let $token: any; 
L2: do {
$token = Str.random(32);
} while (R.t((await R.call(PlatformDocument.query().where("token", $token), "exists", []))));
return $token;
  }
}
R.register(PlatformDocuments)

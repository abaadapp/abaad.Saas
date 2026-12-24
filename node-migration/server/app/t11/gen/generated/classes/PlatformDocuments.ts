// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { PlatformDocument } from './PlatformDocument.js'
import { Setting } from './Setting.js'
import { R, F, Str, Storage, Log } from '../../runtime/index.js'
import { Pdf } from '../../native/pdf.js'

export class PlatformDocuments {
  static fqcn = "App\\Support\\PlatformDocuments"
  static get TIMEZONE(): any { return R.once(this, 'TIMEZONE', () => "Asia/Muscat") }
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

  static date($at: any): any {

return (R.t($at) ? R.call(R.call(R.call($at, "copy", []), "timezone", [F.config("app.timezone")]), "format", ["Y-m-d H:i"]) : "—");
  }

  static day($at: any): any {

return (R.t($at) ? R.call($at, "format", ["Y-m-d"]) : "—");
  }

  static issuedOn($doc: any): any {

return (R.t(R.prop($doc, "created_at")) ? R.call(R.call(R.call(R.prop($doc, "created_at"), "copy", []), "timezone", [PlatformDocuments.TIMEZONE]), "format", ["Y/m/d"]) : "—");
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

  static async signatureDataUri($doc: any): Promise<any> {

if ((!R.t(R.prop($doc, "signature_path")) || !R.t((await R.call(Storage.disk("local"), "exists", [R.prop($doc, "signature_path")]))))) {
return null;
}
return ("data:image/png;base64," + R.s(F.base64_encode(R.s((await R.call(Storage.disk("local"), "get", [R.prop($doc, "signature_path")]))))));
  }
}
R.register(PlatformDocuments)

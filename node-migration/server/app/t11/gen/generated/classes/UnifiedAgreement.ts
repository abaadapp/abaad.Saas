// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { PlatformDocumentTemplate } from './PlatformDocumentTemplate.js'
import { Catalog } from './Catalog.js'
import { Business } from './Business.js'
import { PlatformDocument } from './PlatformDocument.js'
import { AddonOrder } from './AddonOrder.js'
import { Contention } from './Contention.js'
import { SignupDocuments } from './SignupDocuments.js'
import { Invoice } from './Invoice.js'
import { Billing } from './Billing.js'
import { PlatformDocuments } from './PlatformDocuments.js'
import { Subscription } from './Subscription.js'
import { SignupRequest } from './SignupRequest.js'
import { SignupRequestDocument } from './SignupRequestDocument.js'
import { Activity } from './Activity.js'
import { Plan } from './Plan.js'
import { Agreement } from './Agreement.js'
import { PlanFeatures } from './PlanFeatures.js'
import { Tenancy } from './Tenancy.js'
import { SignupRequests } from './SignupRequests.js'
import { R, F, ValidationException, DomainException, Log } from '../../runtime/index.js'

export class UnifiedAgreement {
  static fqcn = "App\\Support\\Agreements\\UnifiedAgreement"
  static get GENERAL(): any { return R.once(this, 'GENERAL', () => PlatformDocumentTemplate.GENERAL) }
  static get SETTING(): any { return R.once(this, 'SETTING', () => "signup_agreement_required") }
  static get SPECIAL_TERMS(): any { return R.once(this, 'SPECIAL_TERMS', () => R.l(Catalog.POS, "website", Catalog.WA_BUSINESS_APP, Catalog.WA_API, Catalog.INSTAGRAM, Catalog.GIFT_ORDERS, "api_integrations")) }

  static async addendum($business: any, $orders: any, $by: any): Promise<any> {
let $ids: any, $out: any; 
$ids = R.call(R.call(R.call(R.call((await R.call(F.collect($orders), "pluck", ["id"])), "map", [(($i: any): any => R.int($i))]), "sort", []), "values", []), "all", []);
$out = (await Contention.attempt((async () => { let $same: any, $fresh: any, $blockers: any; (await R.call(R.call(Business.query().whereKey(R.prop($business, "id")), "lockForUpdate", []), "firstOrFail", []));
$same = (await R.call((await R.call(R.call(R.call(PlatformDocument.query().where("client_business_id", R.prop($business, "id")), "where", ["kind", PlatformDocument.KIND_ADDENDUM]), "where", ["status", "<>", PlatformDocument.CANCELLED]), "get", [])), "first", [(($d: any): any => R.same(R.call(R.call(R.call(R.call(F.collect(R.arr(R.prop($d, "order_ids"))), "map", [(($i: any): any => R.int($i))]), "sort", []), "values", []), "all", []), $ids))]));
if ((R.t($same) && !R.t((await UnifiedAgreement.cancelIfSuperseded($same))))) {
return $same;
}
$fresh = R.call((await R.call(R.call(AddonOrder.query().with("addon"), "whereIn", ["id", $ids]), "get", [])), "all", []);
if (R.t(($blockers = (await UnifiedAgreement.addendumBlockers($business, $fresh))))) {
R.raise(ValidationException.withMessages(R.m(["agreement", $blockers])));
}
return (await UnifiedAgreement.issueAddendum($business, $fresh, $by)); })));
return ($out ?? R.raise(new DomainException(F.__("تعذّر إصدار الملحق — أعد المحاولة."))));
  }

  static async addendumBlockers($business: any, $orders: any): Promise<any> {
let $out: any, $o: any, $ids: any, $covered: any, $lang: any, $codes: any; 
if (R.same($orders, R.l())) {
return R.l(F.__("لا طلبات إضافاتٍ للملحق."));
}
$out = R.l();
L1: for (const [, v1] of R.each($orders)) {
$o = v1;
if (!R.same(R.int(R.prop($o, "business_id")), R.int(R.prop($business, "id")))) {
$out = R.put($out, [R.NEXT], R.cp(F.__("طلبٌ لشركةٍ أخرى.")));
} else if (!F.in_array(R.prop($o, "status"), R.l("requested", "invoiced"), true)) {
$out = R.put($out, [R.NEXT], R.cp(F.__("الطلب :n ليس بانتظار الاعتماد أو السداد.", R.m(["n", R.prop($o, "id")]))));
}
}
$ids = R.call(R.call(R.call(R.call((await R.call(F.collect($orders), "pluck", ["id"])), "map", [(($i: any): any => R.int($i))]), "sort", []), "values", []), "all", []);
$covered = (await R.call((await R.call(R.call(R.call(PlatformDocument.query().where("client_business_id", R.prop($business, "id")), "where", ["kind", PlatformDocument.KIND_ADDENDUM]), "where", ["status", "<>", PlatformDocument.CANCELLED]), "get", [])), "first", [(($d: any): any => (!R.same(F.array_intersect($ids, R.arr(R.prop($d, "order_ids"))), R.l()) && !R.same(R.call(R.call(R.call(R.call(F.collect(R.arr(R.prop($d, "order_ids"))), "map", [(($i: any): any => R.int($i))]), "sort", []), "values", []), "all", []), $ids)))]));
if (R.t($covered)) {
$out = R.put($out, [R.NEXT], R.cp(F.__("بعض هذه الطلبات في ملحقٍ قائم: :n.", R.m(["n", R.prop($covered, "number")]))));
}
$lang = (await UnifiedAgreement.addendumLanguage($business));
$codes = (await UnifiedAgreement.withTerms(F.array_map((($c: any): any => R.s($c)), (await UnifiedAgreement.orderCodes($orders)))));
return R.m(R.spread($out), R.spread((await UnifiedAgreement.termsBlockers(F.array_values(F.array_diff($codes, R.l(UnifiedAgreement.GENERAL))), $lang))));
  }

  static async addendumLanguage($business: any): Promise<any> {

return (R.prop((await UnifiedAgreement.parentAgreement($business)), "language") ?? (await SignupDocuments.language()));
  }

  static async addendumOf($invoice: any): Promise<any> {
let $doc: any, $ids: any; 
$doc = (await R.call(R.call(R.call(R.call(PlatformDocument.query().where("invoice_id", R.prop($invoice, "id")), "where", ["kind", PlatformDocument.KIND_ADDENDUM]), "where", ["status", "<>", PlatformDocument.CANCELLED]), "latest", ["id"]), "first", []));
if (($doc != null)) {
return $doc;
}
$ids = R.call(R.call(R.call((await R.call((await UnifiedAgreement.newOrders($invoice)), "pluck", ["id"])), "sort", []), "values", []), "all", []);
return (R.same($ids, R.l()) ? null : (await R.call((await R.call(R.call(R.call(R.call(PlatformDocument.query().where("client_business_id", R.prop($invoice, "business_id")), "where", ["kind", PlatformDocument.KIND_ADDENDUM]), "where", ["status", "<>", PlatformDocument.CANCELLED]), "latest", ["id"]), "get", [])), "first", [(($d: any): any => R.same(R.call(R.call(R.call(R.call(F.collect(R.arr(R.prop($d, "order_ids"))), "map", [(($i: any): any => R.int($i))]), "sort", []), "values", []), "all", []), $ids))])));
  }

  static async addendumStale($doc: any): Promise<any> {
let $invoice: any, $ids: any, $orders: any; 
if (R.t(R.prop($doc, "invoice_id"))) {
$invoice = (await Invoice.query().find(R.prop($doc, "invoice_id")));
if ((($invoice == null) || R.same(R.prop($invoice, "status"), Billing.CANCELLED))) {
return true;
}
}
$ids = F.array_map("intval", R.arr(R.prop($doc, "order_ids")));
if (R.same($ids, R.l())) {
return (((R.prop($doc, "invoice_id") != null) && (R.prop($doc, "source_hash") != null)) && !R.t(F.hash_equals(R.s(R.prop($doc, "source_hash")), UnifiedAgreement.invoiceHash((await Invoice.query().find(R.prop($doc, "invoice_id")))))));
}
$orders = (await R.call(R.call(AddonOrder.query().whereIn("id", $ids), "orderBy", ["id"]), "get", []));
return ((!R.same((await R.call($orders, "count", [])), F.count($ids)) || R.t(R.call($orders, "contains", [(($o: any): any => (R.prop($o, "status") === "cancelled"))]))) || ((R.prop($doc, "source_hash") != null) && !R.t(F.hash_equals(R.s(R.prop($doc, "source_hash")), UnifiedAgreement.ordersHash(R.call($orders, "all", []))))));
  }

  static async assertInvoiceSigned($invoice: any): Promise<any> {
let $doc: any, $orders: any, $expected: any; 
if ((!R.t((await UnifiedAgreement.required())) || !R.t((await UnifiedAgreement.consentNeeded($invoice))))) {
return null;
}
$doc = (await UnifiedAgreement.addendumOf($invoice));
$orders = R.call((await UnifiedAgreement.newOrders($invoice)), "all", []);
$expected = (!R.same($orders, R.l()) ? UnifiedAgreement.ordersHash($orders) : UnifiedAgreement.invoiceHash($invoice));
if (((((!R.t($doc) || !R.same(R.prop($doc, "status"), PlatformDocument.SIGNED)) || !R.t((await PlatformDocuments.intact($doc)))) || (R.prop($doc, "source_hash") == null)) || !R.t(F.hash_equals(R.s(R.prop($doc, "source_hash")), $expected)))) {
R.raise(new DomainException(F.__("لا يُسجَّل سدادُ الفاتورة :n قبل أن يوقّع العميلُ ملحقَ الاتفاقية المطابق لها — الخدماتُ الجديدة لا تُفعَّل بلا توقيعٍ وسداد.", R.m(["n", R.prop($invoice, "number")]))));
}
if (!R.same(R.int(R.prop($invoice, "agreement_document_id")), R.int(R.prop($doc, "id")))) {
(await UnifiedAgreement.linkInvoice($invoice, $doc));
}
  }

  static async assertSigned($request: any, $doc: any): Promise<any> {
let $signed: any; void $request; 
if ((!R.t((await UnifiedAgreement.required())) || (R.num(R.prop($doc, "total")) <= 0))) {
return null;
}
$signed = (await R.call(R.call(R.call(PlatformDocument.query().where("signup_document_id", R.prop($doc, "id")), "where", ["kind", PlatformDocument.KIND_AGREEMENT]), "where", ["status", PlatformDocument.SIGNED]), "first", []));
if ((((!R.t($signed) || !R.t((await PlatformDocuments.intact($signed)))) || (R.prop($signed, "source_hash") == null)) || !R.t(F.hash_equals(R.s(R.prop($signed, "source_hash")), R.s(R.prop($doc, "snapshot_hash")))))) {
R.raise(ValidationException.withMessages(R.m(["agreement", F.__("لا تُنشأ الشركةُ قبل أن يوقّع العميلُ اتفاقية الاشتراك والخدمات المطابقة للوثيقة المعتمدة.")])));
}
  }

  static async blockers($doc: any): Promise<any> {
let $out: any, $request: any, $lang: any; 
$out = R.l();
$request = (await R.prop($doc, "request"));
if (((!R.t(R.prop($doc, "is_current")) || (R.prop($doc, "status") !== "issued")) || (R.t($request) && (R.prop($request, "document_status") !== "issued")))) {
$out = R.put($out, [R.NEXT], R.cp(F.__("الوثيقة المبدئية ليست الحالية المطابقة للاتفاق — أصدر نسخةً محدَّثةً أوّلًا.")));
}
$lang = SignupDocuments.languageOf($doc);
return R.m(R.spread($out), R.spread((await UnifiedAgreement.termsBlockers((await UnifiedAgreement.services(R.arr(R.prop($doc, "snapshot")))), $lang))));
  }

  static async cancelIfSuperseded($doc: any): Promise<any> {

if (!R.t((await UnifiedAgreement.superseded($doc)))) {
return false;
}
(await R.call(R.call(PlatformDocument.query().whereKey(R.prop($doc, "id")), "where", ["status", PlatformDocument.SENT]), "update", [R.m(["status", PlatformDocument.CANCELLED], ["cancelled_at", F.now()], ["cancel_reason", "superseded"], ["updated_at", F.now()])]));
(await R.call($doc, "refresh", []));
return R.same(R.prop($doc, "status"), PlatformDocument.CANCELLED);
  }

  static async compose($doc: any): Promise<any> {
let $snap: any, $lang: any; 
$snap = R.arr(R.prop($doc, "snapshot"));
$lang = SignupDocuments.languageOf($doc);
return (await UnifiedAgreement.inLanguage($lang, (async () => { let $q: any, $sections: any, $code: any, $t: any; $q = R.arr((R.at($snap, "quote") ?? R.l()));
$sections = R.l(UnifiedAgreement.providerSection(R.arr((R.at($snap, "provider") ?? R.l()))), UnifiedAgreement.customerSection(R.arr((R.at($snap, "customer") ?? R.l()))), UnifiedAgreement.planSection($q), UnifiedAgreement.limitsSection($q), UnifiedAgreement.featuresSection($q), UnifiedAgreement.financialSection($q), UnifiedAgreement.renewalSection($q));
L2: for (const [, v2] of R.each((await UnifiedAgreement.services($snap)))) {
$code = v2;
if (R.t(($t = (await UnifiedAgreement.template($code))))) {
$sections = R.put($sections, [R.NEXT], R.cp(UnifiedAgreement.termsSection($t, $lang)));
}
}
$sections = R.put($sections, [R.NEXT], R.m(["key", "acknowledgement"], ["type", "text"], ["title", F.__("إقرار العميل")], ["text", (await UnifiedAgreement.consent($lang))]));
return F.array_values(F.array_filter(R.cp($sections))); })));
  }

  static async consent($lang: any): Promise<any> {
$lang = R.s($lang); 
return (await UnifiedAgreement.inLanguage((($lang === "en") ? "en" : "ar"), ((): any => F.__("أقرّ بأنني مخوَّلٌ بالتوقيع عن الشركة، وأنني قرأت هذه الاتفاقية كاملةً — الباقة والخدمات والأسعار والمدّة وكلّ الشروط — وأوافق عليها، وأن رسم توقيعي هنا وضغطي «إرسال التوقيع» توقيعٌ مني على هذه الاتفاقية."))));
  }

  static async consentNeeded($invoice: any): Promise<any> {
let $sub: any, $previous: any; 
if ((R.t(R.prop($invoice, "signup_document_id")) || (R.num(R.prop($invoice, "amount")) <= 0))) {
return false;
}
if (R.same(R.prop($invoice, "kind"), Billing.KIND_ADDON)) {
return R.call((await UnifiedAgreement.newOrders($invoice)), "isNotEmpty", []);
}
if (!R.same((R.prop($invoice, "kind") ?? Billing.KIND_SUBSCRIPTION), Billing.KIND_SUBSCRIPTION)) {
return false;
}
$sub = (await R.call(Subscription.query().where("invoice_id", R.prop($invoice, "id")), "first", []));
if (($sub == null)) {
return false;
}
if ((R.prop($sub, "from_plan_id") != null)) {
return true;
}
$previous = (await R.call(R.call(R.call(R.call(R.call(R.call(Subscription.query().where("business_id", R.prop($sub, "business_id")), "where", ["id", "<", R.prop($sub, "id")]), "where", ["plan_id", R.prop($sub, "plan_id")]), "where", ["cycle", R.prop($sub, "cycle")]), "where", ["payment_status", "مدفوع"]), "latest", ["id"]), "first", []));
return (($previous != null) && (F.abs((R.num(R.prop($previous, "amount")) - R.num(R.prop($sub, "amount")))) > 0.0005));
  }

  static customerSection($c: any): any {

return UnifiedAgreement.kv("customer", F.__("الطرف الثاني · العميل والموقّع المخوَّل"), R.l(R.l(F.__("اسم الشركة"), (R.at($c, "company") ?? null)), R.l(F.__("نوع النشاط"), (R.at($c, "type") ?? null)), R.l(F.__("المدينة"), (R.at($c, "city") ?? null)), R.l(F.__("العنوان"), (R.at($c, "address") ?? null)), R.l(F.__("المالك / الموقّع المخوَّل"), (R.at($c, "owner") ?? null)), R.l(F.__("الهاتف"), (R.at($c, "phone") ?? null)), R.l(F.__("البريد الإلكتروني"), (R.at($c, "email") ?? null))));
  }

  static featuresSection($q: any): any {
let $src: any, $rows: any, $seen: any, $f: any, $k: any; 
$src = R.m(["plan", F.__("ضمن الباقة")], ["custom", F.__("اتفاق مخصّص")], ["addon", F.__("إضافة مدفوعة")]);
$rows = R.l();
$seen = R.l();
L3: for (const [, v3] of R.each(R.arr((R.at($q, "features") ?? R.l())))) {
$f = v3;
$k = ((R.s((R.at($f, "key") ?? "")) + "|") + R.s((R.at($f, "label") ?? "")));
if ((R.at($seen, $k) != null)) {
continue L3;
}
$seen = R.put($seen, [$k], true);
$rows = R.put($rows, [R.NEXT], R.l(R.s((R.at($f, "label") ?? (R.at($f, "key") ?? ""))), (R.at($src, (R.at($f, "source") ?? "")) ?? R.s((R.at($f, "source") ?? "")))));
}
return UnifiedAgreement.kv("features", F.__("المزايا والخدمات المشمولة"), R.cp($rows));
  }

  static financialSection($q: any): any {
let $rows: any, $l: any, $foot: any, $hasDiscount: any, $tax: any; 
$rows = R.l();
L4: for (const [, v4] of R.each(R.arr((R.at($q, "lines") ?? R.l())))) {
$l = v4;
$rows = R.put($rows, [R.NEXT], R.l(R.s((R.at($l, "name") ?? "")), R.s((R.at($l, "quantity") ?? 1)), UnifiedAgreement.money((R.at($l, "unit") ?? 0)), UnifiedAgreement.money((R.at($l, "total") ?? 0))));
}
$foot = R.l();
$hasDiscount = (R.num((R.at(R.at($q, "discount"), "amount") ?? 0)) > 0);
$tax = R.arr((R.at($q, "tax") ?? R.l()));
if ((R.t($hasDiscount) || !!R.t(R.at($tax, "applicable")))) {
$foot = R.put($foot, [R.NEXT], R.l(F.__("المجموع"), UnifiedAgreement.money((R.at($q, "subtotal") ?? 0))));
}
if (!!R.t(R.at($tax, "applicable"))) {
$foot = R.put($foot, [R.NEXT], R.l((((R.s(F.__("الضريبة")) + " (") + R.s((R.at($tax, "rate") ?? 0))) + "%)"), UnifiedAgreement.money((R.at($tax, "amount") ?? 0))));
}
$foot = R.put($foot, [R.NEXT], R.l(F.__("الإجمالي المستحق"), UnifiedAgreement.money((R.at($q, "total") ?? 0))));
return R.m(["key", "financial"], ["type", "table"], ["title", F.__("الملخّص المالي")], ["head", R.l(F.__("البند"), F.__("الكمية"), F.__("سعر الوحدة"), F.__("الإجمالي"))], ["rows", R.cp($rows)], ["foot", R.cp($foot)], ["figures", R.m(["lines", F.array_map((($l: any): any => R.m(["name", (R.at($l, "name") ?? null)], ["quantity", (R.at($l, "quantity") ?? null)], ["unit", (R.at($l, "unit") ?? null)], ["total", (R.at($l, "total") ?? null)])), R.arr((R.at($q, "lines") ?? R.l())))], ["subtotal", (R.at($q, "subtotal") ?? null)], ["discount", (R.at($q, "discount") ?? null)], ["tax", (R.at($q, "tax") ?? null)], ["total", (R.at($q, "total") ?? null)], ["renewal", (R.at($q, "renewal") ?? null)], ["setup", (R.at(R.at($q, "renewal_breakdown"), "one_time") ?? null)])]);
  }

  static flatTerms($sections: any): any {
let $out: any, $s: any, $i: any; 
$out = R.l();
L5: for (const [, v5] of R.each($sections)) {
$s = v5;
if (((R.at($s, "type") ?? null) === "terms")) {
L6: for (const [, v6] of R.each(R.at($s, "items"))) {
$i = v6;
$out = R.put($out, [R.NEXT], R.cp($i));
}
}
}
return $out;
  }

  static async forRequest($request: any): Promise<any> {
let $doc: any, $current: any, $base: any, $signed: any; 
$doc = (await R.call(R.call(R.call(R.call(PlatformDocument.query().where("signup_request_id", R.prop($request, "id")), "where", ["kind", PlatformDocument.KIND_AGREEMENT]), "where", ["status", "<>", PlatformDocument.CANCELLED]), "latest", ["id"]), "first", []));
$current = (await R.call($request, "currentDocument", []));
$base = R.m(["exists", false], ["required", (await UnifiedAgreement.required())], ["source_matches", false], ["sign_url", null]);
if (!R.t($doc)) {
return R.add($base, R.m(["id", null], ["number", null], ["status", "none"], ["signed_at", null], ["signer_name", null], ["signer_role", null], ["intact", null], ["pdf_url", null], ["show_url", null]));
}
$signed = R.same(R.prop($doc, "status"), PlatformDocument.SIGNED);
return R.m(["exists", true], ["required", (await UnifiedAgreement.required())], ["id", R.prop($doc, "id")], ["number", R.prop($doc, "number")], ["status", R.call($doc, "state", [])], ["signed_at", R.call(R.prop($doc, "signed_at"), "toIso8601String", [], true)], ["signer_name", (R.t($signed) ? (R.at(R.prop($doc, "client"), "name") ?? null) : null)], ["signer_role", (R.t($signed) ? R.prop($doc, "signer_role") : null)], ["intact", (R.t($signed) ? (await PlatformDocuments.intact($doc)) : null)], ["source_matches", ((($current != null) && (R.prop($doc, "source_hash") != null)) && R.t(F.hash_equals(R.prop($doc, "source_hash"), R.s(R.prop($current, "snapshot_hash")))))], ["sign_url", null], ["pdf_url", F.route("super-admin.documents.pdf", R.prop($doc, "id"))], ["show_url", F.route("super-admin.documents.show", R.prop($doc, "id"))], ["expires_at", R.call(R.prop($doc, "expires_at"), "toIso8601String", [], true)]);
  }

  static async inLanguage($lang: any, $fn: any): Promise<any> {
let $was: any; $lang = R.s($lang); 
$was = R.call(F.app(), "getLocale", []);
R.call(F.app(), "setLocale", [(($lang === "en") ? "en" : "ar")]);
try {
return (await R.fn($fn)());
} finally {
R.call(F.app(), "setLocale", [$was]);
}
  }

  static async invoiceAddendum($invoice: any, $by: any): Promise<any> {
let $business: any, $orders: any, $doc: any, $out: any; 
$business = (await Business.query().findOrFail(R.prop($invoice, "business_id")));
$orders = R.call((await UnifiedAgreement.newOrders($invoice)), "all", []);
if (!R.same($orders, R.l())) {
if ((!R.t((await UnifiedAgreement.consentNeeded($invoice))) || R.same(R.prop($invoice, "status"), Billing.CANCELLED))) {
R.raise(ValidationException.withMessages(R.m(["agreement", (await UnifiedAgreement.invoiceAddendumBlockers($invoice))])));
}
$doc = (await UnifiedAgreement.addendum($business, $orders, $by));
(await UnifiedAgreement.linkInvoice($invoice, $doc));
return $doc;
}
$out = (await Contention.attempt((async () => { let $live: any, $blockers: any; (await R.call(R.call(Business.query().whereKey(R.prop($business, "id")), "lockForUpdate", []), "firstOrFail", []));
$live = (await UnifiedAgreement.addendumOf($invoice));
if ((R.t($live) && !R.t((await UnifiedAgreement.cancelIfSuperseded($live))))) {
return $live;
}
if (R.t(($blockers = (await UnifiedAgreement.invoiceAddendumBlockers($invoice))))) {
R.raise(ValidationException.withMessages(R.m(["agreement", $blockers])));
}
return (await UnifiedAgreement.issuePlanChange($invoice, $business, $by)); })));
return ($out ?? R.raise(new DomainException(F.__("تعذّر إصدار الملحق — أعد المحاولة."))));
  }

  static async invoiceAddendumBlockers($invoice: any): Promise<any> {
let $business: any, $orders: any; 
if (!R.t((await UnifiedAgreement.consentNeeded($invoice)))) {
return R.l(F.__("هذه الفاتورة لا تحتاج ملحقًا: لا خدمةَ جديدةً فيها ولا تغييرَ في الباقة أو السعر."));
}
if (R.same(R.prop($invoice, "status"), Billing.CANCELLED)) {
return R.l(F.__("الفاتورة ملغاة."));
}
$business = (await Business.query().findOrFail(R.prop($invoice, "business_id")));
$orders = R.call((await UnifiedAgreement.newOrders($invoice)), "all", []);
if (!R.same($orders, R.l())) {
return (await UnifiedAgreement.addendumBlockers($business, $orders));
}
return (await UnifiedAgreement.termsBlockers((await UnifiedAgreement.planChangeCodes($invoice)), (await UnifiedAgreement.addendumLanguage($business))));
  }

  static invoiceHash($invoice: any): any {

return (($invoice == null) ? "" : F.hash("sha256", F.json_encode(R.l(R.prop($invoice, "id"), R.s(R.prop($invoice, "amount")), R.int(R.prop($invoice, "plan_id")), R.arr((R.at(R.at(R.prop($invoice, "paper"), "quote"), "lines") ?? R.l())), (R.at(R.at(R.prop($invoice, "paper"), "quote"), "cycle") ?? null)))));
  }

  static async issue($doc: any, $by: any, $signatory: any = R.l()): Promise<any> {
let $out: any, $attempt: any; 
$out = null;
L7: for (($attempt = 0); ((R.cmp($attempt, 3) < 0) && ($out == null)); (($attempt = R.num($attempt) + 1) - 1)) {
$out = (await Contention.attempt((async () => (await UnifiedAgreement.issueUnderLock(R.int(R.prop($doc, "signup_request_id")), R.int(R.prop($doc, "id")), $by, $signatory)))));
$out ??= (await UnifiedAgreement.live(R.int(R.prop($doc, "id"))));
}
if (($out == null)) {
R.raise(new DomainException(F.__("تعذّر إصدار الاتفاقية — أعد المحاولة.")));
}
return $out;
  }

  static async issueAddendum($business: any, $orders: any, $by: any): Promise<any> {
let $parent: any, $lang: any, $codes: any, $sections: any, _t1: any, $provider: any, _t2: any, $doc: any, $token: any, $invoiceIds: any, $invoice: any; 
$parent = (await UnifiedAgreement.parentAgreement($business));
$lang = (await UnifiedAgreement.addendumLanguage($business));
$codes = F.array_values(F.array_diff((await UnifiedAgreement.withTerms((await UnifiedAgreement.orderCodes($orders)))), R.l(UnifiedAgreement.GENERAL)));
$sections = R.cp((await UnifiedAgreement.inLanguage($lang, (async () => { let $rows: any, $sum: any, $o: any, _t1c1: any, $sections: any, $code: any, $t: any; $rows = R.l();
$sum = 0;
L8: for (const [, v8] of R.each($orders)) {
$o = v8;
$rows = R.put($rows, [R.NEXT], R.l(R.s((($lang === "en") ? (R.t(_t1c1 = R.prop((await R.prop($o, "addon")), "name_en")) ? _t1c1 : R.prop((await R.prop($o, "addon")), "name")) : R.prop((await R.prop($o, "addon")), "name"))), R.s(R.prop($o, "quantity")), UnifiedAgreement.money(R.prop($o, "unit_price")), UnifiedAgreement.money(R.prop($o, "amount")), F.__(Catalog.cycleLabel(R.prop($o, "cycle")))));
$sum = R.add($sum, R.num(R.prop($o, "amount")));
}
$sections = R.cp(F.array_filter(R.l(UnifiedAgreement.kv("original", F.__("الاتفاقية الأصلية"), R.l(R.l(F.__("رقم الاتفاقية الأصلية"), (R.prop($parent, "number") ?? F.__("لا اتفاقية موقّعة مسجّلة لهذه الشركة"))), R.l(F.__("اسم الشركة"), R.prop($business, "name")))), R.m(["key", "services"], ["type", "table"], ["title", F.__("الخدمات الجديدة والأسعار")], ["head", R.l(F.__("الخدمة"), F.__("الكمية"), F.__("سعر الوحدة"), F.__("الإجمالي"), F.__("الدورة"))], ["rows", R.cp($rows)], ["foot", R.l(R.l(F.__("الإجمالي المستحق"), UnifiedAgreement.money(R.cp($sum))))], ["figures", R.m(["total", F.number_format(R.cp($sum), 3, ".", "")], ["orders", F.array_map((($o: any): any => R.m(["id", R.prop($o, "id")], ["unit", R.s(R.prop($o, "unit_price"))], ["amount", R.s(R.prop($o, "amount"))], ["cycle", R.prop($o, "cycle")], ["quantity", R.int(R.prop($o, "quantity"))])), $orders)])]), UnifiedAgreement.kv("effect", F.__("الأثر على التجديد"), R.l(R.l(F.__("التفعيل"), F.__("تُفعَّل الخدمات الجديدة عند سداد فاتورتها فقط — لا يفعّلها التوقيع")), R.l(F.__("التجديد"), F.__("تتجدّد كل إضافةٍ بسعرها المبيَّن مع دورتها، ولا يتجدّد شيءٌ تلقائيًّا دون سداد")), R.l(F.__("الخصومات ورسوم التأسيس"), F.__("لا خصمَ ولا رسومَ تأسيسٍ في هذا الملحق غيرُ المبيَّن في الجدول")))))));
L9: for (const [, v9] of R.each($codes)) {
$code = v9;
if (R.t(($t = (await UnifiedAgreement.template($code))))) {
$sections = R.put($sections, [R.NEXT], R.cp(UnifiedAgreement.termsSection($t, $lang)));
}
}
$sections = R.put($sections, [R.NEXT], R.m(["key", "acknowledgement"], ["type", "text"], ["title", F.__("إقرار العميل")], ["text", (await UnifiedAgreement.consent($lang))]));
return F.array_values(R.cp($sections)); }))));
$provider = (R.t(_t1 = R.prop($parent, "provider")) ? _t1 : (await PlatformDocuments.provider()));
(_t2 = (await PlatformDocuments.issueComposed($by, R.m(["kind", PlatformDocument.KIND_ADDENDUM], ["title", (await UnifiedAgreement.inLanguage("ar", ((): any => F.__("ملحق اتفاقية اشتراك وخدمات"))))], ["title_en", "Addendum to the Subscription & Services Agreement"], ["language", $lang], ["composed", R.cp($sections)], ["terms", UnifiedAgreement.flatTerms(R.cp($sections))], ["provider", $provider], ["client", R.add((R.prop($parent, "client") ?? R.l()), R.m(["name", R.s(R.prop($business, "owner_name"))], ["biz", R.s(R.prop($business, "name"))], ["phone", R.s(R.prop($business, "phone"))], ["email", R.s(R.prop($business, "email"))]))], ["terms_versions", (await UnifiedAgreement.termsVersions($codes))], ["source_hash", UnifiedAgreement.ordersHash($orders)], ["parent_document_id", R.prop($parent, "id")], ["client_business_id", R.prop($business, "id")], ["signup_request_id", R.prop($parent, "signup_request_id")], ["order_ids", R.call(R.call(R.call(R.call((await R.call(F.collect($orders), "pluck", ["id"])), "map", [(($i: any): any => R.int($i))]), "sort", []), "values", []), "all", [])], ["amount", F.number_format((await R.call(F.collect($orders), "sum", [(($o: any): any => R.num(R.prop($o, "amount")))])), 3, ".", "")], ["amount_label", (await UnifiedAgreement.inLanguage($lang, ((): any => F.__("الإجمالي المستحق"))))]))), $doc = R.at(_t2, 0), $token = R.at(_t2, 1), _t2);
R.setProp($doc, "plainToken", $token);
$invoiceIds = R.call(R.call((await R.call(F.collect($orders), "pluck", ["invoice_id"])), "filter", []), "unique", []);
if (((((await R.call($invoiceIds, "count", [])) === 1) && R.t(($invoice = (await Invoice.query().find((await R.call($invoiceIds, "first", []))))))) && R.same(R.call(R.call(R.call((await R.call((await UnifiedAgreement.newOrders($invoice)), "pluck", ["id"])), "sort", []), "values", []), "all", []), R.call(R.call(R.call((await R.call(F.collect($orders), "pluck", ["id"])), "sort", []), "values", []), "all", [])))) {
(await UnifiedAgreement.linkInvoice($invoice, $doc));
}
return $doc;
  }

  static async issuePlanChange($invoice: any, $business: any, $by: any): Promise<any> {
let $parent: any, $lang: any, $codes: any, $lines: any, $cycle: any, $sections: any, _t1: any, _t2: any, $doc: any, $token: any; 
$parent = (await UnifiedAgreement.parentAgreement($business));
$lang = (await UnifiedAgreement.addendumLanguage($business));
$codes = (await UnifiedAgreement.planChangeCodes($invoice));
$lines = R.arr((R.at(R.at(R.prop($invoice, "paper"), "quote"), "lines") ?? R.l()));
$cycle = (R.at(R.at(R.prop($invoice, "paper"), "quote"), "cycle") ?? (await R.call(Subscription.query().where("invoice_id", R.prop($invoice, "id")), "value", ["cycle"])));
$sections = R.cp((await UnifiedAgreement.inLanguage($lang, (async () => { let $rows: any, $l: any, $sections: any, $code: any, $t: any; $rows = R.l();
L10: for (const [, v10] of R.each($lines)) {
$l = v10;
$rows = R.put($rows, [R.NEXT], R.l(R.s((R.at($l, "name") ?? "")), R.s((R.at($l, "quantity") ?? 1)), UnifiedAgreement.money((R.at($l, "unit") ?? 0)), UnifiedAgreement.money((R.at($l, "total") ?? 0)), F.__(Catalog.cycleLabel($cycle))));
}
if (R.same($rows, R.l())) {
$rows = R.put($rows, [R.NEXT], R.l(R.s((await R.prop($invoice, "note"))), "1", UnifiedAgreement.money(R.prop($invoice, "amount")), UnifiedAgreement.money(R.prop($invoice, "amount")), F.__(Catalog.cycleLabel($cycle))));
}
$sections = R.cp(F.array_filter(R.l(UnifiedAgreement.kv("original", F.__("الاتفاقية الأصلية"), R.l(R.l(F.__("رقم الاتفاقية الأصلية"), (R.prop($parent, "number") ?? F.__("لا اتفاقية موقّعة مسجّلة لهذه الشركة"))), R.l(F.__("اسم الشركة"), R.prop($business, "name")), R.l(F.__("رقم الفاتورة"), R.prop($invoice, "number")))), R.m(["key", "services"], ["type", "table"], ["title", F.__("التغيير في الباقة والأسعار")], ["head", R.l(F.__("البند"), F.__("الكمية"), F.__("سعر الوحدة"), F.__("الإجمالي"), F.__("الدورة"))], ["rows", R.cp($rows)], ["foot", R.l(R.l(F.__("الإجمالي المستحق"), UnifiedAgreement.money(R.prop($invoice, "amount"))))], ["figures", R.m(["total", F.number_format(R.num(R.prop($invoice, "amount")), 3, ".", "")], ["invoice", R.prop($invoice, "number")])]), UnifiedAgreement.kv("effect", F.__("الأثر على التجديد"), R.l(R.l(F.__("السريان"), F.__("يسري التغيير عند سداد فاتورته فقط — لا يفعّله التوقيع")), R.l(F.__("التجديد"), F.__("يتجدّد الاشتراك بالسعر المبيَّن هنا مع دورته، ولا يتجدّد شيءٌ تلقائيًّا دون سداد")))))));
L11: for (const [, v11] of R.each($codes)) {
$code = v11;
if (R.t(($t = (await UnifiedAgreement.template($code))))) {
$sections = R.put($sections, [R.NEXT], R.cp(UnifiedAgreement.termsSection($t, $lang)));
}
}
$sections = R.put($sections, [R.NEXT], R.m(["key", "acknowledgement"], ["type", "text"], ["title", F.__("إقرار العميل")], ["text", (await UnifiedAgreement.consent($lang))]));
return F.array_values(R.cp($sections)); }))));
(_t1 = (await PlatformDocuments.issueComposed($by, R.m(["kind", PlatformDocument.KIND_ADDENDUM], ["title", (await UnifiedAgreement.inLanguage("ar", ((): any => F.__("ملحق اتفاقية اشتراك وخدمات"))))], ["title_en", "Addendum to the Subscription & Services Agreement"], ["language", $lang], ["composed", R.cp($sections)], ["terms", UnifiedAgreement.flatTerms(R.cp($sections))], ["provider", (R.t(_t2 = R.prop($parent, "provider")) ? _t2 : (await PlatformDocuments.provider()))], ["client", R.add((R.prop($parent, "client") ?? R.l()), R.m(["name", R.s(R.prop($business, "owner_name"))], ["biz", R.s(R.prop($business, "name"))], ["phone", R.s(R.prop($business, "phone"))], ["email", R.s(R.prop($business, "email"))]))], ["terms_versions", (await UnifiedAgreement.termsVersions($codes))], ["source_hash", UnifiedAgreement.invoiceHash($invoice)], ["parent_document_id", R.prop($parent, "id")], ["client_business_id", R.prop($business, "id")], ["signup_request_id", R.prop($parent, "signup_request_id")], ["amount", F.number_format(R.num(R.prop($invoice, "amount")), 3, ".", "")], ["amount_label", (await UnifiedAgreement.inLanguage($lang, ((): any => F.__("الإجمالي المستحق"))))]))), $doc = R.at(_t1, 0), $token = R.at(_t1, 1), _t1);
R.setProp($doc, "plainToken", $token);
(await UnifiedAgreement.linkInvoice($invoice, $doc));
return $doc;
  }

  static async issueUnderLock($requestId: any, $docId: any, $by: any, $signatory: any): Promise<any> {
let $request: any, $doc: any, $existing: any, $blockers: any, $snap: any, $c: any, $lang: any, $sections: any, $codes: any, _t1: any, _t2: any, _t3: any, _t4: any, $agreement: any, $token: any; $requestId = R.int($requestId); $docId = R.int($docId); 
$request = (await R.call(R.call(SignupRequest.query().whereKey($requestId), "lockForUpdate", []), "firstOrFail", []));
$doc = (await R.call(SignupRequestDocument.query().whereKey($docId), "firstOrFail", []));
if (R.t(($existing = (await UnifiedAgreement.live(R.prop($doc, "id")))))) {
return $existing;
}
if (R.t(($blockers = (await UnifiedAgreement.blockers(R.call($doc, "setRelation", ["request", $request])))))) {
R.raise(ValidationException.withMessages(R.m(["agreement", $blockers])));
}
$snap = R.arr(R.prop($doc, "snapshot"));
$c = R.arr((R.at($snap, "customer") ?? R.l()));
$lang = SignupDocuments.languageOf($doc);
$sections = (await UnifiedAgreement.compose($doc));
$codes = (await UnifiedAgreement.services($snap));
(_t1 = (await PlatformDocuments.issueComposed($by, R.m(["kind", PlatformDocument.KIND_AGREEMENT], ["title", (await UnifiedAgreement.inLanguage("ar", ((): any => F.__("اتفاقية اشتراك وخدمات"))))], ["title_en", "Subscription & Services Agreement"], ["language", $lang], ["composed", $sections], ["terms", UnifiedAgreement.flatTerms($sections)], ["provider", R.add(R.arr((R.at($snap, "provider") ?? R.l())), R.m(["name", ""], ["legal_name", ""], ["trade_name", ""], ["cr", ""], ["address", ""], ["email", ""], ["phone", ""], ["website", ""]))], ["client", R.m(["name", (R.t(_t2 = F.trim(R.s((R.at($signatory, "name") ?? "")))) ? _t2 : R.s((R.at($c, "owner") ?? "")))], ["biz", R.s((R.at($c, "company") ?? ""))], ["phone", R.s((R.t(_t3 = (R.at($signatory, "phone") ?? null)) ? _t3 : (R.at($c, "phone") ?? "")))], ["email", R.s((R.t(_t4 = (R.at($signatory, "email") ?? null)) ? _t4 : (R.at($c, "email") ?? "")))], ["addr", R.s((R.at($c, "address") ?? ""))])], ["terms_versions", (await UnifiedAgreement.termsVersions($codes))], ["source_hash", R.prop($doc, "snapshot_hash")], ["signup_request_id", R.prop($request, "id")], ["signup_document_id", R.prop($doc, "id")], ["amount", (R.at(R.at($snap, "quote"), "total") ?? null)], ["amount_label", (await UnifiedAgreement.inLanguage($lang, ((): any => F.__("الإجمالي المستحق"))))], ["days", (R.num(PlatformDocuments.DEFAULT_DAYS) * 2)]))), $agreement = R.at(_t1, 0), $token = R.at(_t1, 1), _t1);
R.setProp($agreement, "plainToken", $token);
(await Activity.log("created", ((((("ركّب اتفاقيةً موحّدةً " + R.s(R.prop($agreement, "number"))) + " من الوثيقة ") + R.s(R.prop($doc, "number"))) + " — خدمات: ") + F.implode("، ", $codes)), R.m(["business_id", null], ["subject_id", R.prop($request, "id")], ["subject_type", "signup_request"])));
return $agreement;
  }

  static kv($key: any, $title: any, $pairs: any): any {
let $rows: any; $key = R.s($key); $title = R.s($title); 
$rows = F.array_values(F.array_filter($pairs, (($p: any): any => F.filled((R.at($p, 1) ?? null)))));
return (R.same($rows, R.l()) ? null : R.m(["key", $key], ["type", "kv"], ["title", $title], ["rows", $rows]));
  }

  static limitsSection($q: any): any {
let $rows: any, $l: any; 
$rows = R.l();
L12: for (const [, v12] of R.each(R.arr((R.at($q, "limits") ?? R.l())))) {
$l = v12;
$rows = R.put($rows, [R.NEXT], R.l(R.s((R.at($l, "label") ?? "")), (!!R.t(R.at($l, "unlimited")) ? F.__("غير محدود") : R.s((R.at($l, "value") ?? "")))));
}
return UnifiedAgreement.kv("limits", F.__("الحدود"), R.cp($rows));
  }

  static async linkInvoice($invoice: any, $doc: any): Promise<any> {

(await R.call(Invoice.query().whereKey(R.prop($invoice, "id")), "update", [R.m(["agreement_document_id", R.prop($doc, "id")])]));
R.setProp($invoice, "agreement_document_id", R.prop($doc, "id"));
if ((R.prop($doc, "invoice_id") == null)) {
(await R.call(R.call(PlatformDocument.query().whereKey(R.prop($doc, "id")), "whereNull", ["invoice_id"]), "update", [R.m(["invoice_id", R.prop($invoice, "id")])]));
R.call($doc, "setRawAttributes", [R.add(R.m(["invoice_id", R.prop($invoice, "id")]), R.call($doc, "getAttributes", [])), true]);
}
  }

  static async linkToCompany($request: any, $business: any): Promise<any> {

return (await R.call(R.call(PlatformDocument.query().where("signup_request_id", R.prop($request, "id")), "whereNull", ["client_business_id"]), "update", [R.m(["client_business_id", R.prop($business, "id")])]));
  }

  static async live($signupDocumentId: any): Promise<any> {
$signupDocumentId = R.int($signupDocumentId); 
return (await R.call(R.call(R.call(PlatformDocument.query().where("signup_document_id", $signupDocumentId), "where", ["kind", PlatformDocument.KIND_AGREEMENT]), "where", ["status", "<>", PlatformDocument.CANCELLED]), "first", []));
  }

  static money($v: any): any {

return ((F.number_format(R.num($v), 3, ".", "") + " ") + R.s(F.__("ر.ع")));
  }

  static async newOrders($invoice: any): Promise<any> {

return (await R.call(R.call(R.call(R.call(R.call(AddonOrder.query().with("addon"), "where", ["invoice_id", R.prop($invoice, "id")]), "where", ["kind", "new"]), "where", ["status", "<>", "cancelled"]), "orderBy", ["id"]), "get", []));
  }

  static async orderCodes($orders: any): Promise<any> {

return (await F.array_map((async ($o: any) => { let $a: any; $a = (await R.prop($o, "addon"));
return (F.filled(R.prop($a, "capability")) ? R.prop($a, "capability") : R.s(R.prop($a, "code"))); }), $orders));
  }

  static ordersHash($orders: any): any {
$orders = R.cp($orders); 
F.usort($orders, (($a: any, $b: any): any => R.cmp(R.prop($a, "id"), R.prop($b, "id"))));
return F.hash("sha256", F.json_encode(F.array_map((($o: any): any => R.l(R.prop($o, "id"), R.s(R.prop($o, "amount")), R.prop($o, "cycle"), R.int(R.prop($o, "quantity")))), R.cp($orders))));
  }

  static async parentAgreement($business: any): Promise<any> {

return (await R.call(R.call(R.call(R.call(PlatformDocument.query().where("client_business_id", R.prop($business, "id")), "where", ["kind", PlatformDocument.KIND_AGREEMENT]), "where", ["status", PlatformDocument.SIGNED]), "latest", ["id"]), "first", []));
  }

  static async planChangeCodes($invoice: any): Promise<any> {
let $sub: any, $to: any, $from: any, $gained: any; 
$sub = (await R.call(Subscription.query().where("invoice_id", R.prop($invoice, "id")), "first", []));
if ((($sub == null) || (R.prop($sub, "from_plan_id") == null))) {
return R.l();
}
$to = (await Plan.query().find(R.prop($sub, "plan_id")));
$from = (await Plan.query().find(R.prop($sub, "from_plan_id")));
$gained = F.array_filter(Agreement.customizable(), (($k: any): any => { $k = R.s($k); return (R.t(PlanFeatures.allowedBy($to, $k)) && !R.t(PlanFeatures.allowedBy($from, $k))) }));
return F.array_values(F.array_diff((await UnifiedAgreement.withTerms(F.array_values($gained))), R.l(UnifiedAgreement.GENERAL)));
  }

  static planSection($q: any): any {
let $plan: any, $line: any; 
$plan = R.arr((R.at($q, "plan") ?? R.l()));
$line = R.call(F.collect(R.arr((R.at($q, "lines") ?? R.l()))), "firstWhere", ["type", "plan"]);
return UnifiedAgreement.kv("plan", F.__("الباقة"), R.l(R.l(F.__("الباقة"), (R.at($plan, "name") ?? null)), R.l(F.__("دورة الاشتراك"), ((R.at($q, "cycle") != null) ? F.__(Catalog.cycleLabel(R.at($q, "cycle"))) : null)), R.l(F.__("سعر الباقة"), (R.t($line) ? UnifiedAgreement.money(R.at($line, "total")) : null))));
  }

  static async prepareAddendum($invoice: any, $by: any = null): Promise<any> {
let $business: any, $e: any; 
try {
$by ??= R.call(F.auth(), "user", []);
if ((!R.isA($by, "App\\Models\\User") || !R.t((await UnifiedAgreement.consentNeeded($invoice))))) {
return null;
}
$business = (await Business.query().find(R.prop($invoice, "business_id")));
if ((($business == null) || (!R.t((await UnifiedAgreement.required())) && ((await UnifiedAgreement.parentAgreement($business)) == null)))) {
return null;
}
if (!R.same((await UnifiedAgreement.invoiceAddendumBlockers($invoice)), R.l())) {
return null;
}
return (await UnifiedAgreement.invoiceAddendum($invoice, $by));
} catch (err: any) {
R.fatal(err);
{
$e = err;
Log.warning("addendum not prepared", R.m(["invoice", R.prop($invoice, "number")], ["error", R.call($e, "getMessage", [])]));
return null;
}
}
  }

  static providerSection($p: any): any {

return UnifiedAgreement.kv("provider", F.__("الطرف الأول · مزوّد الخدمة"), R.l(R.l(F.__("الاسم القانوني"), (R.at($p, "legal_name") ?? (R.at($p, "name") ?? null))), R.l(F.__("الاسم التجاري للمنصة"), (R.at($p, "trade_name") ?? null)), R.l(F.__("السجل التجاري"), (R.at($p, "cr") ?? null)), R.l(F.__("العنوان"), (R.at($p, "address") ?? null)), R.l(F.__("البريد الإلكتروني"), (R.at($p, "email") ?? null)), R.l(F.__("الهاتف"), (R.at($p, "phone") ?? null))));
  }

  static async reissueLink($agreement: any): Promise<any> {

return F.route("documents.sign", (await PlatformDocuments.reissueToken($agreement)));
  }

  static renewalSection($q: any): any {
let $rb: any, $pairs: any, $a: any, $c: any; 
$rb = (R.at($q, "renewal_breakdown") ?? null);
$pairs = R.l(R.l(F.__("دورة الاشتراك"), ((R.at($q, "cycle") != null) ? F.__(Catalog.cycleLabel(R.at($q, "cycle"))) : null)), R.l(F.__("بداية الاشتراك"), F.__("من تاريخ سداد رسوم الدورة الأولى وتفعيلها — لا يبدأ بالتوقيع وحده")), R.l(F.__("التجديد"), F.__("لا يتجدد الاشتراك تلقائيًّا ولا يُخصم شيءٌ دون سداد؛ يُمدَّد بسداد رسوم الدورة الجديدة")));
if (F.is_array($rb)) {
$pairs = R.put($pairs, [R.NEXT], R.l(F.__("مبلغ التجديد القادم"), UnifiedAgreement.money((R.at($rb, "total") ?? (R.at($q, "renewal") ?? 0)))));
L13: for (const [, v13] of R.each(R.arr((R.at($rb, "addons") ?? R.l())))) {
$a = v13;
$pairs = R.put($pairs, [R.NEXT], R.l(((R.s(F.__("تجديد")) + " ") + R.s((R.at($a, "name") ?? ""))), UnifiedAgreement.money((R.at($a, "amount") ?? 0))));
}
L14: for (const [, v14] of R.each(R.arr((R.at($rb, "custom") ?? R.l())))) {
$c = v14;
$pairs = R.put($pairs, [R.NEXT], R.l(((R.s(F.__("تجديد")) + " ") + R.s((R.at($c, "name") ?? ""))), UnifiedAgreement.money((R.at($c, "amount") ?? 0))));
}
if ((R.num((R.at($rb, "one_time") ?? 0)) > 0)) {
$pairs = R.put($pairs, [R.NEXT], R.l(F.__("رسوم التأسيس (مرّة واحدة)"), UnifiedAgreement.money(R.at($rb, "one_time"))));
}
}
return UnifiedAgreement.kv("term", F.__("المدة والتجديد"), R.cp($pairs));
  }

  static async required(): Promise<any> {

return F.in_array(R.s((await Tenancy.platform(UnifiedAgreement.SETTING, "0"))), R.l("1", "true", "on"), true);
  }

  static async services($snapshot: any): Promise<any> {
let $quote: any, $granted: any, $f: any, $line: any; 
$quote = R.arr((R.at($snapshot, "quote") ?? R.l()));
$granted = R.l();
L15: for (const [, v15] of R.each(R.arr((R.at($quote, "features") ?? R.l())))) {
$f = v15;
if ((F.is_array($f) && F.filled((R.at($f, "key") ?? null)))) {
$granted = R.put($granted, [R.NEXT], R.s(R.at($f, "key")));
}
}
L16: for (const [, v16] of R.each(R.arr((R.at($quote, "lines") ?? R.l())))) {
$line = v16;
if ((F.is_array($line) && ((R.at($line, "type") ?? null) === "addon"))) {
$granted = R.put($granted, [R.NEXT], R.s((F.filled((R.at($line, "capability") ?? null)) ? R.at($line, "capability") : (R.at($line, "code") ?? ""))));
}
}
return (await UnifiedAgreement.withTerms(R.cp($granted)));
  }

  static async supersede($request: any): Promise<any> {
let $current: any, $matches: any, $stale: any, $n: any; 
$request = ((await R.call($request, "fresh", [])) ?? $request);
$current = (await R.call($request, "currentDocument", []));
$matches = ((($current != null) && (R.prop($request, "document_status") === "issued")) && !R.same(R.prop($request, "status"), SignupRequests.CANCELLED));
$stale = (await R.call(R.call(R.call(R.call(PlatformDocument.query().where("signup_request_id", R.prop($request, "id")), "where", ["kind", PlatformDocument.KIND_AGREEMENT]), "where", ["status", PlatformDocument.SENT]), "when", [$matches, (($q: any): any => R.call($q, "where", ["signup_document_id", "<>", R.prop($current, "id")]))]), "pluck", ["id"]));
if (R.t(R.call($stale, "isEmpty", []))) {
return 0;
}
$n = (await R.call(R.call(PlatformDocument.query().whereIn("id", $stale), "where", ["status", PlatformDocument.SENT]), "update", [R.m(["status", PlatformDocument.CANCELLED], ["cancelled_at", F.now()], ["cancel_reason", "superseded"], ["updated_at", F.now()])]));
if ((R.cmp($n, 0) > 0)) {
(await Activity.log("updated", (("أُلغيت الاتفاقية غير الموقّعة لطلب " + R.s(R.prop($request, "company_name"))) + " لتغيّر الوثيقة المبدئية — رابطها لم يعد يعمل"), R.m(["business_id", null], ["subject_id", R.prop($request, "id")], ["subject_type", "signup_request"])));
}
return $n;
  }

  static async supersedeForInvoice($invoice: any, $orderIds: any = null): Promise<any> {
let $ids: any; 
$ids = (await R.call(R.call((await R.call(R.call(R.call(PlatformDocument.query().where("kind", PlatformDocument.KIND_ADDENDUM), "where", ["status", PlatformDocument.SENT]), "where", ["client_business_id", R.prop($invoice, "business_id")]), "get", [])), "filter", [(($d: any): any => (R.same(R.int(R.prop($d, "invoice_id")), R.int(R.prop($invoice, "id"))) || (($orderIds != null) && !R.same(F.array_intersect(F.array_map("intval", R.arr(R.prop($d, "order_ids"))), $orderIds), R.l()))))]), "pluck", ["id"]));
return (R.t(R.call($ids, "isEmpty", [])) ? 0 : (await R.call(R.call(PlatformDocument.query().whereIn("id", $ids), "where", ["status", PlatformDocument.SENT]), "update", [R.m(["status", PlatformDocument.CANCELLED], ["cancelled_at", F.now()], ["cancel_reason", "superseded"], ["updated_at", F.now()])])));
  }

  static async superseded($doc: any): Promise<any> {
let $source: any; 
if (R.same(R.prop($doc, "status"), PlatformDocument.SIGNED)) {
return false;
}
if (R.same(R.prop($doc, "kind"), PlatformDocument.KIND_ADDENDUM)) {
return (await UnifiedAgreement.addendumStale($doc));
}
if ((!R.same(R.prop($doc, "kind"), PlatformDocument.KIND_AGREEMENT) || !R.t(R.prop($doc, "signup_document_id")))) {
return false;
}
$source = (await R.call(SignupRequestDocument.query().with("request"), "find", [R.prop($doc, "signup_document_id")]));
return (((((($source == null) || !R.t(R.prop($source, "is_current"))) || (R.prop($source, "status") !== "issued")) || (R.prop((await R.prop($source, "request")), "document_status") !== "issued")) || R.same(R.prop((await R.prop($source, "request")), "status"), SignupRequests.CANCELLED)) || ((R.prop($doc, "source_hash") != null) && !R.same(R.prop($source, "snapshot_hash"), R.prop($doc, "source_hash"))));
  }

  static async template($code: any): Promise<any> {
$code = R.s($code); 
return (await R.call(R.call(PlatformDocumentTemplate.serviceTerms(), "where", ["service_code", $code]), "first", []));
  }

  static async termsBlockers($codes: any, $lang: any): Promise<any> {
let $out: any, $code: any, $t: any; $lang = R.s($lang); 
$out = R.l();
L17: for (const [, v17] of R.each($codes)) {
$code = v17;
$t = (await UnifiedAgreement.template($code));
if (!R.t($t)) {
$out = R.put($out, [R.NEXT], R.cp(F.__("الخدمة «:c» تلزمها شروطٌ خاصّة ولا قالبَ شروطٍ لها — لا تُصدَر اتفاقيةٌ ملزمة قبل إضافته واعتماده.", R.m(["c", $code]))));
} else if (!R.t(R.call($t, "legallyApproved", []))) {
$out = R.put($out, [R.NEXT], R.cp(F.__("شروط «:t» (:c) غير معتمدةٍ قانونيًّا للإصدار :v — لا تُصدَر اتفاقيةٌ ملزمة.", R.m(["t", R.prop($t, "title")], ["c", $code], ["v", R.prop($t, "version")]))));
} else if ((($lang === "en") && R.same(F.array_filter((R.prop($t, "terms_en") ?? R.l()), (($i: any): any => (F.trim(R.s((R.at($i, "b") ?? ""))) !== ""))), R.l()))) {
$out = R.put($out, [R.NEXT], R.cp(F.__("لا نصَّ إنجليزيًّا لشروط «:t» (:c).", R.m(["t", R.prop($t, "title")], ["c", $code]))));
}
}
return $out;
  }

  static termsSection($t: any, $lang: any): any {
let $items: any, _t1: any; $lang = R.s($lang); 
$items = (($lang === "en") ? (R.prop($t, "terms_en") ?? R.l()) : (R.prop($t, "terms") ?? R.l()));
return R.m(["key", ("terms:" + R.s(R.prop($t, "service_code")))], ["type", "terms"], ["code", R.prop($t, "service_code")], ["title", (($lang === "en") ? (R.t(_t1 = R.prop($t, "title_en")) ? _t1 : R.prop($t, "title")) : R.prop($t, "title"))], ["items", F.array_values(F.array_map((($i: any): any => R.m(["h", R.s((R.at($i, "h") ?? ""))], ["b", R.s((R.at($i, "b") ?? ""))])), $items))]);
  }

  static async termsVersions($codes: any): Promise<any> {
let $out: any, $code: any, $t: any; 
$out = R.l();
L18: for (const [, v18] of R.each($codes)) {
$code = v18;
if (R.t(($t = (await UnifiedAgreement.template($code))))) {
$out = R.put($out, [$code], R.m(["template_id", R.prop($t, "id")], ["version", R.int(R.prop($t, "version"))], ["hash", R.call($t, "contentHash", [])]));
}
}
return $out;
  }

  static async withTerms($codes: any): Promise<any> {
let $known: any, $orphans: any; 
$codes = F.array_values(F.array_unique(F.array_filter($codes, (($c: any): any => (($c !== "") && !R.same($c, UnifiedAgreement.GENERAL))))));
$known = (R.same($codes, R.l()) ? R.l() : R.call((await R.call(R.call(R.call(R.call(PlatformDocumentTemplate.serviceTerms(), "whereIn", ["service_code", $codes]), "orderBy", ["section_sort"]), "orderBy", ["id"]), "pluck", ["service_code"])), "all", []));
$orphans = F.array_values(F.array_diff(F.array_intersect($codes, UnifiedAgreement.SPECIAL_TERMS), $known));
return R.m([R.NEXT, UnifiedAgreement.GENERAL], R.spread(F.array_values($known)), R.spread($orphans));
  }
}
R.register(UnifiedAgreement)

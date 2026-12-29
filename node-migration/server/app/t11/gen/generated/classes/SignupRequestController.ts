// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { SubscriptionAddon } from './SubscriptionAddon.js'
import { SignupRequest } from './SignupRequest.js'
import { SignupRequests } from './SignupRequests.js'
import { SignupRequestDocument } from './SignupRequestDocument.js'
import { SignupDocuments } from './SignupDocuments.js'
import { PlatformAttachmentController } from './PlatformAttachmentController.js'
import { PlanFeatures } from './PlanFeatures.js'
import { Catalog } from './Catalog.js'
import { FeatureDependencies } from './FeatureDependencies.js'
import { Agreement } from './Agreement.js'
import { Modules } from './Modules.js'
import { IntegrationApps } from './IntegrationApps.js'
import { SignupFile } from './SignupFile.js'
import { SignupRequestSend } from './SignupRequestSend.js'
import { PlatformAttachment } from './PlatformAttachment.js'
import { Business } from './Business.js'
import { SignupQuoteWhatsApp } from './SignupQuoteWhatsApp.js'
import { SubscriptionFile } from './SubscriptionFile.js'
import { Search } from './Search.js'
import { SelfSignupsList } from './SelfSignupsList.js'
import { Demo } from './Demo.js'
import { Crm } from './Crm.js'
import { CrmLead } from './CrmLead.js'
import { Pagination } from './Pagination.js'
import { SignupQuote } from './SignupQuote.js'
import { Billing } from './Billing.js'
import { Sectors } from './Sectors.js'
import { Sector } from './Sector.js'
import { R, F, DomainException, StdClass, Inertia, Str, Storage } from '../../runtime/index.js'

export class SignupRequestController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\SignupRequestController"
  static sig: Record<string, string[]> = {"index":["*request"],"wizard":["*request","#id"],"save":["*request","#id"],"quote":["*request"],"issue":["*request","#id"],"approve":["*request","#id"],"payment":["*request","#id"],"cancel":["*request","#id"],"settle":["*request","#id"],"archive":["#id","#docId"],"send":["*request","#id"],"link":["*request","#id"],"createAccount":["*request","#id"],"pdf":["*request","#id","#docId"],"convert":["*request","#id"],"logo":["*request","#id"],"attach":["*request","#id"]}
  static get TABS(): any { return R.once(this, 'TABS', () => R.l("requests", "self", "inquiries")) }
  static get SORTS(): any { return R.once(this, 'SORTS', () => R.l("updated_at", "company_name", "total", "status")) }
  p$sectorNames: any = null
  p$addonNames: any = null

  async addonNames(): Promise<any> {
let _t1: any; 
return ((this.p$addonNames ?? (_t1 = R.call((await SubscriptionAddon.query().pluck("name", "id")), "all", []), R.setProp(this, "addonNames", _t1), _t1)));
  }

  async approve($request: any, $id: any): Promise<any> {
$id = R.int($id); 
return (await this.guard((async () => (await this.detail((await SignupRequests.approve((await SignupRequest.query().findOrFail($id)), R.call($request, "user", []))))))));
  }

  async archive($id: any, $docId: any): Promise<any> {
$id = R.int($id); $docId = R.int($docId); 
return (await this.guard((async () => { let $doc: any, _t1c1: any; $doc = (await R.call(SignupRequestDocument.query().where("signup_request_id", $id), "findOrFail", [$docId]));
$doc = (await SignupDocuments.archive($doc));
if (!R.same(R.prop($doc, "pdf_status"), SignupDocuments.PDF_ARCHIVED)) {
R.raise(new DomainException(F.__("تعذّرت الأرشفة: :e", R.m(["e", (R.t(_t1c1 = R.prop($doc, "pdf_error")) ? _t1c1 : "—")]))));
}
return (await this.detail((await SignupRequest.query().findOrFail($id)))); })));
  }

  async attach($request: any, $id: any): Promise<any> {
let $signup: any; $id = R.int($id); 
$signup = (await SignupRequest.query().findOrFail($id));
(await PlatformAttachmentController.store($request, null, $signup));
return R.call(F.response(), "json", [(await this.detail((await R.call($signup, "fresh", []))))]);
  }

  async cancel($request: any, $id: any): Promise<any> {
let $data: any; $id = R.int($id); 
$data = (await R.call($request, "validate", [R.m(["reason", R.l("required", "string", "min:3", "max:255")])]));
return (await this.guard((async () => (await this.detail((await SignupRequests.cancel((await SignupRequest.query().findOrFail($id)), R.at($data, "reason"), R.call($request, "user", []))))))));
  }

  async catalog(): Promise<any> {

return R.m(["features", R.call(R.call(R.call(F.collect(Agreement.customizable()), "map", [(($k: any): any => R.add(R.m(["key", $k], ["label", F.__((R.at(R.at(PlanFeatures.CAPABILITIES, $k), "label") ?? (R.at(Catalog.CAPABILITIES, $k) ?? $k)))], ["hint", ((R.at(PlanFeatures.CAPABILITIES, $k) != null) ? F.__(R.at(R.at(PlanFeatures.CAPABILITIES, $k), "hint")) : null)], ["enterprise", F.in_array($k, PlanFeatures.ENTERPRISE, true)]), FeatureDependencies.describe($k)))]), "values", []), "all", [])], ["modules", R.call(R.call(R.call(F.collect(Modules.MODULES), "map", [(($m: any, $k: any): any => R.add(R.m(["key", $k], ["label", F.__(R.at($m, "label"))], ["hint", F.__(R.at($m, "hint"))]), FeatureDependencies.describe($k)))]), "values", []), "all", [])], ["core", F.array_map((($l: any): any => F.__($l)), Modules.CORE)], ["limits", R.call(R.call(F.collect(Agreement.LIMIT_KEYS), "map", [(($k: any): any => R.m(["key", $k], ["label", F.__(R.at(R.m(["branches", "الفروع"], ["employees", "المستخدمون"], ["products", "المنتجات"]), $k))]))]), "all", [])], ["addons", R.call((await R.call(R.call(R.call((await R.call(R.call(R.call(R.call(SubscriptionAddon.query().with(R.l("plans:id", "sectors:id")), "where", [(($q: any): any => R.call(R.call(R.call($q, "where", ["for_sale", true]), "orWhere", ["pricing", Catalog.QUOTE]), "orWhere", ["kind", Catalog.KIND_INTEGRATION]))]), "orderBy", ["sort"]), "orderBy", ["id"]), "get", [])), "reject", [(($a: any): any => R.same(R.prop($a, "capability"), Catalog.OWN_NUMBER))]), "values", []), "map", [(async ($a: any) => R.m(["id", R.prop($a, "id")], ["name", R.prop($a, "name")], ["capability", R.prop($a, "capability")], ["pricing", R.prop($a, "pricing")], ["for_sale", R.t(R.prop($a, "for_sale"))], ["needs_price", (!R.t(R.prop($a, "for_sale")) || R.same(R.prop($a, "pricing"), Catalog.QUOTE))], ["kind", R.prop($a, "kind")], ["technical", (await IntegrationApps.technical($a))], ["sellable", (await IntegrationApps.sellable($a))], ["app_status", R.prop($a, "app_status")], ["sector_ids", R.call((await R.call((await R.prop($a, "sectors")), "pluck", ["id"])), "all", [])], ["setup_fee", ((R.prop($a, "setup_fee") != null) ? R.num(R.prop($a, "setup_fee")) : null)], ["description", (await Catalog.describe($a, (R.call(F.app(), "getLocale", []) === "en")))], ["plan_ids", R.call(R.call((await R.call(R.call((await R.prop($a, "plans")), "where", ["pivot.mode", Catalog.ELIGIBLE]), "pluck", ["id"])), "values", []), "all", [])], ["included_plan_ids", R.call(R.call((await R.call(R.call((await R.prop($a, "plans")), "where", ["pivot.mode", Catalog.INCLUDED]), "pluck", ["id"])), "values", []), "all", [])], ["counted", Catalog.counted(R.prop($a, "unit"))], ["prices", (R.same(R.prop($a, "pricing"), Catalog.PAID) ? (await Catalog.prices($a)) : null)]))])), "all", [])]);
  }

  async convert($request: any, $id: any): Promise<any> {
$id = R.int($id); 
return (await this.guard((async () => { let $out: any; $out = (await SignupRequests.convert((await SignupRequest.query().findOrFail($id)), R.call($request, "user", [])));
return R.m(["business_id", R.prop(R.at($out, "business"), "id")], ["invoice", R.prop(R.at($out, "invoice"), "number")], ["redirect", F.route("super-admin.businesses.show", R.prop(R.at($out, "business"), "id"))]); })));
  }

  async createAccount($request: any, $id: any): Promise<any> {
let $data: any; $id = R.int($id); 
$data = (await R.call($request, "validate", [R.m(["login_username", R.l("required", "string", "max:60")], ["login_password", R.l("required", "string", "min:8", "max:200")])]));
return (await this.guard((async () => { let $out: any; $out = (await SignupRequests.create((await SignupRequest.query().findOrFail($id)), R.at($data, "login_username"), R.at($data, "login_password"), R.call($request, "user", [])));
return R.m(["business_id", R.prop(R.at($out, "business"), "id")], ["invoice", R.prop(R.at($out, "invoice"), "number")], ["redirect", F.route("super-admin.businesses.show", R.prop(R.at($out, "business"), "id"))]); })));
  }

  async detail($r: any): Promise<any> {
let $file: any, $doc: any, $logo: any; 
$file = (await SignupFile.request($r, SignupRequestController.routes()));
$doc = R.call(F.collect(R.at($file, "documents")), "firstWhere", ["is_current", true]);
return R.add($file, R.m(["payload", (R.prop($r, "payload") ?? new StdClass())], ["paid_amount", R.prop($r, "paid_amount")], ["document", $doc], ["revisions", R.at($file, "documents")], ["sends", R.call((await R.call(R.call(R.call(SignupRequestSend.query().where("signup_request_id", R.prop($r, "id")), "latest", ["id"]), "limit", [10]), "get", [R.l("kind", "status", "phone", "error", "created_at")])), "all", [])], ["phone_matches", (await SignupRequests.phoneMatches($r))], ["logo", (R.t(($logo = (await R.call(R.call(R.call(PlatformAttachment.query().where("signup_request_id", R.prop($r, "id")), "where", ["kind", SignupRequests.LOGO]), "latest", ["id"]), "first", [])))) ? F.route("super-admin.platform-attachments.show", R.prop($logo, "id")) : null)], ["converts", (R.t(R.prop($r, "converts_business_id")) ? R.m(["id", R.prop($r, "converts_business_id")], ["name", (await R.call(Business.query().whereKey(R.prop($r, "converts_business_id")), "value", ["name"]))]) : null)], ["attachments", (await SignupFile.attachments(PlatformAttachment.query().where("signup_request_id", R.prop($r, "id"))))], ["send_ready", (R.t($doc) ? R.add(R.m(["link", (await SignupQuoteWhatsApp.unavailable((await SignupRequestDocument.query().find(R.at($doc, "id"))), R.prop($r, "phone"), R.at($doc, "url"), "ar", SignupQuoteWhatsApp.LINK))], ["pdf", (await SignupQuoteWhatsApp.unavailable((await SignupRequestDocument.query().find(R.at($doc, "id"))), R.prop($r, "phone"), R.at($doc, "url"), "ar", SignupQuoteWhatsApp.PDF))]), (R.t(R.prop($r, "business_id")) ? R.call((await R.call(F.collect(SignupQuoteWhatsApp.AFTER_PAYMENT), "mapWithKeys", [(async ($k: any) => R.m([$k, (await SignupQuoteWhatsApp.unavailable((await SignupRequestDocument.query().find(R.at($doc, "id"))), R.prop($r, "phone"), R.at($doc, "url"), "ar", $k))]))])), "all", []) : R.l())) : null)], ["subscription_file", (R.t(R.prop($r, "business_id")) ? (await SubscriptionFile.summary((await Business.query().find(R.prop($r, "business_id"))))) : null)]));
  }

  async guard($do: any): Promise<any> {
let $e: any; 
try {
return R.call(F.response(), "json", [(await R.fn($do)())]);
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Validation\\ValidationException")) {
$e = err;
return R.call(F.response(), "json", [R.m(["message", R.call($e, "getMessage", [])], ["errors", R.call($e, "errors", [])]), 422]);
} else if (R.isA(err, "DomainException")) {
$e = err;
return R.call(F.response(), "json", [R.m(["message", R.call($e, "getMessage", [])], ["errors", R.m(["_", R.l(R.call($e, "getMessage", []))])]), 422]);
} else throw err
}
  }

  async index($request: any): Promise<any> {
let $tab: any, $q: any, $search: any, $like: any, $digits: any, $f: any, $v: any, $sort: any, $rows: any; 
$tab = (F.in_array(R.call($request, "query", ["tab"]), SignupRequestController.TABS, true) ? R.call($request, "query", ["tab"]) : "requests");
$q = R.call(SignupRequest.query(), "with", ["plan:id,name", "assignee:id,name"]);
if ((($search = Search.term($request)) !== "")) {
$like = Search.like();
$digits = F.preg_replace("/\\D+/", "", $search);
R.call($q, "where", [(($w: any): any => R.call(R.call(R.call($w, "where", ["company_name", $like, ("" + "%" + R.s($search) + "%")]), "orWhere", ["owner_name", $like, ("" + "%" + R.s($search) + "%")]), "when", [($digits !== ""), (($p: any): any => R.call($p, "orWhere", ["phone", $like, (("%" + R.s($digits)) + "%")]))]))]);
}
L1: for (const [, v1] of R.each(R.l("status", "payment_status", "document_status", "approval_status", "source", "subscription_mode"))) {
$f = v1;
if (R.t(($v = R.call($request, "query", [$f])))) {
R.call($q, "where", [$f, $v]);
}
}
$sort = (F.in_array(R.call($request, "query", ["sort"]), SignupRequestController.SORTS, true) ? R.call($request, "query", ["sort"]) : "updated_at");
R.call(R.call($q, "orderBy", [$sort, ((R.call($request, "query", ["dir"]) === "asc") ? "asc" : "desc")]), "orderByDesc", ["id"]);
$rows = (await R.call(R.call((await R.call($q, "paginate", [20])), "withQueryString", []), "through", [(async ($r: any) => (await this.row($r)))]));
return Inertia.render("Platform/SignupRequests/Index", R.m(["tab", $tab], ["counts", R.m(["requests", (await R.call(SignupRequest.query().whereNotIn("status", R.l(SignupRequests.COMPLETED, SignupRequests.CANCELLED)), "count", []))], ["self", R.at((await SelfSignupsList.stats()), "trialing")], ["inquiries", (await R.call(SignupRequestController.inquiries(), "count", []))])], ["selfSignups", (($tab === "self") ? (await this.selfSignups($request)) : null)], ["inquiries", (($tab === "inquiries") ? (await this.inquiryRows($request)) : null)], ["currency", (await Demo.displayCurrency())], ["requests", $rows], ["filters", R.call($request, "only", [R.l("q", "status", "payment_status", "document_status", "approval_status", "source", "subscription_mode", "sort", "dir")])], ["statuses", SignupRequests.STATUSES]));
  }

  static inquiries(): any {

return R.call(R.call(R.call(CrmLead.query().where("source", Crm.SOURCE_WEBSITE), "where", ["status", Crm.ACTIVE]), "whereNull", ["converted_business_id"]), "whereNotExists", [(($q: any): any => R.call(R.call(R.call($q, "selectRaw", ["1"]), "from", ["signup_requests"]), "whereColumn", ["signup_requests.crm_lead_id", "crm_leads.id"]))]);
  }

  async inquiryRows($request: any): Promise<any> {
let $q: any, $page: any; 
$q = SignupRequestController.inquiries();
Search.match($q, R.l("name", "phone", "business_name"), Search.term($request));
$page = R.call((await R.call(R.call($q, "latest", ["id"]), "paginate", [20])), "withQueryString", []);
return R.m(["rows", R.call(R.call(R.call($page, "getCollection", []), "map", [(($l: any): any => R.m(["id", R.prop($l, "id")], ["name", R.prop($l, "name")], ["company", R.prop($l, "business_name")], ["phone", R.prop($l, "phone")], ["city", R.prop($l, "wilayat")], ["created_at", R.call(R.prop($l, "created_at"), "format", ["Y-m-d H:i"], true)], ["url", F.route("super-admin.crm.leads.show", R.prop($l, "id"))]))]), "all", [])], ["pagination", Pagination.meta($page)]);
  }

  async issue($request: any, $id: any): Promise<any> {
$id = R.int($id); 
return (await this.guard((async () => { let $signup: any; $signup = (await SignupRequest.query().findOrFail($id));
(await SignupDocuments.issue($signup, R.call($request, "user", []), (await R.call($request, "input", ["reason"]))));
return (await this.detail((await R.call($signup, "fresh", [])))); })));
  }

  async link($request: any, $id: any): Promise<any> {
$id = R.int($id); 
return (await this.guard((async () => { let $signup: any, $doc: any; $signup = (await SignupRequest.query().findOrFail($id));
$doc = ((await R.call($signup, "currentDocument", [])) ?? R.raise(new DomainException(F.__("أصدر الوثيقة أوّلًا."))));
(R.t(R.call($request, "boolean", ["revoke"])) ? (await SignupDocuments.revokeLink($doc)) : (await SignupDocuments.reissueLink($doc)));
return (await this.detail((await R.call($signup, "fresh", [])))); })));
  }

  async logo($request: any, $id: any): Promise<any> {
let $signup: any, $data: any, $file: any, $path: any; $id = R.int($id); 
$signup = (await SignupRequest.query().findOrFail($id));
F.abort_if(F.in_array(R.prop($signup, "status"), R.l(SignupRequests.COMPLETED, SignupRequests.CANCELLED), true), 422);
$data = (await R.call($request, "validate", [R.m(["file", R.l("required", "image", "mimes:jpg,jpeg,png,webp", "max:4096")]), R.l(), R.m(["file", F.__("الشعار")])]));
$file = R.at($data, "file");
$path = R.call($file, "storeAs", [("platform-attachments/r" + R.s(R.prop($signup, "id"))), ((R.s(Str.random(40)) + ".") + R.s(R.call($file, "extension", []))), "local"]);
(await R.call((await R.call(R.call(PlatformAttachment.query().where("signup_request_id", R.prop($signup, "id")), "where", ["kind", SignupRequests.LOGO]), "get", [])), "each", [(async ($old: any) => { (await R.call(Storage.disk("local"), "delete", [R.prop($old, "path")]));
(await R.call($old, "delete", [])); })]));
(await PlatformAttachment.query().create(R.m(["signup_request_id", R.prop($signup, "id")], ["name", F.mb_substr(R.call($file, "getClientOriginalName", []), 0, 190)], ["path", $path], ["mime", R.call($file, "getMimeType", [])], ["size", R.call($file, "getSize", [])], ["kind", SignupRequests.LOGO], ["uploaded_by", R.prop(R.call($request, "user", []), "id")], ["uploaded_by_name", R.prop(R.call($request, "user", []), "name")])));
return R.call(F.response(), "json", [(await this.detail((await R.call($signup, "fresh", []))))]);
  }

  async payment($request: any, $id: any): Promise<any> {
let $data: any; $id = R.int($id); 
$data = (await R.call($request, "validate", [R.m(["amount", R.l("required", "numeric", "min:0", "max:1000000")], ["method", R.l("required", "string", "max:40")], ["reference", R.l("nullable", "string", "max:80")], ["accept_overpayment", R.l("nullable", "boolean")])]));
return (await this.guard((async () => (await this.detail((await SignupRequests.recordPayment((await SignupRequest.query().findOrFail($id)), R.num(R.at($data, "amount")), R.at($data, "method"), (R.at($data, "reference") ?? null), R.call($request, "user", []), R.t((R.at($data, "accept_overpayment") ?? false)))))))));
  }

  async pdf($request: any, $id: any, $docId: any): Promise<any> {
let $doc: any; $id = R.int($id); $docId = R.int($docId); 
$doc = (await R.call(SignupRequestDocument.query().where("signup_request_id", $id), "findOrFail", [$docId]));
return (await SignupRequestController.servePdf($doc, R.call($request, "boolean", ["download"])));
  }

  static async prefill($request: any): Promise<any> {
let $lead: any; 
$lead = (R.t(R.call($request, "integer", ["lead"])) ? (await CrmLead.query().find(R.call($request, "integer", ["lead"]))) : null);
return (R.t($lead) ? R.m(["business", F.array_filter(R.m(["name", R.prop($lead, "business_name")], ["city", R.prop($lead, "wilayat")]), "filled")], ["owner", F.array_filter(R.m(["name", R.prop($lead, "name")], ["phone", R.prop($lead, "phone")]), "filled")]) : null);
  }

  async quote($request: any): Promise<any> {

return (await this.guard((async () => { let $payload: any, $quote: any, $cycle: any; $payload = (await SignupRequests.clean(R.arr((await R.call($request, "input", ["payload", R.l()])))));
if (R.t((R.at(R.at($payload, "agreement"), "custom") ?? false))) {
Agreement.validate(R.arr((R.at(R.at($payload, "agreement"), "features") ?? R.l())), R.arr((R.at(R.at($payload, "agreement"), "limits") ?? R.l())), "agreement");
}
$quote = (await SignupQuote.build($payload));
$cycle = (R.at($quote, "cycle") ?? null);
return R.m(["quote", R.add($quote, R.m(["period", (((R.at($quote, "mode") === "paid") && R.t($cycle)) ? R.m(["starts", R.call(F.now(), "toDateString", [])], ["ends", R.call(Billing.extend(R.call(F.now(), "startOfDay", []), $cycle), "toDateString", [])]) : null)]))]); })));
  }

  static routes(): any {

return (($d: any): any => R.m(["pdf", F.route("super-admin.signup-requests.pdf", R.l(R.prop($d, "signup_request_id"), R.prop($d, "id")))], ["send", F.route("super-admin.signup-requests.send", R.prop($d, "signup_request_id"))], ["archive", F.route("super-admin.signup-requests.archive", R.l(R.prop($d, "signup_request_id"), R.prop($d, "id")))], ["edit", F.route("super-admin.signup-requests.edit", R.prop($d, "signup_request_id"))]));
  }

  async row($r: any): Promise<any> {

return R.m(["id", R.prop($r, "id")], ["ref", R.prop($r, "ref")], ["company_name", R.prop($r, "company_name")], ["owner_name", R.prop($r, "owner_name")], ["phone", R.prop($r, "phone")], ["plan", R.prop((await R.prop($r, "plan")), "name")], ["total", R.prop($r, "total")], ["status", R.prop($r, "status")], ["approval_status", R.prop($r, "approval_status")], ["payment_status", R.prop($r, "payment_status")], ["document_status", R.prop($r, "document_status")], ["send_status", R.prop($r, "send_status")], ["email", R.prop($r, "email")], ["mode", R.prop($r, "subscription_mode")], ["cycle", R.prop($r, "cycle")], ["source", R.prop($r, "source")], ["created_at", R.call(R.prop($r, "created_at"), "toIso8601String", [], true)], ["type", (R.at(R.at(R.prop($r, "payload"), "business"), "type") ?? null)], ["sectors", F.array_values(F.array_intersect_key((await this.sectorNames()), F.array_flip(Sectors.chosen(R.arr((R.at(R.prop($r, "payload"), "business") ?? R.l()))))))], ["wanted", F.array_values(F.array_intersect_key((await this.addonNames()), F.array_flip(R.m(R.spread(F.array_map("intval", F.array_column(R.arr((R.at(R.prop($r, "payload"), "addons") ?? R.l())), "addon_id"))), R.spread(F.array_map("intval", R.arr((R.at(R.at(R.prop($r, "payload"), "interests"), "addons") ?? R.l()))))))))], ["converts_business_id", R.prop($r, "converts_business_id")], ["assignee", R.prop((await R.prop($r, "assignee")), "name")], ["updated_at", R.call(R.prop($r, "updated_at"), "toIso8601String", [], true)], ["business_id", R.prop($r, "business_id")], ["settlement_status", R.prop($r, "settlement_status")], ["settlement_amount", ((R.prop($r, "settlement_amount") != null) ? R.num(R.prop($r, "settlement_amount")) : null)]);
  }

  async save($request: any, $id: any = null): Promise<any> {
let $existing: any; if ($id != null) $id = R.int($id); 
$existing = (R.t($id) ? (await SignupRequest.query().findOrFail($id)) : null);
return (await this.guard((async () => { let $r: any; $r = (await SignupRequests.save(R.arr((await R.call($request, "input", ["payload", R.l()]))), R.call($request, "user", []), $existing, (await R.call($request, "input", ["client_key"])), (R.same((await R.call($request, "input", ["source"])), SignupRequests.SOURCE_CRM) ? SignupRequests.SOURCE_CRM : SignupRequests.SOURCE_PLATFORM)));
return (await this.detail($r)); })));
  }

  async sectorNames(): Promise<any> {
let _t1: any; 
return ((this.p$sectorNames ?? (_t1 = R.call((await Sector.query().pluck("name", "id")), "all", []), R.setProp(this, "sectorNames", _t1), _t1)));
  }

  async selfSignups($request: any): Promise<any> {
let $page: any, $open: any, $sectors: any; 
$page = R.call((await R.call(R.call(SelfSignupsList.query($request), "with", ["sector:id,name"]), "paginate", [SelfSignupsList.PER_PAGE])), "withQueryString", []);
$open = (await R.call(R.call(SignupRequest.query().whereIn("converts_business_id", (await R.call($page, "pluck", ["id"]))), "whereNotIn", ["status", R.l(SignupRequests.COMPLETED, SignupRequests.CANCELLED)]), "pluck", ["id", "converts_business_id"]));
$sectors = (await R.call(R.call($page, "getCollection", []), "pluck", ["sector.name", "id"]));
return R.m(["rows", F.array_map((($r: any): any => R.add($r, R.m(["sector", (R.at($sectors, R.at($r, "id")) ?? null)], ["conversionId", (R.at($open, R.at($r, "id")) ?? null)], ["missing", F.array_keys(F.array_filter(R.m(["owner", F.blank(R.at($r, "owner"))], ["phone", F.blank(R.at($r, "phone"))], ["type", F.blank(R.at($r, "type"))], ["city", F.blank(R.at($r, "city"))])))]))), (await SelfSignupsList.rows(R.call($page, "getCollection", []))))], ["pagination", Pagination.meta($page)], ["state", SelfSignupsList.state($request)]);
  }

  async send($request: any, $id: any): Promise<any> {
$id = R.int($id); 
return (await this.guard((async () => { let $signup: any, $doc: any, $kinds: any, _t1c1: any, $results: any, $kind: any, $out: any; $signup = (await SignupRequest.query().findOrFail($id));
$doc = (R.t(R.call($request, "filled", ["document_id"])) ? (await R.call(SignupRequestDocument.query().where("signup_request_id", $id), "findOrFail", [R.int((await R.call($request, "input", ["document_id"])))])) : (await R.call($signup, "currentDocument", [])));
if (!R.t($doc)) {
R.raise(new DomainException(F.__("أصدر الوثيقة أوّلًا.")));
}
$kinds = F.array_values(F.array_unique(F.array_filter(R.arr((await R.call($request, "input", ["kinds", R.l((await R.call($request, "input", ["kind", SignupQuoteWhatsApp.LINK])))]))), "is_string")));
$kinds = F.array_slice((R.t(_t1c1 = $kinds) ? _t1c1 : R.l(SignupQuoteWhatsApp.LINK)), 0, 3);
$results = R.l();
L2: for (const [, v2] of R.each($kinds)) {
$kind = v2;
$out = (await SignupQuoteWhatsApp.send($doc, R.call($request, "user", []), R.s((await R.call($request, "input", ["language", "ar"]))), $kind));
$results = R.put($results, [R.NEXT], R.m(["kind", R.prop(R.at($out, "send"), "kind")], ["state", R.at($out, "state")], ["message", R.at($out, "message")], ["manual_url", R.at($out, "manual_url")]));
}
return R.add(R.m(["send", R.m(["state", R.at(R.at($results, 0), "state")], ["message", R.at(R.at($results, 0), "message")], ["manual_url", R.at(R.at($results, 0), "manual_url")])], ["sends_made", R.cp($results)]), (await this.detail((await R.call($signup, "fresh", []))))); })));
  }

  static async servePdf($doc: any, $download: any = false): Promise<any> {
let $bytes: any, $origin: any; $download = R.t($download); 
$bytes = (await SignupDocuments.archived($doc));
$origin = "archived";
if (($bytes == null)) {
$doc = (await SignupDocuments.archive($doc));
$bytes = (await SignupDocuments.archived($doc));
}
if (($bytes == null)) {
$bytes = R.s(R.call((await SignupDocuments.render($doc)), "getContent", []));
$origin = "regenerated";
}
return F.response($bytes, 200, R.m(["Content-Type", "application/pdf"], ["Content-Disposition", (((R.s((R.t($download) ? "attachment" : "inline")) + "; filename=\"") + R.s(R.prop($doc, "number"))) + ".pdf\"")], ["X-Document-Origin", $origin], ["Cache-Control", "private, no-store"]));
  }

  async settle($request: any, $id: any): Promise<any> {
let $data: any; $id = R.int($id); 
$data = (await R.call($request, "validate", [R.m(["method", R.l("required", "string", "max:40")], ["reference", R.l("nullable", "string", "max:80")], ["note", R.l("nullable", "string", "max:255")])]));
return (await this.guard((async () => (await this.detail((await SignupRequests.settle((await SignupRequest.query().findOrFail($id)), R.at($data, "method"), (R.at($data, "reference") ?? null), (R.at($data, "note") ?? null), R.call($request, "user", []))))))));
  }

  async wizard($request: any, $id: any = null): Promise<any> {
let $signup: any, $page: any, $options: any; if ($id != null) $id = R.int($id); 
$signup = (R.t($id) ? (await SignupRequest.query().findOrFail($id)) : null);
$page = F.app("App\\Http\\Controllers\\SuperAdmin\\PageController");
$options = (await R.call($page, "businessOptions", []));
return Inertia.render("Platform/SignupRequests/Wizard", R.m(["sectorId", (R.t($signup) ? null : (R.at(R.call(F.collect(R.at($options, "sectors")), "firstWhere", ["id", R.int(R.call($request, "query", ["sector"]))]), "id") ?? null))], ["currency", (await Demo.displayCurrency())], ["options", $options], ["catalog", (await this.catalog())], ["draft", (R.t($signup) ? (await this.detail($signup)) : null)], ["mode", (R.t($signup) ? null : (F.in_array(R.call($request, "query", ["mode"]), R.l("trial", "paid"), true) ? R.call($request, "query", ["mode"]) : null))], ["prefill", (R.t($signup) ? null : (await SignupRequestController.prefill($request)))], ["clientKey", R.s(Str.uuid())]));
  }
}
R.register(SignupRequestController)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Invoice } from './Invoice.js'
import { SignupDocuments } from './SignupDocuments.js'
import { SignupRequests } from './SignupRequests.js'
import { SignupRequestSend } from './SignupRequestSend.js'
import { SignupRequest } from './SignupRequest.js'
import { Subscription } from './Subscription.js'
import { SignupRequestDocument } from './SignupRequestDocument.js'
import { Billing } from './Billing.js'
import { PlatformAttachment } from './PlatformAttachment.js'
import { ActivityLog } from './ActivityLog.js'
import { R, F } from '../../runtime/index.js'

export class SignupFile {
  static fqcn = "App\\Support\\Signup\\SignupFile"

  static async attachments($query: any): Promise<any> {

return R.call((await R.call((await R.call(R.call(R.call(R.call($query, "whereNull", ["kind"]), "orderByDesc", ["id"]), "limit", [100]), "get", [])), "map", [(async ($a: any) => R.m(["id", R.prop($a, "id")], ["name", R.prop($a, "name")], ["size", R.prop($a, "size")], ["mime", R.prop($a, "mime")], ["note", (await R.prop($a, "note"))], ["by", R.prop($a, "uploaded_by_name")], ["at", R.call(R.prop($a, "created_at"), "format", ["Y-m-d H:i"], true)], ["url", F.route("super-admin.platform-attachments.show", R.prop($a, "id"))]))])), "all", []);
  }

  static async document($d: any, $r: any, $routes: any): Promise<any> {
let $invoice: any; 
$invoice = (R.t(R.prop($d, "invoice_id")) ? (await Invoice.query().find(R.prop($d, "invoice_id"), R.l("id", "number", "status", "amount"))) : null);
return R.add(R.m(["id", R.prop($d, "id")], ["number", R.prop($d, "number")], ["revision", (await R.prop($d, "revision"))], ["status", R.prop($d, "status")], ["is_current", R.t(R.prop($d, "is_current"))], ["total", R.num(R.prop($d, "total"))], ["reason", R.prop($d, "change_reason")], ["issued_at", R.call(R.prop($d, "issued_at"), "toIso8601String", [], true)], ["valid_until", R.call(R.prop($d, "valid_until"), "toDateString", [], true)], ["url", SignupDocuments.url($d)], ["link_open", SignupDocuments.open($d)], ["pdf_status", R.prop($d, "pdf_status")], ["pdf_error", R.prop($d, "pdf_error")], ["pdf_archived_at", R.call(R.prop($d, "pdf_archived_at"), "toIso8601String", [], true)], ["matches", (R.t(R.prop($d, "is_current")) ? (await SignupRequests.documentMatches($r, $d)) : null)], ["approved", R.same(R.int(R.prop($r, "approved_document_id")), R.int(R.prop($d, "id")))], ["invoice", (R.t($invoice) ? R.m(["id", R.prop($invoice, "id")], ["number", R.prop($invoice, "number")], ["status", R.prop($invoice, "status")], ["amount", R.num(R.prop($invoice, "amount"))]) : null)], ["lines", F.array_map((($l: any): any => R.m(["type", R.at($l, "type")], ["name", R.at($l, "name")], ["quantity", (R.at($l, "quantity") ?? 1)], ["unit", R.at($l, "unit")], ["total", R.at($l, "total")])), R.arr((R.at(R.at(R.prop($d, "snapshot"), "quote"), "lines") ?? R.l())))], ["sends", R.call(R.call((await R.call(R.call(R.call(SignupRequestSend.query().where("document_id", R.prop($d, "id")), "latest", ["id"]), "limit", [10]), "get", [])), "map", [(($s: any): any => R.m(["id", R.prop($s, "id")], ["kind", R.prop($s, "kind")], ["status", R.prop($s, "status")], ["phone", R.prop($s, "phone")], ["error", R.prop($s, "error")], ["at", R.call(R.prop($s, "created_at"), "toIso8601String", [], true)], ["sent_at", R.call(R.prop($s, "sent_at"), "toIso8601String", [], true)], ["delivered_at", R.call(R.prop($s, "delivered_at"), "toIso8601String", [], true)], ["read_at", R.call(R.prop($s, "read_at"), "toIso8601String", [], true)]))]), "all", [])]), (await R.fn($routes)($d)));
  }

  static async forBusiness($business: any, $routes: any): Promise<any> {
let $request: any, $subs: any, $invoices: any, $payments: any, $i: any; 
$request = ((await R.call(R.call(R.call(SignupRequest.query().where("converts_business_id", R.prop($business, "id")), "where", ["status", SignupRequests.COMPLETED]), "latest", ["id"]), "first", [])) ?? (await R.call(SignupRequest.query().where("business_id", R.prop($business, "id")), "first", [])));
$subs = R.call((await R.call(R.call(Subscription.query().where("business_id", R.prop($business, "id")), "whereNotNull", ["invoice_id"]), "get", [])), "keyBy", ["invoice_id"]);
$invoices = R.call((await R.call((await R.call(R.call(R.call(Invoice.query().where("business_id", R.prop($business, "id")), "orderByDesc", ["id"]), "limit", [200]), "get", [])), "map", [(async ($i: any) => { let $doc: any, $sub: any; $doc = (R.t(R.prop($i, "signup_document_id")) ? (await SignupRequestDocument.query().find(R.prop($i, "signup_document_id"), R.l("id", "number", "revision", "signup_request_id"))) : null);
$sub = (await R.call($subs, "get", [R.prop($i, "id")]));
return R.m(["id", R.prop($i, "id")], ["number", R.prop($i, "number")], ["amount", R.num(R.prop($i, "amount"))], ["status", R.prop($i, "status")], ["kind", R.prop($i, "kind")], ["note", (await R.prop($i, "note"))], ["date", R.call(R.prop($i, "issued_at"), "format", ["Y-m-d"], true)], ["paid_at", (R.same(R.prop($i, "status"), Billing.PAID) ? R.call(R.prop($i, "updated_at"), "format", ["Y-m-d"], true) : null)], ["cycle", R.prop($sub, "cycle")], ["period", ((R.t($sub) && R.t(R.prop($sub, "starts_at"))) ? ((R.s(R.call(R.prop($sub, "starts_at"), "format", ["Y-m-d"])) + " → ") + R.s(R.call(R.prop($sub, "ends_at"), "format", ["Y-m-d"], true))) : null)], ["free", (R.prop($sub, "payment_status") === "بلا مقابل")], ["document", (R.t($doc) ? R.m(["id", R.prop($doc, "id")], ["number", R.prop($doc, "number")], ["revision", (await R.prop($doc, "revision"))]) : null)], ["pdf", F.route("super-admin.invoices.pdf", R.prop($i, "number"))]); })])), "all", []);
$payments = R.l();
if (R.t(R.prop($request, "paid_at"))) {
$payments = R.put($payments, [R.NEXT], R.m(["date", R.call(R.prop($request, "paid_at"), "format", ["Y-m-d"])], ["amount", R.num(R.prop($request, "paid_amount"))], ["method", R.prop($request, "payment_method")], ["reference", R.prop($request, "payment_reference")], ["for", ((R.s(F.__("طلب التسجيل")) + " ") + R.s((R.prop((await R.call($request, "currentDocument", [])), "number") ?? "")))], ["overpaid", ((R.prop($request, "overpaid_amount") != null) ? R.num(R.prop($request, "overpaid_amount")) : null)], ["settlement", ((R.prop($request, "settlement_status") !== "none") ? R.prop($request, "settlement_status") : null)]));
}
L1: for (const [, v1] of R.each($invoices)) {
$i = v1;
if (((R.same(R.at($i, "status"), Billing.PAID) && (R.cmp(R.at($i, "amount"), 0) > 0)) && !(R.t(R.at($i, "document")) && R.t(R.prop($request, "paid_at"))))) {
$payments = R.put($payments, [R.NEXT], R.m(["date", R.at($i, "paid_at")], ["amount", R.at($i, "amount")], ["method", null], ["reference", null], ["for", R.at($i, "number")], ["overpaid", null], ["settlement", null]));
}
}
return R.m(["request", (R.t($request) ? (await SignupFile.request($request, $routes)) : null)], ["invoices", $invoices], ["payments", R.cp($payments)], ["attachments", (await SignupFile.attachments(PlatformAttachment.query().where("business_id", R.prop($business, "id"))))], ["activity", R.call(R.call((await R.call(R.call(R.call(R.call(ActivityLog.query(), "where", [(($q: any): any => R.call(R.call(R.call($q, "where", ["business_id", R.prop($business, "id")]), "orWhere", [(($s: any): any => R.call(R.call(R.call($s, "whereNull", ["business_id"]), "where", ["subject_id", R.prop($business, "id")]), "where", [(($t: any): any => R.call(R.call($t, "whereNull", ["subject_type"]), "orWhere", ["subject_type", "business"]))]))]), "when", [$request, (($s: any): any => R.call($s, "orWhere", [(($t: any): any => R.call(R.call($t, "where", ["subject_type", "signup_request"]), "where", ["subject_id", R.prop($request, "id")]))]))]))]), "orderByDesc", ["id"]), "limit", [100]), "get", [])), "map", [(($a: any): any => R.m(["id", R.prop($a, "id")], ["action", R.prop($a, "action")], ["text", R.prop($a, "description")], ["by", (R.prop($a, "user_name") ?? null)], ["at", R.call(R.prop($a, "created_at"), "format", ["Y-m-d H:i"], true)]))]), "all", [])]);
  }

  static async request($r: any, $routes: any): Promise<any> {

return R.m(["id", R.prop($r, "id")], ["ref", R.prop($r, "ref")], ["company_name", R.prop($r, "company_name")], ["owner_name", R.prop($r, "owner_name")], ["phone", R.prop($r, "phone")], ["status", R.prop($r, "status")], ["approval_status", R.prop($r, "approval_status")], ["payment_status", R.prop($r, "payment_status")], ["document_status", R.prop($r, "document_status")], ["send_status", R.prop($r, "send_status")], ["total", ((R.prop($r, "total") != null) ? R.num(R.prop($r, "total")) : null)], ["business_id", (R.prop($r, "business_id") ?? (R.same(R.prop($r, "status"), SignupRequests.COMPLETED) ? R.prop($r, "converts_business_id") : null))], ["converts_business_id", R.prop($r, "converts_business_id")], ["source", R.prop($r, "source")], ["crm_lead_id", R.prop($r, "crm_lead_id")], ["cancel_reason", R.prop($r, "cancel_reason")], ["payment", (R.t(R.prop($r, "paid_at")) ? R.m(["amount", R.num(R.prop($r, "paid_amount"))], ["method", R.prop($r, "payment_method")], ["reference", R.prop($r, "payment_reference")], ["at", R.call(R.prop($r, "paid_at"), "toIso8601String", [], true)], ["overpaid", ((R.prop($r, "overpaid_amount") != null) ? R.num(R.prop($r, "overpaid_amount")) : null)]) : null)], ["settlement", ((R.prop($r, "settlement_status") !== "none") ? R.m(["status", R.prop($r, "settlement_status")], ["amount", R.num(R.prop($r, "settlement_amount"))], ["method", R.prop($r, "settlement_method")], ["reference", R.prop($r, "settlement_reference")], ["note", R.prop($r, "settlement_note")], ["at", R.call(R.prop($r, "settled_at"), "toIso8601String", [], true)]) : null)], ["documents", R.call((await R.call((await R.call(R.call(R.call($r, "documents", []), "orderByDesc", ["revision"]), "get", [])), "map", [(async ($d: any) => (await SignupFile.document($d, $r, $routes)))])), "all", [])]);
  }
}
R.register(SignupFile)

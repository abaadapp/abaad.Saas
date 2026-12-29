// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { PlatformDocument } from './PlatformDocument.js'
import { PlatformDocuments } from './PlatformDocuments.js'
import { R, F } from '../../runtime/index.js'

export class DocumentController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\DocumentController"
  static sig: Record<string, string[]> = {"index":["*request"],"store":["*request"],"show":["#id"],"shared":["*request","#id"],"cancel":["*request","#id"],"pdf":["#id"]}

  static async forCompany($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return R.m(["rows", R.call((await R.call((await R.call(R.call(R.call(R.call(PlatformDocument.query().with("business:id,name"), "where", ["client_business_id", $businessId]), "latest", ["id"]), "limit", [50]), "get", [])), "map", [(async ($d: any) => (await DocumentController.row($d)))])), "all", [])], ["count", (await R.call(PlatformDocument.query().where("client_business_id", $businessId), "count", []))], ["new_url", F.route("super-admin.documents.index", R.m(["business", $businessId], ["new", 1]))], ["all_url", F.route("super-admin.documents.index", R.m(["business", $businessId]))], ["addendum_url", F.route("super-admin.businesses.addendum", $businessId)]);
  }

  static async row($d: any): Promise<any> {
let $state: any; 
$state = R.call($d, "state", []);
return R.m(["id", R.prop($d, "id")], ["url", F.route("super-admin.documents.show", R.prop($d, "id"))], ["pdf_url", F.route("super-admin.documents.pdf", R.prop($d, "id"))], ["number", R.prop($d, "number")], ["issued_on", PlatformDocuments.issuedOn($d)], ["title", R.prop($d, "title")], ["service", R.prop($d, "service")], ["client_name", (R.at(R.prop($d, "client"), "name") ?? null)], ["client_biz", (R.at(R.prop($d, "client"), "biz") ?? null)], ["business", (R.t(R.prop($d, "client_business_id")) ? R.m(["id", R.prop($d, "client_business_id")], ["name", R.prop((await R.prop($d, "business")), "name")]) : null)], ["plan_name", (R.at((await R.prop($d, "plan")), "name") ?? null)], ["cycle_label", (R.at((await R.prop($d, "plan")), "cycle_label") ?? null)], ["value", (R.t((await R.prop($d, "plan"))) ? R.at((await R.prop($d, "plan")), "price") : ((R.prop($d, "amount") == null) ? null : F.number_format(R.num(R.prop($d, "amount")), 3, ".", "")))], ["value_unit", (R.at((await R.prop($d, "plan")), "unit") ?? null)], ["renewal", (R.prop($d, "renews_document_id") != null)], ["shared", (R.t(R.prop($d, "shared_via")) ? (R.at(PlatformDocument.SHARED, R.prop($d, "shared_via")) ?? R.prop($d, "shared_via")) : null)], ["shared_at", (R.t(R.prop($d, "shared_at")) ? PlatformDocuments.date(R.prop($d, "shared_at")) : null)], ["state", $state], ["state_label", (R.at(PlatformDocument.LABELS, $state) ?? $state)], ["created_at", PlatformDocuments.date(R.prop($d, "created_at"))], ["expires_at", PlatformDocuments.date(R.prop($d, "expires_at"))], ["signed_at", PlatformDocuments.date(R.prop($d, "signed_at"))]);
  }
}
R.register(DocumentController)

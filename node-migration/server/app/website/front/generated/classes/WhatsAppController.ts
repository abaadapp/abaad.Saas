// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Demo } from './Demo.js'
import { Business } from './Business.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppLog } from './WhatsAppLog.js'
import { Search } from './Search.js'
import { WhatsAppInbox } from './WhatsAppInbox.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { Pagination } from './Pagination.js'
import { R, F, Inertia } from '../../runtime/index.js'

export class WhatsAppController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Admin\\WhatsAppController"

  async bid(): Promise<any> {

return (R.prop(R.call(F.auth(), "user", []), "business_id") ?? (await Demo.bid()));
  }

  async business(): Promise<any> {

return (await Business.query().findOrFail((await this.bid())));
  }

  async log($request: any): Promise<any> {
let $business: any, $filter: any, $source: any, $kind: any, $q: any, $opens: any, $page: any; 
$business = (await this.business());
$filter = R.s(R.call($request, "query", ["filter", "all"]));
if (!F.array_key_exists($filter, WhatsAppStatus.BUCKETS)) {
$filter = "all";
}
$source = R.s(R.call($request, "query", ["source", "all"]));
if (!F.array_key_exists($source, WhatsAppLog.SOURCES)) {
$source = "all";
}
$kind = R.s(R.call($request, "query", ["kind", "all"]));
if (!F.in_array($kind, WhatsAppLog.KINDS, true)) {
$kind = "all";
}
$q = Search.term($request);
$opens = (await WhatsAppInbox.canView(R.call($request, "user", [])));
$page = (await WhatsAppLog.page(R.prop($business, "id"), (($filter === "all") ? null : $filter), $q, (($source === "all") ? null : $source), $opens, (($kind === "all") ? null : $kind)));
return Inertia.render("Admin/Marketing/WhatsappLog", R.m(["readiness", (await WhatsAppFeature.readiness($business))], ["hasHistory", (await WhatsAppLog.hasHistory(R.prop($business, "id")))], ["rows", R.call($page, "items", [])], ["pagination", Pagination.meta($page)], ["summary", (await WhatsAppLog.summary(R.prop($business, "id")))], ["summaryDays", WhatsAppLog.SUMMARY_DAYS], ["buckets", WhatsAppLog.filters()], ["sources", WhatsAppLog.sources()], ["kinds", WhatsAppLog.kinds()], ["params", R.m(["filter", $filter], ["source", $source], ["kind", $kind], ["q", $q])]));
  }
}
R.register(WhatsAppController)

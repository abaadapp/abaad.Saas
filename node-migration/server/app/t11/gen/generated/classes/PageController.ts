// كُتب أوّلَ مرّةٍ مولَّدًا من Laravel، ثمّ عُدّل باليد (31 ديسمبر 2026: أتمتةُ أحداث واتساب) — فلا يُعاد توليدُه فوقه
/* eslint-disable */
import { Controller } from './Controller.js'
import { Business } from './Business.js'
import { CrmAssistant } from './CrmAssistant.js'
import { BusinessTypes } from './BusinessTypes.js'
import { SubscriptionController } from './SubscriptionController.js'
import { Sectors } from './Sectors.js'
import { NewMerchantSubscription } from './NewMerchantSubscription.js'
import { Demo } from './Demo.js'
import { MerchantAccount } from './MerchantAccount.js'
import { AdminGrants } from './AdminGrants.js'
import { DocumentController } from './DocumentController.js'
import { Billing } from './Billing.js'
import { BusinessPurge } from './BusinessPurge.js'
import { PurgeRun } from './PurgeRun.js'
import { PlanLimits } from './PlanLimits.js'
import { AddonViews } from './AddonViews.js'
import { Plan } from './Plan.js'
import { Invoice } from './Invoice.js'
import { SuperAdmin_WhatsAppController } from './SuperAdmin_WhatsAppController.js'
import { PasswordPolicy } from './PasswordPolicy.js'
import { RecoveryController } from './RecoveryController.js'
import { Sector } from './Sector.js'
import { IntegrationApps } from './IntegrationApps.js'
import { SignupRequests } from './SignupRequests.js'
import { SignupRequest } from './SignupRequest.js'
import { SubscriptionAddon } from './SubscriptionAddon.js'
import { AgreementEditor } from './AgreementEditor.js'
import { SignupRequestController } from './SignupRequestController.js'
import { SignupFile } from './SignupFile.js'
import { PlatformInsights } from './PlatformInsights.js'
import { PlatformMetrics } from './PlatformMetrics.js'
import { Branch } from './Branch.js'
import { GoogleReviews } from './GoogleReviews.js'
import { BranchGooglePlace } from './BranchGooglePlace.js'
import { GoogleBusiness } from './GoogleBusiness.js'
import { PricingPolicy } from './PricingPolicy.js'
import { PlanPolicyPrice } from './PlanPolicyPrice.js'
import { Subscription } from './Subscription.js'
import { PlanFeatures } from './PlanFeatures.js'
import { Setting } from './Setting.js'
import { ActivityLog } from './ActivityLog.js'
import { PlatformConfig } from './PlatformConfig.js'
import { TillCatalogSwitch } from './TillCatalogSwitch.js'
import { InvoiceCorrectionsSwitch } from './InvoiceCorrectionsSwitch.js'
import { PayrollExpenseSwitch } from './PayrollExpenseSwitch.js'
import { WhatsAppMerchantLink } from './WhatsAppMerchantLink.js'
import { WhatsAppPrices } from './WhatsAppPrices.js'
import { WhatsAppFlowsSwitch } from './WhatsAppFlowsSwitch.js'
import { ChannelAutomationsSwitch } from './ChannelAutomationsSwitch.js'
import { WhatsAppCampaignsSwitch } from './WhatsAppCampaignsSwitch.js'
import { InstagramPlatform } from './InstagramPlatform.js'
import { InstagramAutomationsSwitch } from './InstagramAutomationsSwitch.js'
import { PlatformBilling } from './PlatformBilling.js'
import { GoogleBusinessAccount } from './GoogleBusinessAccount.js'
import { SupportWhatsApp } from './SupportWhatsApp.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { CrmWhatsApp } from './CrmWhatsApp.js'
import { WhatsAppLinkHealth } from './WhatsAppLinkHealth.js'
import { R, F, Storage, Inertia } from '../../runtime/index.js'

export class PageController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\PageController"
  static sig: Record<string, string[]> = {"dashboard":[],"businessesCreate":["*request"],"businessesShow":["id"],"businessesPurges":[],"businessesEdit":["id"],"subscriptionsIndex":[],"plans":[],"invoices":[],"usersShow":["id"],"reports":[],"reportsFeed":[],"settings":[],"businessOptions":[]}
  static get CITIES(): any { return R.once(this, 'CITIES', () => R.l("مسقط", "صلالة", "صحار", "نزوى", "صور")) }
  static get STATUSES(): any { return R.once(this, 'STATUSES', () => R.l("نشط", "منتهي", "معطل", Business.AWAITING_PAYMENT)) }
  static get SETTING_DEFAULTS(): any { return R.once(this, 'SETTING_DEFAULTS', () => R.m(["app_name", "Abad POS"], ["locale", "ar"], ["maintenance_mode", "0"], ["company", "شركة أبعاد للتقنية"], ["official_email", "info@abad.om"], ["phone", "+968 24000000"], ["website", "https://abad.om"], ["legal_name", ""], ["legal_trade_name", ""], ["legal_cr", ""], ["legal_address", ""], ["platform_vat_rate", ""], ["billing_vat_number", ""], ["invoice_payment_methods", ""], ["billing_bank_name", ""], ["billing_bank_account_name", ""], ["billing_bank_account_number", ""], ["billing_bank_iban", ""], ["signup_quote_valid_days", ""], ["signup_quote_language", "ar"], ["signup_quote_footer", ""], ["trial_days", "14"], ["grace_days", "7"], ["default_plan", ""], ["auto_suspend", "1"], ["vat_rate", "5"], ["tax_mode", "exclusive"], ["from_address", "no-reply@abad.om"], ["from_name", "Abad POS"], ["whatsapp_enabled", "0"], ["whatsapp_shared_enabled", "1"], ["whatsapp_shared_default_monthly_limit", "100"], ["whatsapp_pack_size", "500"], ["whatsapp_pack_price", "7.500"], ["crm_ai_mode", CrmAssistant.SUGGEST], ["crm_whatsapp_shared", "0"], ["archive_enabled", "1"], ["archive_manual_enabled", "1"], ["archive_retention_months", "12"], ["archive_weekly_enabled", "1"], ["archive_weekly_retention_weeks", "12"], ["archive_max_mb", "500"], ["archive_remote_disk", ""], ["backup_remote_enabled", "0"])) }

  async businessOptions(): Promise<any> {

return R.m(["types", BusinessTypes.TYPES], ["cities", PageController.CITIES], ["statuses", PageController.STATUSES], ["plans", (await SubscriptionController.planOptions())], ["sectors", R.call(R.call(R.call((await Sectors.active()), "map", [(($s: any): any => R.m(["id", R.prop($s, "id")], ["code", R.prop($s, "code")], ["name", R.prop($s, "name")], ["name_en", R.prop($s, "name_en")], ["icon", R.prop($s, "icon")]))]), "values", []), "all", [])], ["subscription", (await NewMerchantSubscription.options())]);
  }

  async businessesCreate($request: any): Promise<any> {
let $options: any; 
$options = (await this.businessOptions());
return (await this.page("Platform/Businesses/Create", R.m(["options", $options], ["sectorId", (R.at(R.call(F.collect(R.at($options, "sectors")), "firstWhere", ["id", R.int(R.call($request, "query", ["sector"]))]), "id") ?? ((F.count(R.at($options, "sectors")) === 1) ? R.at(R.at(R.at($options, "sectors"), 0), "id") : null))])));
  }

  async businessesEdit($id: any): Promise<any> {
let $business: any, $model: any; $id = R.s($id); 
$business = (await Demo.business($id));
F.abort_if(!R.t($business), 404);
$model = (await Business.query().find(R.at($business, "id")));
return (await this.page("Platform/Businesses/Edit", R.m(["business", R.m(R.spread($business), ["address", R.prop($model, "address")], ["plan_id", R.prop($model, "plan_id")], ["sector_id", R.prop($model, "sector_id")], ["starts_at", R.call(F.optional(R.prop($model, "starts_at")), "format", ["Y-m-d"])], ["ends_at", R.call(F.optional(R.prop($model, "ends_at")), "format", ["Y-m-d"])], ["tier", R.prop($model, "tier")], ["storefront_theme", R.prop($model, "storefront_theme")], ["boutiques_enabled", R.t((R.prop($model, "boutiques_enabled") ?? false))], ["boutique_components_enabled", R.t((R.prop($model, "boutique_components_enabled") ?? false))], ["gift_orders_enabled", R.t((R.prop($model, "gift_orders_enabled") ?? false))], ["order_notes_and_edits_enabled", R.t((R.prop($model, "order_notes_and_edits_enabled") ?? false))], ["thermal_delivery_note_enabled", R.t((R.prop($model, "thermal_delivery_note_enabled") ?? false))], ["customer_invoice_preparation_enabled", R.t((R.prop($model, "customer_invoice_preparation_enabled") ?? false))], ["logo_url", PageController.logoUrl(R.prop($model, "logo"))], ["owner_email", (R.t($model) ? R.prop((await MerchantAccount.owner($model)), "email") : null)], ["grantable", (R.t($model) ? AdminGrants.asked($model) : false)])], ["options", (await this.businessOptions())], ["documents", (await DocumentController.forCompany(R.int(R.at($business, "id"))))])));
  }

  async businessesShow($id: any): Promise<any> {
let $business: any, $counts: any, $overview: any, $model: any, $p: any; $id = R.s($id); 
$business = (await Demo.business($id));
F.abort_if(!R.t($business), 404);
$counts = (await Demo.businessCounts(R.at($business, "id")));
$overview = (await Demo.businessOverview(R.at($business, "id")));
$model = (await R.call(Business.query().with("plan"), "findOrFail", [R.at($business, "id")]));
return (await this.page("Platform/Businesses/Show", R.m(["business", R.m(R.spread($business), ["logo", PageController.logoUrl(R.at($business, "logo"))], ["tier", R.prop($model, "tier")], ["owner_email", R.prop((await MerchantAccount.owner($model)), "email")])], ["subscription", (await R.call(F.collect((await Demo.subscriptions())), "first", [(($s: any): any => (R.eq(R.at($s, "business_id"), R.at($business, "id")) && !F.in_array(R.at($s, "status"), R.l(Billing.SUB_PENDING, Billing.SUB_CANCELLED), true)))]))], ["purge", BusinessPurge.enabled()], ["purgeRun", (R.t(BusinessPurge.enabled()) ? (await R.call(PurgeRun.query().where("business_id", R.int(R.at($business, "id"))), "first", [R.l("status", "stage", "error")])) : null)], ["stats", R.l(R.m(["label", F.__("الفروع")], ["value", R.s(R.at($business, "branches"))], ["icon", "git-branch"], ["color", "primary"]), R.m(["label", F.__("الموظفون")], ["value", R.s(R.at($counts, "employees"))], ["icon", "users"], ["color", "info"]), R.m(["label", F.__("المنتجات")], ["value", R.s(R.at($counts, "products"))], ["icon", "package"], ["color", "secondary"]), R.m(["label", F.__("الطلبات")], ["value", R.s(R.at($counts, "orders"))], ["icon", "shopping-bag"], ["color", "success"]))], ["overview", R.m(["sales", (await Demo.money(R.at($overview, "sales")))], ["orders", R.at($overview, "orders")], ["average", (await Demo.money(R.at($overview, "average")))])], ["branches", (await Demo.businessBranches(R.at($business, "id")))], ["orders", (await Demo.businessOrders(R.at($business, "id")))], ["usage", (await PlanLimits.usage($model))], ["addons", (await AddonViews.forBusiness($model))], ["renewal", R.m(["monthly", (await PageController.planPrice($model, "monthly"))], ["semiannual", (await PageController.planPrice($model, "semiannual"))], ["yearly", (await PageController.planPrice($model, "yearly"))], ["endsAt", R.call(F.optional(R.prop($model, "ends_at")), "format", ["Y-m-d"])], ["status", R.prop($model, "status")], ["upgrades", R.call(R.call((await R.call((await R.call(R.call(R.call(R.call(R.call(Plan.query(), "offered", []), "where", ["id", "!=", R.int(R.prop($model, "plan_id"))]), "where", ["sector_id", R.prop($model, "sector_id")]), "orderBy", ["monthly_price"]), "get", [])), "map", [(async ($p: any) => R.m(["id", R.prop($p, "id")], ["name", R.prop($p, "name")], ["prices", (await PageController.upgradePrices($model, $p))]))])), "values", []), "all", [])], ["pending", (R.t(($p = (await Billing.pendingRenewal($model)))) ? R.m(["invoice_id", R.prop($p, "invoice_id")], ["number", R.prop((await R.prop($p, "invoice")), "number")], ["cycle", R.prop($p, "cycle")], ["upgrade_to", (R.t(R.prop($p, "from_plan_id")) ? R.prop((await R.prop($p, "plan")), "name") : null)], ["amount", R.num(R.prop($p, "amount"))], ["issued", R.call(F.optional(R.prop((await R.prop($p, "invoice")), "issued_at")), "format", ["Y-m-d"])]) : null)], ["unpaid", R.call(R.call((await R.call(R.call(R.call(Invoice.query().where("business_id", R.prop($model, "id")), "where", ["status", Billing.UNPAID]), "orderByDesc", ["id"]), "get", [])), "map", [(($i: any): any => R.m(["id", R.prop($i, "id")], ["number", R.prop($i, "number")], ["amount", R.num(R.prop($i, "amount"))], ["date", R.call(F.optional(R.prop($i, "issued_at")), "format", ["Y-m-d"])], ["kind", R.prop($i, "kind")]))]), "all", [])])], ["whatsapp", (await SuperAdmin_WhatsAppController.businessView($model))], ["recovery", (R.t(PasswordPolicy.recoveryOpen()) ? (await RecoveryController.view($model)) : null)], ["google", (await PageController.googleView($model))], ["documents", (await DocumentController.forCompany(R.prop($model, "id")))], ["classification", R.m(["type", R.prop($model, "type")], ["sector_ids", (await Sectors.of($model))], ["plan_sector_id", R.prop((await R.prop($model, "plan")), "sector_id")], ["sectors", R.call((await R.call(R.call(Sector.query().orderBy("sort"), "orderBy", ["id"]), "get", [R.l("id", "name", "name_en", "icon", "active")])), "all", [])])], ["trial", R.m(["on", (await IntegrationApps.onTrial($model))], ["subscribed", (await IntegrationApps.subscribed($model))], ["blocker", (await SignupRequests.conversionBlocker($model))], ["open_request", (await R.call(R.call(SignupRequest.query().where("converts_business_id", R.prop($model, "id")), "whereNotIn", ["status", R.l(SignupRequests.COMPLETED, SignupRequests.CANCELLED)]), "value", ["id"]))], ["interests", R.call((await R.call(SubscriptionAddon.query().whereIn("id", R.arr((R.at(R.at(R.prop((await R.call(SignupRequest.query().where("business_id", R.prop($model, "id")), "first", [])), "payload"), "interests"), "addons") ?? R.l()))), "pluck", ["name"])), "all", [])])], ["apps", R.call((await R.call(F.collect((await IntegrationApps.rows())), "map", [(async ($a: any) => R.add((await F.array_diff_key($a, R.m(["companies", 1], ["subscribers", 1]))), R.m(["mode", (R.at(R.at($a, "plans"), R.s(R.prop($model, "plan_id"))) ?? null)])))])), "all", [])], ["agreement", (await AgreementEditor.state($model))], ["file", (await SignupFile.forBusiness($model, SignupRequestController.routes()))])));
  }

  async dashboard(): Promise<any> {
let $request: any, $period: any; 
$request = F.request();
$period = PlatformInsights.period(R.call($request, "query", ["period"]), R.call($request, "query", ["from"]), R.call($request, "query", ["to"]));
return (await this.page("Platform/Dashboard", R.add((await PlatformMetrics.dashboard()), R.m(["insights", (await PlatformInsights.build($period))], ["latestBusinesses", F.array_slice((await Demo.businesses()), 0, 6)], ["activities", (await Demo.activities())], ["expiringSubscriptions", F.array_slice((await Demo.subscriptions()), 0, 5)]))));
  }

  static async googleView($business: any): Promise<any> {
let $branches: any; 
$branches = (await R.call(Branch.query().where("business_id", R.prop($business, "id")), "pluck", ["id"]));
return R.m(["maps", R.m(["hasKey", ((await GoogleReviews.keyHint(R.prop($business, "id"))) != null)], ["enabled", (await GoogleReviews.enabled(R.prop($business, "id")))], ["linkedBranches", (await R.call(R.call(R.call(BranchGooglePlace.query(), "linked", []), "whereIn", ["branch_id", $branches]), "count", []))], ["branches", (await R.call($branches, "count", []))])], ["business", R.add(R.m(["configured", GoogleBusiness.configured()]), (await GoogleBusiness.status(R.prop($business, "id"))))]);
  }

  static logoUrl($logo: any): any {
if ($logo != null) $logo = R.s($logo); 
if (!R.t($logo)) {
return null;
}
return ((F.str_starts_with($logo, "http") || F.str_starts_with($logo, "/")) ? $logo : R.call(Storage.disk("public"), "url", [$logo]));
  }

  async page($component: any, $props: any): Promise<any> {
$component = R.s($component); 
return Inertia.render($component, R.m(R.spread($props), ["currency", (await Demo.displayCurrency())]));
  }

  static async planCards($plans: any): Promise<any> {
let $new: any, $addons: any, $shops: any; 
$new = R.call((await R.call(R.call(PlanPolicyPrice.query().whereIn("plan_id", (await R.call($plans, "pluck", ["id"]))), "where", ["policy", PricingPolicy.ADDONS]), "get", [])), "keyBy", ["plan_id"]);
$addons = R.same((await PricingPolicy.forNewMerchant()), PricingPolicy.ADDONS);
$shops = (await R.call(R.call(R.call(R.call(R.call(Business.query(), "real", []), "whereIn", ["plan_id", (await R.call($plans, "pluck", ["id"]))]), "selectRaw", ["plan_id, COUNT(*) as n"]), "groupBy", ["plan_id"]), "pluck", ["n", "plan_id"]));
return R.call(R.call((await R.call($plans, "map", [(async ($p: any) => { let $r: any; return R.m(["id", R.prop($p, "id")], ["name", R.prop($p, "name")], ["name_en", R.prop($p, "name_en")], ["code", R.prop($p, "code")], ["monthly", R.num(R.prop($p, "monthly_price"))], ["semiannual", ((R.prop($p, "semiannual_price") == null) ? null : R.num(R.prop($p, "semiannual_price")))], ["yearly", R.num(R.prop($p, "yearly_price"))], ["addons_policy", $addons], ["new_price", (R.t(($r = (await R.call($new, "get", [R.prop($p, "id")])))) ? R.m(["monthly", R.num(R.prop($r, "monthly_price"))], ["semiannual", ((R.prop($r, "semiannual_price") == null) ? null : R.num(R.prop($r, "semiannual_price")))], ["yearly", R.num(R.prop($r, "yearly_price"))]) : null)], ["businesses", R.int((R.at($shops, R.prop($p, "id")) ?? 0))], ["offered", R.t(R.prop($p, "for_new_subscriptions"))], ["combined", R.t(R.prop($p, "for_combined"))], ["color", R.prop($p, "color")], ["popular", R.t(R.prop($p, "is_popular"))], ["features", (R.prop($p, "features") ?? R.l())], ["max_branches", R.prop($p, "max_branches")], ["max_employees", R.prop($p, "max_employees")], ["max_products", R.prop($p, "max_products")], ["capabilities", R.prop($p, "capabilities")], ["sector_id", R.prop($p, "sector_id")]) })])), "values", []), "all", []);
  }

  static async planPrice($business: any, $cycle: any): Promise<any> {
$cycle = R.s($cycle); 
try {
return (await Billing.price($business, $cycle));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "DomainException")) {
return null;
} else throw err
}
  }

  async planSummary(): Promise<any> {
let $rows: any, $totalSubs: any; 
$rows = (await R.call((await R.call(R.call(Subscription.query().with("plan"), "where", ["status", "نشط"]), "get", [])), "groupBy", [(async ($s: any) => (R.prop((await R.prop($s, "plan")), "name") ?? F.__("بدون باقة")))]));
$totalSubs = (await R.call($rows, "sum", [(async ($g: any) => (await R.call($g, "count", [])))]));
return R.call(R.call((await R.call($rows, "map", [(async ($group: any, $name: any) => { let $monthly: any; $monthly = R.num((await R.call($group, "sum", ["amount"])));
return R.m(["plan", $name], ["subs", (await R.call($group, "count", []))], ["monthly", $monthly], ["yearly", (R.num($monthly) * 12)], ["pct", ((R.cmp($totalSubs, 0) > 0) ? F.round((R.div(R.num((await R.call($group, "count", []))), R.num($totalSubs)) * 100)) : 0)]); })])), "values", []), "all", []);
  }

  async plans(): Promise<any> {
let $sectors: any; 
$sectors = (await R.call(R.call(Sector.query().orderBy("sort"), "orderBy", ["id"]), "get", [R.l("id", "name", "active")]));
return (await this.page("Platform/Subscriptions/Plans", R.m(["plans", (await PageController.planCards((await R.call(Plan.query().orderBy("id"), "get", []))))], ["capabilityOptions", PlanFeatures.options()], ["sectors", R.call(R.call($sectors, "map", [(($s: any): any => R.m(["id", R.prop($s, "id")], ["name", R.prop($s, "name")], ["active", R.t(R.prop($s, "active"))]))]), "all", [])])));
  }

  async platformSettings(): Promise<any> {
let $saved: any; 
$saved = R.call((await R.call(R.call(Setting.query().whereNull("business_id"), "whereIn", ["key", F.array_keys(PageController.SETTING_DEFAULTS)]), "pluck", ["value", "key"])), "all", []);
return R.m(R.spread(PageController.SETTING_DEFAULTS), R.spread($saved));
  }

  async reports(): Promise<any> {

return (await this.page("Platform/Reports/Index", R.add((await this.reportsPayload()), R.m(["insights", (await PlatformInsights.build(PlatformInsights.period(R.call(F.request(), "query", ["period"]), R.call(F.request(), "query", ["from"]), R.call(F.request(), "query", ["to"]))))]))));
  }

  async reportsFeed(): Promise<any> {

return R.call(F.response(), "json", [R.add((await this.reportsPayload()), R.m(["updated_at", R.call(F.now(), "format", ["H:i:s"])]))]);
  }

  async reportsPayload(): Promise<any> {
let $subs: any, $dist: any; 
$subs = (await Demo.subscriptionStats());
$dist = (await Demo.planDistribution());
return R.m(["cards", R.l(R.m(["title", F.__("تقرير الإيرادات")], ["desc", F.__("إجمالي إيرادات الاشتراكات")], ["icon", "wallet"], ["color", "primary"], ["value", (await Demo.money((await R.call(Invoice.query().where("status", "مدفوعة"), "sum", ["amount"]))))]), R.m(["title", F.__("تقرير الاشتراكات")], ["desc", F.__("الاشتراكات النشطة والمنتهية")], ["icon", "refresh-cw"], ["color", "success"], ["value", R.s(R.add(R.add(R.at($subs, "active"), R.at($subs, "trialing")), R.at($subs, "expired")))]), R.m(["title", F.__("تقرير الشركات")], ["desc", F.__("الشركات المسجلة في المنصة")], ["icon", "building-2"], ["color", "info"], ["value", R.s((await R.call(R.call(Business.query(), "real", []), "count", [])))]), R.m(["title", F.__("تقرير الأنشطة")], ["desc", F.__("سجل الأنشطة والعمليات")], ["icon", "activity"], ["color", "warning"], ["value", R.s((await ActivityLog.query().count()))]))], ["revenueSeries", (await Demo.revenueSeries())], ["planDistribution", $dist], ["planSummary", (await this.planSummary())], ["currency", (await Demo.displayCurrency())]);
  }

  async settings(): Promise<any> {

return (await this.page("Platform/Settings/Index", R.m(["settings", (await this.platformSettings())], ["mail", PlatformConfig.mailStatus()], ["posCatalog", (await TillCatalogSwitch.state())], ["invoiceCorrections", (await InvoiceCorrectionsSwitch.state())], ["payrollExpenses", (await PayrollExpenseSwitch.state())], ["whatsappLink", (await WhatsAppMerchantLink.state())], ["whatsappSharedCost", (await WhatsAppPrices.sharedView())], ["channelAutomations", (await ChannelAutomationsSwitch.state())], ["whatsappFlows", (await WhatsAppFlowsSwitch.state())], ["whatsappCampaigns", (await WhatsAppCampaignsSwitch.state())], ["instagram", (await InstagramPlatform.state())], ["instagramAutomations", (await InstagramAutomationsSwitch.state())], ["billing", R.m(["logo", (await PlatformBilling.logoUrl())])], ["plans", R.call(R.call((await R.call(Plan.query().orderBy("id"), "pluck", ["name"])), "map", [(($n: any): any => R.m(["label", $n], ["value", $n]))]), "all", [])], ["googleHealth", R.m(["shopsWithKey", (await R.call(R.call(R.call(R.call(Setting.query().whereNotNull("business_id"), "where", ["key", "google_api_key"]), "where", ["value", "!=", ""]), "distinct", []), "count", ["business_id"]))], ["linkedBranches", (await R.call(R.call(BranchGooglePlace.query(), "linked", []), "count", []))], ["branches", (await Branch.query().count())], ["gbpConfigured", GoogleBusiness.configured()], ["gbpConnected", (await R.call(R.call(GoogleBusinessAccount.query().whereNull("revoked_at"), "whereNotNull", ["refresh_token"]), "count", []))], ["gbpErrors", (await R.call(R.call(GoogleBusinessAccount.query().whereNull("revoked_at"), "whereNotNull", ["last_error"]), "count", []))], ["gbpBlocked", (await R.call(R.call(GoogleBusinessAccount.query().whereNull("revoked_at"), "whereNotNull", ["api_blocked_at"]), "count", []))])], ["supportReach", (await SupportWhatsApp.reach())], ["whatsapp", (await WhatsAppConnections.publicView((await R.call(R.call(R.call((await R.call(WhatsAppConnection.query(), "platform", [])), "where", ["purpose", WhatsAppMode.PURPOSE_NOTIFICATIONS]), "orderByDesc", ["id"]), "first", [])), true))], ["whatsappTemplates", (await WhatsAppTemplates.platformStatus())], ["aiProvider", R.m(["ready", R.call(CrmAssistant.provider(), "ready", [])], ["name", R.call(CrmAssistant.provider(), "name", [])])], ["salesWhatsapp", (await WhatsAppConnections.publicView((await R.call(R.call(R.call((await R.call(WhatsAppConnection.query(), "platform", [])), "where", ["purpose", WhatsAppMode.PURPOSE_CRM_SALES]), "orderByDesc", ["id"]), "first", [])), true))], ["crmLine", R.m(["shared", (await CrmWhatsApp.shared())], ["onNoticeLine", (await CrmWhatsApp.sharingNoticeLine())], ["connected", (await CrmWhatsApp.connected())])], ["ownNumbers", (await WhatsAppLinkHealth.fleet())])));
  }

  async subscriptionsIndex(): Promise<any> {
let $s: any; 
$s = (await Demo.subscriptionStats());
return (await this.page("Platform/Subscriptions/Index", R.m(["stats", R.l(R.m(["label", F.__("المشتركون")], ["value", R.s(R.at($s, "active"))], ["icon", "badge-check"], ["color", "success"]), R.m(["label", F.__("في التجربة")], ["value", R.s(R.at($s, "trialing"))], ["icon", "hourglass"], ["color", ((R.cmp(R.at($s, "trialing"), 0) > 0) ? "warning" : "secondary")]), R.m(["label", F.__("منتهية")], ["value", R.s(R.at($s, "expired"))], ["icon", "badge-x"], ["color", "danger"]), R.m(["label", F.__("الإيراد الشهري")], ["value", (await Demo.money(R.at($s, "monthly_revenue")))], ["icon", "wallet"], ["color", "primary"]))], ["subscriptions", (await Demo.subscriptions())], ["planNames", R.call((await R.call(Plan.query().orderBy("id"), "pluck", ["name"])), "all", [])], ["planOptions", (await SubscriptionController.planOptions())])));
  }

  static async upgradePrices($business: any, $plan: any): Promise<any> {

try {
return R.m(["monthly", (await PricingPolicy.planPriceFor($business, $plan, "monthly"))], ["semiannual", (await PricingPolicy.planPriceFor($business, $plan, "semiannual"))], ["yearly", (await PricingPolicy.planPriceFor($business, $plan, "yearly"))]);
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "DomainException")) {
return null;
} else throw err
}
  }
}
R.register(PageController)

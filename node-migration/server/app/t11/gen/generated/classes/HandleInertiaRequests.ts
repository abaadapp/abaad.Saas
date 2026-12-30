// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Tenancy } from './Tenancy.js'
import { Permissions } from './Permissions.js'
import { WhatsAppInbox } from './WhatsAppInbox.js'
import { PlanFeatures } from './PlanFeatures.js'
import { Demo } from './Demo.js'
import { Boutiques } from './Boutiques.js'
import { InvoiceStock } from './InvoiceStock.js'
import { Quotations } from './Quotations.js'
import { BoutiqueHistory } from './BoutiqueHistory.js'
import { PosTerminal } from './PosTerminal.js'
import { PosPeripheral } from './PosPeripheral.js'
import { CustomerInvoicePreparations } from './CustomerInvoicePreparations.js'
import { ShopIdentity } from './ShopIdentity.js'
import { PosCashier } from './PosCashier.js'
import { Reports } from './Reports.js'
import { Support } from './Support.js'
import { CrmWhatsApp } from './CrmWhatsApp.js'
import { CrmWebsiteInquiries } from './CrmWebsiteInquiries.js'
import { IssuedPassword } from './IssuedPassword.js'
import { WebsiteConfirmPrint } from './WebsiteConfirmPrint.js'
import { LiveStamp } from './LiveStamp.js'
import { R, F, InertiaMiddleware } from '../../runtime/index.js'

export class HandleInertiaRequests extends InertiaMiddleware {
  static fqcn = "App\\Http\\Middleware\\HandleInertiaRequests"
  p$rootView: any = "app"

  async readsCrm($user: any): Promise<any> {

return (R.t(R.call($user, "usesCrm", [])) && ((await Tenancy.blockReason($user)) == null));
  }

  share($request: any): any {
let $user: any; 
$user = R.call($request, "user", []);
return R.m(R.spread(super.share($request)), ["auth", (async () => (R.t($user) ? R.m(["user", R.m(["id", R.prop($user, "id")], ["name", R.prop($user, "name")], ["email", R.prop($user, "email")], ["role", R.prop($user, "role")], ["roleLabel", R.call($user, "roleLabel", [])], ["avatar", R.prop($user, "avatar")], ["branch", (await R.prop($user, "branch"))], ["businessId", R.prop($user, "business_id")], ["crmOnly", R.call($user, "isPlatformSales", [])])], ["entersPanel", (await Permissions.entersPanel($user))], ["isEmployee", R.call($user, "isEmployee", [])], ["panelUrl", (await Permissions.panelEntry($user))], ["impersonating", R.call(R.call($request, "session", []), "has", ["impersonator_id"])], ["impersonationLimit", (R.t(R.call(R.call($request, "session", []), "has", ["impersonator_id"])) ? (await Tenancy.supportViewOnly($user)) : null)], ["abilities", R.call(R.call(R.call((await R.call(F.collect(Permissions.sections()), "filter", [(async ($section: any) => (await R.call($user, "allows", [$section])))])), "when", [(!R.t(Permissions.entersBySections($user)) && R.t((await WhatsAppInbox.canView($user)))), (($sections: any): any => R.call($sections, "filter", [(($section: any): any => F.in_array($section, Permissions.OUTSIDE_PANEL, true))]))]), "values", []), "all", [])], ["mayActions", R.call(R.call((await R.call(F.collect(R.m(R.spread(Permissions.actions()), R.spread(Permissions.INBOX_ACTIONS))), "filter", [(async ($action: any) => (await R.call($user, "may", [$action])))])), "values", []), "all", [])], ["planFeatures", (await PlanFeatures.map((await R.prop($user, "business"))))]) : null))], ["context", (async () => { let $ends: any; return (R.t(R.prop($user, "business_id")) ? R.m(["businessName", (await Demo.businessName())], ["tier", R.prop((await R.prop($user, "business")), "tier")], ["storefrontTheme", R.call((await R.prop($user, "business")), "storefrontTheme", [], true)], ["hosted", F.array_values(F.array_filter(R.l((R.t((await Boutiques.holds((await R.prop($user, "business"))))) ? "boutiques" : null), (R.t((await WhatsAppInbox.available((await R.prop($user, "business"))))) ? "whatsapp_inbox" : null), (R.t((await InvoiceStock.screenOpen())) ? "stock_count" : null), (R.t(Quotations.hosted((await R.prop($user, "business")))) ? "b2b" : null))))], ["archivedBoutiques", (R.t((await Boutiques.holds((await R.prop($user, "business"))))) ? (await BoutiqueHistory.archived(R.int(R.prop($user, "business_id")))) : null)], ["website", (await Demo.websiteUrl())], ["branchId", (await Demo.currentBranchId())], ["branchName", (await Demo.currentBranchName())], ["branches", (await Demo.branchChoices())], ["deviceName", R.prop((await PosTerminal.current()), "name")], ["peripherals", ((await R.call((await R.call(R.call(R.call(R.call((await PosTerminal.current()), "peripherals", [], true), "where", ["active", true], true), "orderBy", ["id"], true), "get", [], true)), "pipe", [(async ($till: any) => R.call(R.call((await R.call($till, "map", [(async ($p: any) => R.m(["id", R.prop($p, "id")], ["receipt", R.call($p, "is", [(await PosPeripheral.receiptAmong($till))])], ["type", R.prop($p, "type")], ["name", R.prop($p, "name")], ["model", R.prop($p, "model")], ["connection", (await R.prop($p, "connection"))], ["address", (((await R.prop($p, "connection")) === "network") ? R.prop($p, "address") : null)], ["port", (((await R.prop($p, "connection")) === "network") ? R.prop($p, "port") : null)], ["paperWidth", R.prop($p, "paper_width")], ["autoPrint", R.prop($p, "auto_print")], ["autoPrintWebsite", (R.t(R.prop($p, "auto_print_website_confirm")) && R.same(R.int(R.prop($p, "business_id")), R.int(R.prop($user, "business_id"))))], ["autoPrintCustomerInvoices", ((R.t(R.prop($p, "auto_print_customer_invoices")) && R.same(R.int(R.prop($p, "business_id")), R.int(R.prop($user, "business_id")))) && R.t((await CustomerInvoicePreparations.on(R.int(R.prop($user, "business_id"))))))]))])), "values", []), "all", []))], true)) ?? R.l())], ["currency", (await Demo.displayCurrency())], ["currencies", R.call(R.call(R.call(F.collect((await Demo.currencies())), "where", ["active", true]), "values", []), "all", [])], ["subscription", (R.t(($ends = R.prop((await R.prop($user, "business")), "ends_at"))) ? R.m(["endsAt", R.call($ends, "format", ["Y-m-d"])], ["daysLeft", Tenancy.daysLeft((await R.prop($user, "business")))], ["graceLeft", (await Tenancy.graceLeft((await R.prop($user, "business"))))], ["trial", (await Tenancy.isUnpaidSelfSignup((await R.prop($user, "business"))))], ["plan", R.prop((await R.prop((await R.prop($user, "business")), "plan")), "name")], ["trialWithoutPos", (R.t((await Tenancy.isUnpaidSelfSignup((await R.prop($user, "business"))))) && !R.t((await PlanFeatures.allows((await R.prop($user, "business")), "pos"))))]) : null)], ["setup", (R.t((await R.call($user, "allows", ["settings"]))) ? (await ShopIdentity.context((await R.prop($user, "business")))) : null)]) : null) })], ["posCashier", (async () => (R.t(R.prop($user, "business_id")) ? R.call((await PosCashier.current()), "only", [R.l("id", "name")], true) : null))], ["reportPages", (async () => (R.t(R.prop($user, "business_id")) ? R.call(R.call(F.collect((await Reports.forUser($user))), "map", [(($r: any): any => R.m(["title", R.at($r, "title")], ["href", R.at($r, "href")]))]), "all", []) : null))], ["notifications", (async () => ((R.t($user) && (R.t(R.prop($user, "business_id")) || R.t((await this.readsCrm($user))))) ? (await Demo.notificationFeed()) : null))], ["supportBadge", (async () => ((R.t($user) && !R.t(R.call($user, "isPlatformSales", []))) ? (R.t(R.call($user, "isSuperAdmin", [])) ? (await Support.platformBadge($user)) : (await Support.businessBadge($user))) : 0))], ["crmBadge", (async () => ((R.t($user) && R.t((await this.readsCrm($user)))) ? (await CrmWhatsApp.badge($user)) : 0))], ["crmLeadsBadge", (async () => ((R.t($user) && R.t((await this.readsCrm($user)))) ? (await CrmWebsiteInquiries.badge($user)) : 0))], ["whatsappInboxBadge", (async () => (R.t((await WhatsAppInbox.canView($user))) ? (await WhatsAppInbox.unreadTotal($user)) : 0))], ["flash", (async () => R.m(["toast", (await R.call(R.call($request, "session", []), "get", ["toast"]))], ["status", (await R.call(R.call($request, "session", []), "get", ["status"]))], ["password", IssuedPassword.open((await R.call(R.call($request, "session", []), "get", [IssuedPassword.FLASH])))], ["uploaded", (await R.call(R.call($request, "session", []), "get", ["uploaded"]))], ["uploaded_meta", (await R.call(R.call($request, "session", []), "get", ["uploaded_meta"]))], ["websiteConfirmed", (await R.call(R.call($request, "session", []), "get", [WebsiteConfirmPrint.FLASH]))], ["paymentLink", (await R.call(R.call($request, "session", []), "get", ["paymentLink"]))], ["whatsappClientLink", (await R.call(R.call($request, "session", []), "get", ["whatsappClientLink"]))], ["paymentLinkIssued", R.t((await R.call(R.call($request, "session", []), "get", ["paymentLinkIssued"])))]))], ["csrf", ((): any => F.csrf_token())], ["locale", ((): any => R.call(F.app(), "getLocale", []))], ["liveStamp", (async () => (R.t(R.prop($user, "business_id")) ? (await LiveStamp.payload(R.int(R.prop($user, "business_id")))) : null))], ["dir", ((): any => ((R.call(F.app(), "getLocale", []) === "en") ? "ltr" : "rtl"))], ["translations", ((): any => ((R.call(F.app(), "getLocale", []) === "en") ? HandleInertiaRequests.translations() : null))]);
  }

  static translations(): any {

return null
  }

  version($request: any): any {

return super.version($request);
  }
}
R.register(HandleInertiaRequests)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { CrmAssistant } from './CrmAssistant.js'
import { Demo } from './Demo.js'
import { Setting } from './Setting.js'
import { PlatformConfig } from './PlatformConfig.js'
import { TillCatalogSwitch } from './TillCatalogSwitch.js'
import { InvoiceCorrectionsSwitch } from './InvoiceCorrectionsSwitch.js'
import { PayrollExpenseSwitch } from './PayrollExpenseSwitch.js'
import { WhatsAppMerchantLink } from './WhatsAppMerchantLink.js'
import { WhatsAppPrices } from './WhatsAppPrices.js'
import { ChannelAutomationsSwitch } from './ChannelAutomationsSwitch.js'
import { WhatsAppCampaignsSwitch } from './WhatsAppCampaignsSwitch.js'
import { InstagramPlatform } from './InstagramPlatform.js'
import { InstagramAutomationsSwitch } from './InstagramAutomationsSwitch.js'
import { PlatformBilling } from './PlatformBilling.js'
import { Plan } from './Plan.js'
import { BranchGooglePlace } from './BranchGooglePlace.js'
import { Branch } from './Branch.js'
import { GoogleBusiness } from './GoogleBusiness.js'
import { GoogleBusinessAccount } from './GoogleBusinessAccount.js'
import { SupportWhatsApp } from './SupportWhatsApp.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { CrmWhatsApp } from './CrmWhatsApp.js'
import { WhatsAppLinkHealth } from './WhatsAppLinkHealth.js'
import { R, F, Inertia } from '../../runtime/index.js'

export class PageController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\PageController"
  static sig: Record<string, string[]> = {"dashboard":[],"businessesCreate":["*request"],"businessesShow":["id"],"businessesPurges":[],"businessesEdit":["id"],"subscriptionsIndex":[],"plans":[],"invoices":[],"usersShow":["id"],"reports":[],"reportsFeed":[],"settings":[],"businessOptions":[]}
  static get SETTING_DEFAULTS(): any { return R.once(this, 'SETTING_DEFAULTS', () => R.m(["app_name", "Abad POS"], ["locale", "ar"], ["maintenance_mode", "0"], ["company", "شركة أبعاد للتقنية"], ["official_email", "info@abad.om"], ["phone", "+968 24000000"], ["website", "https://abad.om"], ["legal_name", ""], ["legal_trade_name", ""], ["legal_cr", ""], ["legal_address", ""], ["platform_vat_rate", ""], ["billing_vat_number", ""], ["invoice_payment_methods", ""], ["billing_bank_name", ""], ["billing_bank_account_name", ""], ["billing_bank_account_number", ""], ["billing_bank_iban", ""], ["signup_quote_valid_days", ""], ["signup_quote_language", "ar"], ["signup_quote_footer", ""], ["trial_days", "14"], ["grace_days", "7"], ["default_plan", ""], ["auto_suspend", "1"], ["vat_rate", "5"], ["tax_mode", "exclusive"], ["from_address", "no-reply@abad.om"], ["from_name", "Abad POS"], ["whatsapp_enabled", "0"], ["whatsapp_shared_enabled", "1"], ["whatsapp_shared_default_monthly_limit", "100"], ["whatsapp_pack_size", "500"], ["whatsapp_pack_price", "7.500"], ["crm_ai_mode", CrmAssistant.SUGGEST], ["crm_whatsapp_shared", "0"], ["archive_enabled", "1"], ["archive_manual_enabled", "1"], ["archive_retention_months", "12"], ["archive_weekly_enabled", "1"], ["archive_weekly_retention_weeks", "12"], ["archive_max_mb", "500"], ["archive_remote_disk", ""], ["backup_remote_enabled", "0"])) }

  async page($component: any, $props: any): Promise<any> {
$component = R.s($component); 
return Inertia.render($component, R.m(R.spread($props), ["currency", (await Demo.displayCurrency())]));
  }

  async platformSettings(): Promise<any> {
let $saved: any; 
$saved = R.call((await R.call(R.call(Setting.query().whereNull("business_id"), "whereIn", ["key", F.array_keys(PageController.SETTING_DEFAULTS)]), "pluck", ["value", "key"])), "all", []);
return R.m(R.spread(PageController.SETTING_DEFAULTS), R.spread($saved));
  }

  async settings(): Promise<any> {

return (await this.page("Platform/Settings/Index", R.m(["settings", (await this.platformSettings())], ["mail", PlatformConfig.mailStatus()], ["posCatalog", (await TillCatalogSwitch.state())], ["invoiceCorrections", (await InvoiceCorrectionsSwitch.state())], ["payrollExpenses", (await PayrollExpenseSwitch.state())], ["whatsappLink", (await WhatsAppMerchantLink.state())], ["whatsappSharedCost", (await WhatsAppPrices.sharedView())], ["channelAutomations", (await ChannelAutomationsSwitch.state())], ["whatsappCampaigns", (await WhatsAppCampaignsSwitch.state())], ["instagram", (await InstagramPlatform.state())], ["instagramAutomations", (await InstagramAutomationsSwitch.state())], ["billing", R.m(["logo", (await PlatformBilling.logoUrl())])], ["plans", R.call(R.call((await R.call(Plan.query().orderBy("id"), "pluck", ["name"])), "map", [(($n: any): any => R.m(["label", $n], ["value", $n]))]), "all", [])], ["googleHealth", R.m(["shopsWithKey", (await R.call(R.call(R.call(R.call(Setting.query().whereNotNull("business_id"), "where", ["key", "google_api_key"]), "where", ["value", "!=", ""]), "distinct", []), "count", ["business_id"]))], ["linkedBranches", (await R.call(R.call(BranchGooglePlace.query(), "linked", []), "count", []))], ["branches", (await Branch.query().count())], ["gbpConfigured", GoogleBusiness.configured()], ["gbpConnected", (await R.call(R.call(GoogleBusinessAccount.query().whereNull("revoked_at"), "whereNotNull", ["refresh_token"]), "count", []))], ["gbpErrors", (await R.call(R.call(GoogleBusinessAccount.query().whereNull("revoked_at"), "whereNotNull", ["last_error"]), "count", []))], ["gbpBlocked", (await R.call(R.call(GoogleBusinessAccount.query().whereNull("revoked_at"), "whereNotNull", ["api_blocked_at"]), "count", []))])], ["supportReach", (await SupportWhatsApp.reach())], ["whatsapp", (await WhatsAppConnections.publicView((await R.call(R.call(R.call((await R.call(WhatsAppConnection.query(), "platform", [])), "where", ["purpose", WhatsAppMode.PURPOSE_NOTIFICATIONS]), "orderByDesc", ["id"]), "first", [])), true))], ["whatsappTemplates", (await WhatsAppTemplates.platformStatus())], ["aiProvider", R.m(["ready", R.call(CrmAssistant.provider(), "ready", [])], ["name", R.call(CrmAssistant.provider(), "name", [])])], ["salesWhatsapp", (await WhatsAppConnections.publicView((await R.call(R.call(R.call((await R.call(WhatsAppConnection.query(), "platform", [])), "where", ["purpose", WhatsAppMode.PURPOSE_CRM_SALES]), "orderByDesc", ["id"]), "first", [])), true))], ["crmLine", R.m(["shared", (await CrmWhatsApp.shared())], ["onNoticeLine", (await CrmWhatsApp.sharingNoticeLine())], ["connected", (await CrmWhatsApp.connected())])], ["ownNumbers", (await WhatsAppLinkHealth.fleet())])));
  }
}
R.register(PageController)

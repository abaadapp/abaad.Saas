// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Agreement } from './Agreement.js'
import { Catalog } from './Catalog.js'
import { Entitlements } from './Entitlements.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { PricingPolicy } from './PricingPolicy.js'
import { PlanFeatures } from './PlanFeatures.js'
import { Setting } from './Setting.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { Integration } from './Integration.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { WhatsAppHealth } from './WhatsAppHealth.js'
import { MarketingSettings } from './MarketingSettings.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppFeature {
  static fqcn = "App\\Support\\WhatsAppFeature"
  static get GLOBAL_KEY(): any { return R.once(this, 'GLOBAL_KEY', () => "whatsapp_enabled") }
  static get SHARED_KEY(): any { return R.once(this, 'SHARED_KEY', () => "whatsapp_shared_enabled") }

  static async apiPurchased($business: any): Promise<any> {

if (!R.t((await Agreement.strictIntegrations($business)))) {
return (await WhatsAppFeature.canUseOwnNumber($business));
}
return (R.t(R.prop($business, "whatsapp_own_allowed")) && (R.t((await Entitlements.active($business, Catalog.WA_API))) || R.t((await Entitlements.active($business, Catalog.OWN_NUMBER)))));
  }

  static async blockReason($business: any): Promise<any> {
let $mode: any; 
if (!R.t((await WhatsAppFeature.globallyEnabled()))) {
return WhatsAppStatus.SKIP_AUTOMATION_OFF;
}
if (!R.t(R.prop($business, "whatsapp_enabled"))) {
return WhatsAppStatus.SKIP_AUTOMATION_OFF;
}
if (!R.t((await WhatsAppFeature.servicePurchased($business)))) {
return WhatsAppStatus.SKIP_PLAN;
}
$mode = (await WhatsAppFeature.effectiveMode($business));
if ((R.t(R.prop($business, "is_demo")) && !R.same($mode, WhatsAppMode.BUSINESS_OWN))) {
return WhatsAppStatus.SKIP_DEMO;
}
if ((R.same($mode, WhatsAppMode.BUSINESS_OWN) && !R.t((await WhatsAppFeature.canUseOwnNumber($business))))) {
return WhatsAppStatus.SKIP_OWN_NOT_ALLOWED;
}
if ((R.same($mode, WhatsAppMode.ABAAD_SHARED) && !R.t((await WhatsAppFeature.sharedEnabled())))) {
return WhatsAppStatus.SKIP_AUTOMATION_OFF;
}
return null;
  }

  static async businessAppPurchased($business: any): Promise<any> {

if (!R.t((await Agreement.strictIntegrations($business)))) {
return (await WhatsAppFeature.canUseOwnNumber($business));
}
return (R.t(R.prop($business, "whatsapp_own_allowed")) && (R.t((await Entitlements.active($business, Catalog.WA_BUSINESS_APP))) || R.t((await Entitlements.active($business, Catalog.OWN_NUMBER)))));
  }

  static async canUseOwnNumber($business: any): Promise<any> {

if (!R.t(R.prop($business, "whatsapp_own_allowed"))) {
return false;
}
if (R.t((await Agreement.strictIntegrations($business)))) {
return (R.t((await WhatsAppFeature.apiPurchased($business))) || R.t((await WhatsAppFeature.businessAppPurchased($business))));
}
return (!R.t(PricingPolicy.isAddons($business)) || R.t((await WhatsAppFeature.servicePurchased($business))));
  }

  static canUseShared($business: any): any {

return ((R.prop($business, "whatsapp_shared_allowed") == null) || R.t(R.prop($business, "whatsapp_shared_allowed")));
  }

  static async effectiveMode($business: any): Promise<any> {

if (!R.t(WhatsAppFeature.canUseShared($business))) {
return WhatsAppMode.BUSINESS_OWN;
}
if ((R.same(R.prop($business, "whatsapp_mode"), WhatsAppMode.BUSINESS_OWN) && R.t((await WhatsAppFeature.canUseOwnNumber($business))))) {
return WhatsAppMode.BUSINESS_OWN;
}
return (R.same(R.prop($business, "whatsapp_mode"), WhatsAppMode.BUSINESS_OWN) ? WhatsAppMode.BUSINESS_OWN : WhatsAppMode.ABAAD_SHARED);
  }

  static async globallyEnabled(): Promise<any> {

return (await WhatsAppFeature.platformFlag(WhatsAppFeature.GLOBAL_KEY, false));
  }

  static async needsOwnNumberAddon($business: any): Promise<any> {

return (R.t(PricingPolicy.isAddons($business)) && !R.t((await WhatsAppFeature.servicePurchased($business))));
  }

  static async openedByAddon($business: any): Promise<any> {

return ((($business != null) && R.t((await Agreement.strictIntegrations($business)))) && R.t((await WhatsAppFeature.servicePurchased($business))));
  }

  static async opens($business: any): Promise<any> {

return (R.t((await PlanFeatures.allows($business, "whatsapp"))) || R.t((await WhatsAppFeature.openedByAddon($business))));
  }

  static async platformFlag($key: any, $default: any): Promise<any> {
let $raw: any; $key = R.s($key); $default = R.t($default); 
$raw = (await R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", $key]), "value", ["value"]));
return ((($raw == null) || ($raw === "")) ? $default : ($raw !== "0"));
  }

  static async readiness($business: any): Promise<any> {
let $mode: any, $own: any, $ownAllowed: any, $connected: any, $steps: any, $link: any, $stop: any, $account: any, $heard: any, $approved: any, _t1: any, $delivery: any, $alert: any, _t2: any; 
$mode = (await WhatsAppFeature.effectiveMode($business));
$own = R.same($mode, WhatsAppMode.BUSINESS_OWN);
$ownAllowed = (await WhatsAppFeature.canUseOwnNumber($business));
$connected = (((await WhatsAppConnections.resolve($business)) != null) && (R.t($ownAllowed) || !R.t($own)));
$steps = R.l(Integration.step("platform", "واتساب مفعَّل في المنصّة", (await WhatsAppFeature.globallyEnabled()), undefined, "هذا إعدادُ أبعاد لا إعدادُك — راجعنا لتفعيله.", true), Integration.step("account", "واتساب مفعَّل لحسابك", R.t(R.prop($business, "whatsapp_enabled")), undefined, "التفعيل يفتحه أبعاد لحسابك — راجعنا.", true), Integration.step("plan", "باقتك تشمل إشعارات واتساب", (await WhatsAppFeature.servicePurchased($business)), undefined, (await PlanFeatures.refusal($business, "whatsapp")), true), Integration.step((R.t($own) ? "own" : "shared"), (R.t($own) ? "رقم متجرك مربوطٌ ويعمل" : "الرقم المشترك جاهز"), $connected, (R.t($own) ? null : F.__("تخرج الرسائل من رقم أبعاد المعتمَد.")), ((((R.t($own) && !R.t($ownAllowed)) && !R.t(WhatsAppFeature.canUseShared($business)))) ? "ربطُ رقم المتجر غير مفعّلٍ لحسابك — راجعنا لتفعيله." : ((R.t($own) && !R.t(WhatsAppFeature.canUseShared($business)))) ? "اربط رقم متجرك أدناه — تخرج الرسائل منه وحده." : (((R.t($own) && !R.t($ownAllowed)) && R.t(R.prop($business, "whatsapp_own_allowed")))) ? "ربطُ رقم متجرك إضافةٌ لم تُفعَّل لحسابك بعد — اطلبها من أبعاد، أو بدّل الإرسال إلى رقم أبعاد أدناه." : ((R.t($own) && !R.t($ownAllowed))) ? "ميزةُ رقم المتجر سُحبت من حسابك — بدّل الإرسال إلى رقم أبعاد أدناه، أو راجعنا لإعادتها." : (R.t($own)) ? "اربط رقم متجرك أدناه — أو بدّل الإرسال إلى رقم أبعاد." : "الرقم المشترك غير متاح الآن — راجع أبعاد."), !R.t($own)));
$link = (R.t($own) ? (await WhatsAppConnections.forBusiness(R.prop($business, "id"))) : null);
if ((R.t((await WhatsAppBillingLock.applies($link))) && !R.same(R.prop($link, "status"), WhatsAppConnection.INACTIVE))) {
$stop = (await WhatsAppBillingLock.stop($link));
$steps = R.put($steps, [R.NEXT], R.cp(Integration.step("billing", "رسوم ميتا على حسابك أنت", ($stop == null), ((R.t((await WhatsAppBillingLock.proven($link))) && F.filled(R.prop((await WhatsAppBillingLock.row($link)), "owner_name"))) ? F.__("راجع فريق أبعاد دليلها — تُحتسب على: :owner", R.m(["owner", R.prop((await WhatsAppBillingLock.row($link)), "owner_name")])) : null), (($stop != null) ? R.at(WhatsAppBillingLock.says($stop), "text") : null), (($stop != null) && (R.at(WhatsAppBillingLock.says($stop), "who") === "abaad")))));
}
if ((R.t(WhatsAppOwnApp.is($link)) && !R.same(R.prop($link, "status"), WhatsAppConnection.INACTIVE))) {
$account = R.at((await WhatsAppOwnApp.sendAccount($link)), "problem");
$steps = R.put($steps, [R.NEXT], R.cp(Integration.step("billing", "رسوم ميتا على حسابك أنت", (R.t(WhatsAppOwnApp.billed($link)) && ($account == null)), ((R.t(WhatsAppOwnApp.billed($link)) && F.filled(R.prop($link, "billing_owner_name"))) ? F.__("راجع فريق أبعاد دليلها — تُحتسب على: :owner", R.m(["owner", R.prop($link, "billing_owner_name")])) : null), ((R.t(WhatsAppOwnApp.billed($link)) && ($account != null)) ? WhatsAppOwnApp.say($account) : "لم يُراجَع بعدُ دليلٌ من ميتا على أنّ رسائل حسابك تُحتسب عليك — أرسل لفريق أبعاد فاتورة ميتا لهذا الحساب أو صفحة «الفوترة والمدفوعات» تُظهر وسيلة دفعك عليه. ولا يُرسل الربط قبل مراجعته."))));
$heard = ((R.prop($link, "webhook_verified_at") != null) || (R.prop($link, "last_webhook_at") != null));
$steps = R.put($steps, [R.NEXT], R.cp(Integration.step("webhook", "إشعارات تطبيقك تصل أبعاد", $heard, undefined, "الصق عنوان الإشعارات ورمز التحقّق في لوحة تطبيقك (WhatsApp ‹ Configuration)، واشترك في حقل messages.")));
}
if (R.t($connected)) {
$approved = (await WhatsAppTemplates.approvalState((R.t($own) ? WhatsAppMode.OWNER_BUSINESS : WhatsAppMode.OWNER_PLATFORM), (R.t($own) ? R.prop($business, "id") : null)));
$steps = R.put($steps, [R.NEXT], R.cp(Integration.step("templates", "قوالب رسائلك معتمَدةٌ لدى واتساب", ($approved === true), (($approved === true) ? F.__("تقبلها واتساب، فتخرج الرسالة.") : null), (_t1 = $approved, (R.same(_t1, false)) ? (R.t($own) ? F.__("واتساب لم يعتمد قوالبك بعد — تُراجَع من حساب أعمالك، ولا تخرج رسالةٌ قبل اعتمادها.") : F.__("قوالب أبعاد قيد المراجعة لدى واتساب — لا تخرج رسالةٌ قبل اعتمادها، ونحن نتابعها.")) : F.__("لم نقرأ حال القوالب من واتساب بعد — تُقرأ تلقائيًّا كلّ ساعة.")), !R.t($own))));
}
$delivery = (await WhatsAppHealth.delivery(R.prop($business, "id")));
if (!R.same(R.at($delivery, "state"), WhatsAppHealth.UNTESTED)) {
$alert = WhatsAppHealth.alertFor($delivery);
$steps = R.put($steps, [R.NEXT], R.cp(Integration.step("delivery", "رسائلك تصل زبائنك", F.in_array(R.at($delivery, "state"), R.l(WhatsAppHealth.OK, WhatsAppHealth.PARTIAL), true), (_t2 = R.at($delivery, "state"), (R.same(_t2, WhatsAppHealth.PARTIAL)) ? F.__("واتساب يعمل — وصلت :n رسالة، ولم تصل :f رسالة إلى :c عميل. التفاصيل أدناه.", R.m(["n", R.at($delivery, "delivered")], ["f", R.at($delivery, "failed")], ["c", R.at($delivery, "customers")])) : F.__("تأكّد وصول :n من :t في آخر يوم.", R.m(["n", R.at($delivery, "delivered")], ["t", R.at($delivery, "attempts")]))), (R.same(R.at($delivery, "state"), WhatsAppHealth.UNCONFIRMED) ? F.__("خرجت :n رسالة ولم يؤكّد واتساب تسليم أيٍّ منها بعد — لا تُعدّ واصلةً قبل تأكيده.", R.m(["n", R.at($delivery, "attempts")])) : (R.at($alert, "text") ?? null)), (R.same(R.at($delivery, "state"), WhatsAppHealth.UNCONFIRMED) || R.t((R.at($alert, "ours") ?? false))))));
}
return R.m(["connected", (((R.at((await MarketingSettings.group(R.prop($business, "id"), "connect")), "wa_setup_started") === "1") || (((await WhatsAppFeature.blockReason($business)) == null) && R.t($connected))) || ((await WhatsAppConnections.forBusiness(R.prop($business, "id"))) != null))], ["ready", (((await WhatsAppFeature.blockReason($business)) == null) && R.t(R.call(F.collect(R.cp($steps)), "every", [(($step: any): any => (R.at($step, "done") === true))])))], ["steps", R.cp($steps)]);
  }

  static async servicePurchased($business: any): Promise<any> {

if (R.t((await Agreement.strictIntegrations($business)))) {
return (R.t((await WhatsAppFeature.apiPurchased($business))) || R.t((await WhatsAppFeature.businessAppPurchased($business))));
}
return (R.t((await PlanFeatures.allows($business, "whatsapp"))) || (R.t(PricingPolicy.isAddons($business)) && R.t((await Entitlements.has($business, Catalog.OWN_NUMBER)))));
  }

  static async sharedEnabled(): Promise<any> {

return (await WhatsAppFeature.platformFlag(WhatsAppFeature.SHARED_KEY, true));
  }
}
R.register(WhatsAppFeature)

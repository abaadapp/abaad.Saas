// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Catalog } from './Catalog.js'
import { Agreement } from './Agreement.js'
import { Entitlements } from './Entitlements.js'
import { PricingPolicy } from './PricingPolicy.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { R, F } from '../../runtime/index.js'

export class PlanFeatures {
  static fqcn = "App\\Support\\PlanFeatures"
  static get CAPABILITIES(): any { return R.once(this, 'CAPABILITIES', () => R.m(["reports_advanced", R.m(["label", "التقارير المتقدّمة"], ["hint", "تحليلات الهالك وتصدير التقارير — والملخّصات على الشاشة تبقى للجميع"])], ["custom_permissions", R.m(["label", "الصلاحيات المخصّصة"], ["hint", "تخصيص أقسام كل موظف يدويًّا — وأدوارُ النظام تبقى للجميع"])], ["loyalty", R.m(["label", "برنامج الولاء"], ["hint", "النقاط واستبدالها عند الصندوق"])], ["whatsapp", R.m(["label", "إشعارات واتساب"], ["hint", "إرسال حالة الطلب إلى العميل"])], ["website", R.m(["label", "الموقع الإلكتروني"], ["hint", "بناء الموقع ونشره ونطاقه — والموقع العام وطلباته لا تُخدم بدونها"])], ["marketing_tools", R.m(["label", "أدوات التسويق"], ["hint", "تقييمات العملاء والكوبونات والعروض — والولاء وواتساب لهما قدرتاهما"])], ["integrations", R.m(["label", "التطبيقات التكاملية"], ["hint", "ربط المتجر بالخدمات الخارجية وضبطها من «التطبيقات التكاملية»"])], ["enterprise_transfers", R.m(["label", "نقل المخزون بين الفروع"], ["hint", "سندات النقل والموافقة والإرسال والاستلام ومعالجة الفروقات وسجلّها"])], ["enterprise_replenishment", R.m(["label", "طلبات تزويد الفروع"], ["hint", "تطلب الفروع البضاعة وتعتمدها الإدارة سندَ نقل — تحتاج «نقل المخزون بين الفروع»"])], ["enterprise_branch_analytics", R.m(["label", "أداء الفروع"], ["hint", "لوحة مركزية تقارن مبيعات الفروع وأرباحها ومخزونها"])], ["enterprise_weekly_report", R.m(["label", "التقرير الأسبوعي للفروع"], ["hint", "ملخّص أسبوعيّ لكلّ الفروع داخل اللوحة"])], ["enterprise_alerts", R.m(["label", "التنبيهات المركزية للفروع"], ["hint", "تنبيهات طلبات التزويد والتحويلات المتأخرة وفروق الاستلام ونقص مخزون الفروع"])])) }
  static get ENTERPRISE(): any { return R.once(this, 'ENTERPRISE', () => R.l("enterprise_transfers", "enterprise_replenishment", "enterprise_branch_analytics", "enterprise_weekly_report", "enterprise_alerts")) }

  static allowedBy($plan: any, $key: any): any {
let $granted: any; $key = R.s($key); 
$granted = R.prop($plan, "capabilities");
if (F.in_array($key, PlanFeatures.ENTERPRISE, true)) {
return (F.is_array($granted) && F.in_array($key, $granted, true));
}
if ((($plan == null) || !F.is_array($granted))) {
return true;
}
return F.in_array($key, $granted, true);
  }

  static async allows($business: any, $key: any): Promise<any> {
let $sold: any, $agreed: any; $key = R.s($key); 
$sold = F.in_array($key, Catalog.FEATURE_KEYS, true);
if ((($business != null) && (($agreed = (await Agreement.feature($business, $key))) != null))) {
return (R.t($agreed) || (R.t($sold) && R.t((await Entitlements.active($business, $key)))));
}
if (((R.t($sold) && ($business != null)) && R.t(PricingPolicy.isAddons($business)))) {
return (await Entitlements.has($business, $key));
}
if (R.same($key, Catalog.POS)) {
return true;
}
return (R.t(PlanFeatures.allowedBy((await R.prop($business, "plan")), $key)) || ((R.t($sold) && ($business != null)) && R.t((await Entitlements.active($business, $key)))));
  }

  static baseKeys(): any {

return F.array_values(F.array_diff(PlanFeatures.keys(), PlanFeatures.ENTERPRISE));
  }

  static async enforce($business: any, $key: any): Promise<any> {
$key = R.s($key); 
if (R.t((await PlanFeatures.allows($business, $key)))) {
return null;
}
F.abort(403, (await PlanFeatures.refusal($business, $key)));
  }

  static keys(): any {

return F.array_keys(PlanFeatures.CAPABILITIES);
  }

  static async map($business: any): Promise<any> {
let $out: any, $key: any; 
$out = R.l();
L1: for (const [, v1] of R.each(F.array_keys(PlanFeatures.CAPABILITIES))) {
$key = v1;
$out = R.put($out, [$key], R.cp((await PlanFeatures.allows($business, $key))));
}
$out = R.put($out, [Catalog.POS], R.cp((await PlanFeatures.allows($business, Catalog.POS))));
$out = R.put($out, ["whatsapp"], R.cp((R.t(R.at($out, "whatsapp")) || R.t((await WhatsAppFeature.openedByAddon($business))))));
return $out;
  }

  static options(): any {

return F.array_map((($key: any): any => R.m(["key", $key], ["label", F.__(R.at(R.at(PlanFeatures.CAPABILITIES, $key), "label"))], ["hint", F.__(R.at(R.at(PlanFeatures.CAPABILITIES, $key), "hint"))])), PlanFeatures.keys());
  }

  static async refusal($business: any, $key: any): Promise<any> {
let $feature: any; $key = R.s($key); 
$feature = F.__((R.at(R.at(PlanFeatures.CAPABILITIES, $key), "label") ?? (R.at(Catalog.CAPABILITIES, $key) ?? $key)));
if ((R.t(PricingPolicy.isAddons($business)) && F.in_array($key, Catalog.FEATURE_KEYS, true))) {
return F.__("«:feature» ليست ضمن اشتراكك. تواصل مع أبعاد لإضافتها.", R.m(["feature", $feature]));
}
return F.__("«:feature» ليست في باقة «:plan». رقِّ الباقة لفتحها.", R.m(["feature", $feature], ["plan", (R.prop((await R.prop($business, "plan")), "name") ?? F.__("الحالية"))]));
  }
}
R.register(PlanFeatures)

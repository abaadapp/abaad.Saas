// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SubscriptionAddon } from './SubscriptionAddon.js'
import { Plan } from './Plan.js'
import { R, F, Str, RuntimeException } from '../../runtime/index.js'

export class Catalog {
  static fqcn = "App\\Support\\Addons\\Catalog"
  static get WA_API(): any { return R.once(this, 'WA_API', () => "whatsapp_api") }
  static get PRICING(): any { return R.once(this, 'PRICING', () => R.l(Catalog.PAID, Catalog.FREE, Catalog.QUOTE)) }
  static get UNITS(): any { return R.once(this, 'UNITS', () => R.l(Catalog.UNIT_STORE, Catalog.UNIT_BRANCH, Catalog.UNIT_USAGE)) }
  static get MODES(): any { return R.once(this, 'MODES', () => R.l(Catalog.ELIGIBLE, Catalog.INCLUDED)) }
  static get INCLUDED(): any { return R.once(this, 'INCLUDED', () => "included") }
  static get KIND_INTEGRATION(): any { return R.once(this, 'KIND_INTEGRATION', () => "integration") }
  static get UNIT_STORE(): any { return R.once(this, 'UNIT_STORE', () => "store") }
  static get CAPABILITIES(): any { return R.once(this, 'CAPABILITIES', () => R.m([Catalog.POS, "نظام الكاشير ونقاط البيع"], ["website", "الموقع الإلكتروني"], ["marketing_tools", "أدوات التسويق"], ["loyalty", "برنامج الولاء"], ["whatsapp", "إشعارات واتساب"], [Catalog.GIFT_ORDERS, "الهدايا والطلبات المخصّصة"], [Catalog.OWN_NUMBER, "ربط واتساب برقم المتجر"], [Catalog.BRANCHES, "فروعٌ فوق سقف الباقة"], [Catalog.WA_BUSINESS_APP, "واتساب بزنس (تطبيق الأعمال)"], [Catalog.WA_API, "واتساب API"], [Catalog.INSTAGRAM, "ربط إنستقرام"])) }
  static get PAID(): any { return R.once(this, 'PAID', () => "paid") }
  static get BRANCHES(): any { return R.once(this, 'BRANCHES', () => "branches") }
  static get UNIT_BRANCH(): any { return R.once(this, 'UNIT_BRANCH', () => "branch") }
  static get QUOTE(): any { return R.once(this, 'QUOTE', () => "quote") }
  static get ELIGIBLE(): any { return R.once(this, 'ELIGIBLE', () => "eligible") }
  static get OWN_NUMBER(): any { return R.once(this, 'OWN_NUMBER', () => "whatsapp_own_number") }
  static get FREE(): any { return R.once(this, 'FREE', () => "free") }
  static get UNIT_USAGE(): any { return R.once(this, 'UNIT_USAGE', () => "usage") }
  static get POS(): any { return R.once(this, 'POS', () => "pos") }
  static get GIFT_ORDERS(): any { return R.once(this, 'GIFT_ORDERS', () => "gift_orders") }
  static get WA_BUSINESS_APP(): any { return R.once(this, 'WA_BUSINESS_APP', () => "whatsapp_business_app") }
  static get INSTAGRAM(): any { return R.once(this, 'INSTAGRAM', () => "instagram") }
  static get DESCRIPTIONS(): any { return R.once(this, 'DESCRIPTIONS', () => R.m([Catalog.POS, "البيع من صندوق المحلّ وإصدار الإيصالات ومتابعة جلسات الكاشير."], ["website", "متجرٌ إلكترونيٌّ باسمك يستقبل طلبات زبائنك وتديرها من لوحتك."], ["marketing_tools", "الكوبونات والعروض وتقييمات العملاء."], ["loyalty", "نقاطٌ يجمعها عملاؤك من مشترياتهم ويستبدلونها عند الصندوق."], ["whatsapp", "إرسال حالة الطلب إلى العميل عبر واتساب."], [Catalog.GIFT_ORDERS, "طلبات الإهداء ببيانات المستلم ومناسبته، والطلبات المخصّصة بحقولها."], [Catalog.OWN_NUMBER, "إرسال رسائل متجرك من رقم واتساب الخاص به بدل الرقم المشترك."], [Catalog.BRANCHES, "فروعٌ فوق حدّ الفروع في باقتك."], [Catalog.WA_BUSINESS_APP, "ربط رقم تطبيق واتساب للأعمال الخاص بمتجرك وإدارة محادثاته."], [Catalog.WA_API, "ربط واتساب API الخاص بمتجرك للقوالب والحملات والردود الآلية."], [Catalog.INSTAGRAM, "ربط حساب إنستقرام الخاص بمتجرك وإدارة رسائله."])) }
  static get FEATURE_KEYS(): any { return R.once(this, 'FEATURE_KEYS', () => R.l(Catalog.POS, "website", "marketing_tools", "loyalty", "whatsapp")) }
  static get CYCLES(): any { return R.once(this, 'CYCLES', () => R.l("monthly", "semiannual", "yearly")) }
  static get MAX_QUANTITY(): any { return R.once(this, 'MAX_QUANTITY', () => 50) }
  static get INTEGRATIONS(): any { return R.once(this, 'INTEGRATIONS', () => R.l(Catalog.WA_BUSINESS_APP, Catalog.WA_API, Catalog.INSTAGRAM)) }
  static get SEPARATE_NOTES(): any { return R.once(this, 'SEPARATE_NOTES', () => R.m([Catalog.WA_BUSINESS_APP, "خدمةٌ باشتراكٍ مستقلّ عن باقتك — ليست ضمنها ولا مجّانيّة."], [Catalog.WA_API, "خدمةٌ باشتراكٍ مستقلّ عن باقتك — ورسومُ الرسائل تُدفع لـMeta مباشرةً ولا تدخل في الاشتراك."], [Catalog.INSTAGRAM, "خدمةٌ باشتراكٍ مستقلّ عن باقتك — ليست ضمنها ولا مجّانيّة."])) }

  static capabilityOptions(): any {

return F.array_map((($key: any): any => R.m(["key", $key], ["label", F.__(R.at(Catalog.CAPABILITIES, $key))])), F.array_keys(Catalog.CAPABILITIES));
  }

  static counted($unit: any): any {
$unit = R.s($unit); 
return !R.same($unit, Catalog.UNIT_STORE);
  }

  static cycleLabel($cycle: any): any {
let _t1: any; if ($cycle != null) $cycle = R.s($cycle); 
return (_t1 = $cycle, (_t1 === "yearly") ? "سنويًّا" : (_t1 === "semiannual") ? "نصف سنويًّا" : "شهريًّا");
  }

  static describe($addon: any, $en: any): any {
let $own: any, $fallback: any; $en = R.t($en); 
$own = ((R.t($en) && F.filled(R.prop($addon, "description_en"))) ? R.prop($addon, "description_en") : R.prop($addon, "description"));
if (F.filled($own)) {
return $own;
}
$fallback = (R.at(Catalog.DESCRIPTIONS, (R.prop($addon, "capability") ?? "")) ?? null);
return (($fallback == null) ? null : F.__($fallback));
  }

  static async newCode(): Promise<any> {
let $i: any, $code: any; 
L1: for (($i = 0); (R.cmp($i, 5) < 0); (($i = R.num($i) + 1) - 1)) {
$code = ("addon_" + R.s(Str.lower(R.s(Str.ulid()))));
if (!R.t((await R.call(SubscriptionAddon.query().where("code", $code), "exists", [])))) {
return $code;
}
}
R.raise(new RuntimeException("subscription add-on code: no free code after 5 tries"));
  }

  static prices($addon: any): any {

return Plan.cyclePrices(R.prop($addon, "monthly_price"), R.prop($addon, "semiannual_price"), R.prop($addon, "yearly_price"));
  }

  static unitPrice($addon: any, $cycle: any): any {
$cycle = R.s($cycle); 
return (R.at(Catalog.prices($addon), $cycle) ?? R.num(R.prop($addon, "monthly_price")));
  }
}
R.register(Catalog)

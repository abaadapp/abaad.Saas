// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SubscriptionAddon } from './SubscriptionAddon.js'
import { R, Str, RuntimeException } from '../../runtime/index.js'

export class Catalog {
  static fqcn = "App\\Support\\Addons\\Catalog"
  static get FEATURE_KEYS(): any { return R.once(this, 'FEATURE_KEYS', () => R.l(Catalog.POS, "website", "marketing_tools", "loyalty", "whatsapp")) }
  static get POS(): any { return R.once(this, 'POS', () => "pos") }
  static get GIFT_ORDERS(): any { return R.once(this, 'GIFT_ORDERS', () => "gift_orders") }
  static get WA_API(): any { return R.once(this, 'WA_API', () => "whatsapp_api") }
  static get OWN_NUMBER(): any { return R.once(this, 'OWN_NUMBER', () => "whatsapp_own_number") }
  static get CAPABILITIES(): any { return R.once(this, 'CAPABILITIES', () => R.m([Catalog.POS, "نظام الكاشير ونقاط البيع"], ["website", "الموقع الإلكتروني"], ["marketing_tools", "أدوات التسويق"], ["loyalty", "برنامج الولاء"], ["whatsapp", "إشعارات واتساب"], [Catalog.GIFT_ORDERS, "الهدايا والطلبات المخصّصة"], [Catalog.OWN_NUMBER, "ربط واتساب برقم المتجر"], [Catalog.BRANCHES, "فروعٌ فوق سقف الباقة"], [Catalog.WA_BUSINESS_APP, "واتساب بزنس (تطبيق الأعمال)"], [Catalog.WA_API, "واتساب API"], [Catalog.INSTAGRAM, "ربط إنستقرام"])) }
  static get WA_BUSINESS_APP(): any { return R.once(this, 'WA_BUSINESS_APP', () => "whatsapp_business_app") }
  static get BRANCHES(): any { return R.once(this, 'BRANCHES', () => "branches") }
  static get INSTAGRAM(): any { return R.once(this, 'INSTAGRAM', () => "instagram") }
  static get INCLUDED(): any { return R.once(this, 'INCLUDED', () => "included") }
  static get ELIGIBLE(): any { return R.once(this, 'ELIGIBLE', () => "eligible") }
  static get PAID(): any { return R.once(this, 'PAID', () => "paid") }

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
}
R.register(Catalog)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppLinkCheck {
  static fqcn = "App\\Support\\WhatsAppLinkCheck"
  static get WRONG_APP(): any { return R.once(this, 'WRONG_APP', () => "wrong_app") }
  static get INVALID_TOKEN(): any { return R.once(this, 'INVALID_TOKEN', () => "invalid_token") }
  static get UNVERIFIABLE(): any { return R.once(this, 'UNVERIFIABLE', () => "unverifiable") }
  static get MISSING_SCOPES(): any { return R.once(this, 'MISSING_SCOPES', () => "missing_scopes") }
  static get WABA_NOT_GRANTED(): any { return R.once(this, 'WABA_NOT_GRANTED', () => "waba_not_granted") }
  static get NUMBER_NOT_IN_WABA(): any { return R.once(this, 'NUMBER_NOT_IN_WABA', () => "number_not_in_waba") }
  static get NUMBER_TAKEN(): any { return R.once(this, 'NUMBER_TAKEN', () => "number_taken") }
  static get COEXISTENCE_NOT_CHOSEN(): any { return R.once(this, 'COEXISTENCE_NOT_CHOSEN', () => "coexistence_not_chosen") }
  static get NOT_ON_BUSINESS_APP(): any { return R.once(this, 'NOT_ON_BUSINESS_APP', () => "not_on_business_app") }
  static get NUMBER_TYPE_UNKNOWN(): any { return R.once(this, 'NUMBER_TYPE_UNKNOWN', () => "number_type_unknown") }
  static get SUBSCRIPTION_UNVERIFIABLE(): any { return R.once(this, 'SUBSCRIPTION_UNVERIFIABLE', () => "subscription_unverifiable") }
  static get SUBSCRIPTION_UNPROVEN(): any { return R.once(this, 'SUBSCRIPTION_UNPROVEN', () => "subscription_unproven") }
  static get OVERRIDE(): any { return R.once(this, 'OVERRIDE', () => "override") }
  static get INCOMPLETE(): any { return R.once(this, 'INCOMPLETE', () => R.l(WhatsAppLinkCheck.MISSING_SCOPES, WhatsAppLinkCheck.WABA_NOT_GRANTED, WhatsAppLinkCheck.NUMBER_NOT_IN_WABA)) }
  static get NOT_SUBSCRIBED(): any { return R.once(this, 'NOT_SUBSCRIBED', () => "not_subscribed") }
  static get ROUTING_ELSEWHERE(): any { return R.once(this, 'ROUTING_ELSEWHERE', () => "not_primary") }
  static get SUBSCRIBED(): any { return R.once(this, 'SUBSCRIBED', () => "subscribed") }

  static appId(): any {

return R.s(F.config("whatsapp.app_id"));
  }

  static expectedApp($connection: any): any {

if ((($connection != null) && R.t(WhatsAppOwnApp.is($connection)))) {
return R.m(["id", R.s(R.prop($connection, "token_app_id"))], ["secret", R.prop($connection, "app_secret")], ["callback", WhatsAppOwnApp.callbackUrl($connection)]);
}
return R.m(["id", WhatsAppLinkCheck.appId()], ["secret", null], ["callback", R.s(F.route("webhooks.whatsapp"))]);
  }

  static say($problem: any): any {
let _t1: any; $problem = R.s($problem); 
return (_t1 = $problem, (R.same(_t1, WhatsAppLinkCheck.WRONG_APP)) ? F.__("هذا الرمز صادرٌ من تطبيق ميتا آخر لا من تطبيق أبعاد (Abaad Messaging) — فلا تصلنا به رسائل زبائنك ولا حالاتها. اربط رقمك من زرّ «ربط واتساب API» في أبعاد واختر حسابك ورقمك نفسيهما: يبقى الرقم والحساب ملكك، ولا يُطلب منك ترك تطبيقك.") : (R.same(_t1, WhatsAppLinkCheck.INVALID_TOKEN)) ? F.__("الرمز منتهٍ أو مسحوب عند ميتا — أعد الربط.") : (R.same(_t1, WhatsAppLinkCheck.UNVERIFIABLE)) ? F.__("تعذّر الوصول إلى ميتا للتحقّق من التفويض — أعد المحاولة بعد قليل.") : (R.same(_t1, WhatsAppLinkCheck.MISSING_SCOPES)) ? F.__("التفويض ناقص — أعد الربط واقبل كلّ الأذونات المطلوبة.") : (R.same(_t1, WhatsAppLinkCheck.WABA_NOT_GRANTED)) ? F.__("لم نتعرّف على حساب واتساب للأعمال الذي مُنحنا إدارته — أعد الربط.") : (R.same(_t1, WhatsAppLinkCheck.NUMBER_NOT_IN_WABA)) ? F.__("الرقم الذي اخترته ليس ضمن حسابك عند ميتا — أعد الربط.") : (R.same(_t1, WhatsAppLinkCheck.NUMBER_TAKEN)) ? F.__("هذا الرقم مربوطٌ بحسابٍ آخر.") : (R.same(_t1, WhatsAppLinkCheck.COEXISTENCE_NOT_CHOSEN)) ? F.__("هذا الرقم يعمل على تطبيق واتساب للأعمال في الهاتف. لم يُربط: التعايش مع التطبيق لا يُستعمل إلّا باختيارٍ صريح.") : (R.same(_t1, WhatsAppLinkCheck.NOT_ON_BUSINESS_APP)) ? F.__("هذا الرقم ليس على تطبيق واتساب للأعمال — لم يُربط ولم يتغيّر شيء. ثبّت التطبيق على هاتفك وسجّل رقمك فيه، ثم أعد الربط.") : (R.same(_t1, WhatsAppLinkCheck.NUMBER_TYPE_UNKNOWN)) ? F.__("تعذّر التأكّد من نوع هذا الرقم عند ميتا (رقم Cloud API مستقل أم على تطبيق واتساب للأعمال) — لم يُربط ولم يتغيّر شيء. أعد المحاولة بعد قليل.") : (R.same(_t1, WhatsAppLinkCheck.SUBSCRIPTION_UNVERIFIABLE)) ? F.__("تعذّر التحقّق من اشتراك تطبيق أبعاد في إشعارات حسابك عند ميتا — لم يُحفظ الربط ولم يتغيّر شيء. أعد المحاولة بعد قليل.") : (R.same(_t1, WhatsAppLinkCheck.SUBSCRIPTION_UNPROVEN)) ? F.__("لم يثبت اشتراك أبعاد في إشعارات هذا الحساب — بقي ربطك الحاليّ كما هو.") : F.__("تعذّر إكمال الربط مع ميتا — أعد المحاولة."));
  }
}
R.register(WhatsAppLinkCheck)

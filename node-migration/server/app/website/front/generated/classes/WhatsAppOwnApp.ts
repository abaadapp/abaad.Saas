// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppLinkCheck } from './WhatsAppLinkCheck.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppOwnApp {
  static fqcn = "App\\Support\\WhatsAppOwnApp"
  static get FUNDING_CHANGED(): any { return R.once(this, 'FUNDING_CHANGED', () => "billing_funding_changed") }
  static get BILLED_TO_ABAAD(): any { return R.once(this, 'BILLED_TO_ABAAD', () => "billed_to_abaad") }
  static get PARTNER_OWNED(): any { return R.once(this, 'PARTNER_OWNED', () => "billing_partner_owned") }
  static get ACCOUNT_TAKEN(): any { return R.once(this, 'ACCOUNT_TAKEN', () => "messaging_account_taken") }
  static get NO_PAYMENT_METHOD(): any { return R.once(this, 'NO_PAYMENT_METHOD', () => "billing_no_payment_method") }
  static get ACCOUNT_UNBOUND(): any { return R.once(this, 'ACCOUNT_UNBOUND', () => "messaging_account_unbound") }
  static get AMBIGUOUS_ACCOUNT(): any { return R.once(this, 'AMBIGUOUS_ACCOUNT', () => "messaging_account_ambiguous") }
  static get BILLING_CONFIRMED(): any { return R.once(this, 'BILLING_CONFIRMED', () => "confirmed") }
  static get TYPE(): any { return R.once(this, 'TYPE', () => "own_app") }
  static get ABAAD_APP(): any { return R.once(this, 'ABAAD_APP', () => "abaad_app_not_allowed") }
  static get OTHER_APP(): any { return R.once(this, 'OTHER_APP', () => "own_app_other_app") }
  static get APP_UNREADABLE(): any { return R.once(this, 'APP_UNREADABLE', () => "own_app_unreadable") }
  static get TOKEN_EXPIRES(): any { return R.once(this, 'TOKEN_EXPIRES', () => "token_expires") }
  static get ON_PHONE_APP(): any { return R.once(this, 'ON_PHONE_APP', () => "own_app_on_phone_app") }
  static get AWAITS_BILLING(): any { return R.once(this, 'AWAITS_BILLING', () => "billing_unproven") }
  static get SHARED_WITH_ABAAD(): any { return R.once(this, 'SHARED_WITH_ABAAD', () => "billing_shared_with_abaad") }
  static get EVIDENCE_OTHER_ACCOUNT(): any { return R.once(this, 'EVIDENCE_OTHER_ACCOUNT', () => "billing_evidence_other_account") }

  static awaitsBilling($connection: any): any {

return (R.t(WhatsAppOwnApp.holds($connection)) && !R.t(WhatsAppOwnApp.billed($connection)));
  }

  static billed($connection: any): any {

return (R.t(WhatsAppOwnApp.is($connection)) && R.same(R.prop($connection, "billing_state"), WhatsAppOwnApp.BILLING_CONFIRMED));
  }

  static holds($connection: any): any {

return (R.t(WhatsAppOwnApp.is($connection)) && !R.same(R.prop($connection, "status"), WhatsAppConnection.INACTIVE));
  }

  static is($connection: any): any {

return (($connection != null) && R.same(R.prop($connection, "link_type"), WhatsAppOwnApp.TYPE));
  }

  static namesAccount(): any {
let $version: any, $since: any; 
$version = F.ltrim(R.s(F.config("whatsapp.api_version")), "v");
$since = F.ltrim(R.s(F.config("whatsapp.messaging_account_since", "v22.0")), "v");
return ((R.t(F.config("whatsapp.messaging_account_param", true)) && (F.preg_match("/^\\d+(\\.\\d+)?$/", $version) === 1)) && R.t(F.version_compare($version, $since, ">=")));
  }

  static say($problem: any): any {
let _t1: any; $problem = R.s($problem); 
return (_t1 = $problem, (R.same(_t1, WhatsAppOwnApp.ABAAD_APP)) ? F.__("هذا معرّف تطبيق أبعاد — اربط بتطبيقك أنت على Meta، فالرقم والحساب والفوترة لك.") : (R.same(_t1, WhatsAppOwnApp.OTHER_APP)) ? F.__("الرمز صادرٌ من تطبيقٍ غير الذي كتبت معرّفه — أنشئ الرمز من تطبيقك نفسه.") : (R.same(_t1, WhatsAppOwnApp.APP_UNREADABLE)) ? F.__("تعذّر التحقّق من الرمز بمعرّف تطبيقك وسرّه — تأكّد من App ID وApp Secret، ومن أنّ الرمز صادرٌ من هذا التطبيق ولم يُسحب.") : (R.same(_t1, WhatsAppOwnApp.TOKEN_EXPIRES)) ? F.__("هذا رمزٌ مؤقّت ينتهي — أنشئ رمز «مستخدم نظام» لا ينتهي من إعدادات حسابك في Meta.") : (R.same(_t1, WhatsAppOwnApp.BILLED_TO_ABAAD)) ? F.__("هذا الحساب تُحتسب رسائله على أبعاد لا عليك — اربط حساب واتساب للأعمال الذي يملكه نشاطك ووسيلة دفعه.") : (R.same(_t1, WhatsAppOwnApp.ON_PHONE_APP)) ? F.__("هذا الرقم يعمل على تطبيق واتساب للأعمال في الهاتف. الربط بتطبيقك يحتاج رقمًا ليس على تطبيق الهاتف — والتعايش لا تتيحه ميتا إلّا عبر شريكٍ تقنيّ.") : (R.same(_t1, WhatsAppOwnApp.AWAITS_BILLING)) ? F.__("لم يُراجَع بعدُ دليلٌ من ميتا على أنّ رسائل هذا الحساب تُحتسب على التاجر.") : (R.same(_t1, WhatsAppOwnApp.NO_PAYMENT_METHOD)) ? F.__("ميتا تقول إنّ هذا الحساب بلا وسيلة دفع — تُضاف من «الفوترة والمدفوعات» في حساب أعمال التاجر ثمّ يُراجَع الدليل.") : (R.same(_t1, WhatsAppOwnApp.SHARED_WITH_ABAAD)) ? F.__("هذا الحساب مشارَكٌ مع نشاط أبعاد عند ميتا — تُزال المشاركة أوّلًا، فحسابُ التاجر لا يُشارَك مع أبعاد.") : (R.same(_t1, WhatsAppOwnApp.PARTNER_OWNED)) ? F.__("هذا الحساب يملكه شريكٌ نيابةً عن التاجر — قد يدفع عنه الشريك. يُربط حسابٌ يملكه نشاط التاجر نفسه.") : (R.same(_t1, WhatsAppOwnApp.AMBIGUOUS_ACCOUNT)) ? F.__("لا يُعرف بأمان على أيّ حساب رسائل تُحتسب رسائل هذا الرقم — رمزك يصل على الرقم أكثر من حساب، ولا يُسمّى الحساب في الرسالة على إصدار الواجهة الحاليّ. لا تخرج رسالة حتى يُحسم.") : (R.same(_t1, WhatsAppOwnApp.ACCOUNT_UNBOUND)) ? F.__("رمزك لم يعد يُرسل من حساب الرسائل هذا، أو الرقم لم يعد فيه — راجع صلاحيّات «مستخدم النظام» في حسابك ثمّ أعد الربط.") : (R.same(_t1, WhatsAppOwnApp.ACCOUNT_TAKEN)) ? F.__("حساب الرسائل هذا مربوطٌ لمتجرٍ آخر عندنا — لكلّ متجرٍ حسابُ رسائله ووسيلةُ دفعه. اربط حساب الرسائل الذي يملكه نشاطك.") : (R.same(_t1, WhatsAppOwnApp.FUNDING_CHANGED)) ? F.__("تبدّلت وسيلة الدفع على هذا الحساب بعد مراجعة دليله — يُراجَع دليلٌ جديد قبل أن يعود الإرسال.") : (R.same(_t1, WhatsAppOwnApp.EVIDENCE_OTHER_ACCOUNT)) ? F.__("الدليل ليس لحساب الرسائل المربوط — طابِق معرّف الحساب في صفحة ميتا لا اسم النشاط.") : WhatsAppLinkCheck.say($problem));
  }

  static async sendAccount($connection: any): Promise<any> {
let $reviewed: any, $reach: any; 
if (!R.t(WhatsAppOwnApp.is($connection))) {
return (await WhatsAppBillingLock.sendAccount($connection));
}
$reviewed = R.s((R.at(R.arr(R.prop($connection, "billing_evidence")), "waba_id") ?? ""));
if (((!R.t(WhatsAppOwnApp.billed($connection)) || F.blank(R.prop($connection, "waba_id"))) || !R.same($reviewed, R.s(R.prop($connection, "waba_id"))))) {
return R.m(["account", null], ["problem", WhatsAppOwnApp.AWAITS_BILLING]);
}
if (R.t(WhatsAppOwnApp.namesAccount())) {
return R.m(["account", R.s(R.prop($connection, "waba_id"))], ["problem", null]);
}
$reach = (R.at(R.arr((R.at(R.arr(R.prop($connection, "metadata")), "billing_facts") ?? R.l())), "reach") ?? null);
return (($reach === 1) ? R.m(["account", null], ["problem", null]) : R.m(["account", null], ["problem", WhatsAppOwnApp.AMBIGUOUS_ACCOUNT]));
  }
}
R.register(WhatsAppOwnApp)

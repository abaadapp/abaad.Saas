// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class Crm {
  static fqcn = "App\\Support\\Crm"
  static get STAGES(): any { return R.once(this, 'STAGES', () => R.l(Crm.NEW, Crm.CONTACTED, Crm.INTERESTED, Crm.QUALIFIED, Crm.TRIAL, Crm.QUOTATION, Crm.DECISION, Crm.WON, Crm.LOST)) }
  static get SOURCE_MANUAL(): any { return R.once(this, 'SOURCE_MANUAL', () => "manual") }
  static get ACTIVE(): any { return R.once(this, 'ACTIVE', () => "active") }
  static get SOURCE_WEBSITE(): any { return R.once(this, 'SOURCE_WEBSITE', () => "website") }
  static get SOURCE_WHATSAPP(): any { return R.once(this, 'SOURCE_WHATSAPP', () => "whatsapp") }
  static get NEW(): any { return R.once(this, 'NEW', () => "new") }
  static get CONTACTED(): any { return R.once(this, 'CONTACTED', () => "contacted") }
  static get INTERESTED(): any { return R.once(this, 'INTERESTED', () => "interested") }
  static get QUALIFIED(): any { return R.once(this, 'QUALIFIED', () => "qualified") }
  static get TRIAL(): any { return R.once(this, 'TRIAL', () => "trial") }
  static get QUOTATION(): any { return R.once(this, 'QUOTATION', () => "quotation") }
  static get DECISION(): any { return R.once(this, 'DECISION', () => "decision") }
  static get WON(): any { return R.once(this, 'WON', () => "won") }
  static get LOST(): any { return R.once(this, 'LOST', () => "lost") }
  static get SOURCES(): any { return R.once(this, 'SOURCES', () => R.l(Crm.SOURCE_WHATSAPP, "phone", Crm.SOURCE_MANUAL, Crm.SOURCE_WEBSITE, "referral", "instagram")) }
  static get LOST_REASONS(): any { return R.once(this, 'LOST_REASONS', () => R.l("price", "competitor", "missing_feature", "not_ready", "no_response", "other")) }
  static get CONVERTED(): any { return R.once(this, 'CONVERTED', () => "converted") }
  static get LOST_STATUS(): any { return R.once(this, 'LOST_STATUS', () => "lost") }

  static lostReasonLabel($reason: any): any {
let _t1: any; $reason = R.s($reason); 
return F.__((_t1 = $reason, (_t1 === "price") ? "السعر" : (_t1 === "competitor") ? "اختار منافسًا" : (_t1 === "missing_feature") ? "ميزة مطلوبة غير متوفرة" : (_t1 === "not_ready") ? "ليس الوقت المناسب" : (_t1 === "no_response") ? "لم يرد" : (_t1 === "other") ? "أخرى" : $reason));
  }

  static async options($values: any, $label: any): Promise<any> {

return (await F.array_map((async ($v: any) => { $v = R.s($v); return R.m(["value", $v], ["label", (await R.fn($label)($v))]) }), $values));
  }

  static sourceLabel($source: any): any {
let _t1: any; $source = R.s($source); 
return F.__((_t1 = $source, (R.same(_t1, Crm.SOURCE_WHATSAPP)) ? "واتساب" : (_t1 === "phone") ? "اتصال هاتفي" : (R.same(_t1, Crm.SOURCE_MANUAL)) ? "إدخال يدوي" : (_t1 === "website") ? "الموقع الإلكتروني" : (_t1 === "referral") ? "ترشيح" : (_t1 === "instagram") ? "إنستغرام" : $source));
  }

  static stageLabel($stage: any): any {
let _t1: any; $stage = R.s($stage); 
return F.__((_t1 = $stage, (R.same(_t1, Crm.NEW)) ? "جديد" : (R.same(_t1, Crm.CONTACTED)) ? "تم التواصل" : (R.same(_t1, Crm.INTERESTED)) ? "مهتم" : (R.same(_t1, Crm.QUALIFIED)) ? "مؤهل" : (R.same(_t1, Crm.TRIAL)) ? "تجربة" : (R.same(_t1, Crm.QUOTATION)) ? "عرض سعر" : (R.same(_t1, Crm.DECISION)) ? "قرار" : (R.same(_t1, Crm.WON)) ? "تم الاشتراك" : (R.same(_t1, Crm.LOST)) ? "مفقود" : $stage));
  }

  static stageTone($stage: any): any {
let _t1: any; $stage = R.s($stage); 
return (_t1 = $stage, (R.same(_t1, Crm.NEW)) ? "info" : (R.same(_t1, Crm.CONTACTED) || R.same(_t1, Crm.INTERESTED)) ? "primary" : (R.same(_t1, Crm.QUALIFIED) || R.same(_t1, Crm.TRIAL)) ? "warning" : (R.same(_t1, Crm.QUOTATION) || R.same(_t1, Crm.DECISION)) ? "warning" : (R.same(_t1, Crm.WON)) ? "success" : (R.same(_t1, Crm.LOST)) ? "danger" : "gray");
  }

  static statusFor($stage: any): any {
let _t1: any; $stage = R.s($stage); 
return (_t1 = $stage, (R.same(_t1, Crm.WON)) ? Crm.CONVERTED : (R.same(_t1, Crm.LOST)) ? Crm.LOST_STATUS : Crm.ACTIVE);
  }
}
R.register(Crm)

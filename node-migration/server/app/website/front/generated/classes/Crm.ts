// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class Crm {
  static fqcn = "App\\Support\\Crm"
  static get SOURCE_WEBSITE(): any { return R.once(this, 'SOURCE_WEBSITE', () => "website") }
  static get SOURCE_WHATSAPP(): any { return R.once(this, 'SOURCE_WHATSAPP', () => "whatsapp") }
  static get SOURCE_MANUAL(): any { return R.once(this, 'SOURCE_MANUAL', () => "manual") }
  static get SOURCES(): any { return R.once(this, 'SOURCES', () => R.l(Crm.SOURCE_WHATSAPP, "phone", Crm.SOURCE_MANUAL, Crm.SOURCE_WEBSITE, "referral", "instagram")) }
  static get ACTIVE(): any { return R.once(this, 'ACTIVE', () => "active") }
  static get NEW(): any { return R.once(this, 'NEW', () => "new") }

  static sourceLabel($source: any): any {
let _t1: any; $source = R.s($source); 
return F.__((_t1 = $source, (R.same(_t1, Crm.SOURCE_WHATSAPP)) ? "واتساب" : (_t1 === "phone") ? "اتصال هاتفي" : (R.same(_t1, Crm.SOURCE_MANUAL)) ? "إدخال يدوي" : (_t1 === "website") ? "الموقع الإلكتروني" : (_t1 === "referral") ? "ترشيح" : (_t1 === "instagram") ? "إنستغرام" : $source));
  }
}
R.register(Crm)

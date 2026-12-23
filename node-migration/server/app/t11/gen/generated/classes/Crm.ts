// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Crm {
  static fqcn = "App\\Support\\Crm"
  static get SOURCE_WHATSAPP(): any { return R.once(this, 'SOURCE_WHATSAPP', () => "whatsapp") }
  static get LOST(): any { return R.once(this, 'LOST', () => "lost") }
  static get CONTACTED(): any { return R.once(this, 'CONTACTED', () => "contacted") }
  static get ACTIVE(): any { return R.once(this, 'ACTIVE', () => "active") }
  static get SOURCE_MANUAL(): any { return R.once(this, 'SOURCE_MANUAL', () => "manual") }
  static get SOURCES(): any { return R.once(this, 'SOURCES', () => R.l(Crm.SOURCE_WHATSAPP, "phone", Crm.SOURCE_MANUAL, Crm.SOURCE_WEBSITE, "referral", "instagram")) }
  static get NEW(): any { return R.once(this, 'NEW', () => "new") }
  static get SOURCE_WEBSITE(): any { return R.once(this, 'SOURCE_WEBSITE', () => "website") }
}
R.register(Crm)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class SetLocale {
  static fqcn = "App\\Http\\Middleware\\SetLocale"
  static get SUPPORTED(): any { return R.once(this, 'SUPPORTED', () => R.l("ar", "en")) }
}
R.register(SetLocale)

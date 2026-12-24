// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Cheques {
  static fqcn = "App\\Support\\Cheques"
  static get BOUNCED(): any { return R.once(this, 'BOUNCED', () => "مرتجع") }
  static get CLEARED(): any { return R.once(this, 'CLEARED', () => "محصَّل") }
}
R.register(Cheques)

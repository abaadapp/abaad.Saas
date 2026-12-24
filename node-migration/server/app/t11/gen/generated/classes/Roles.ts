// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Roles {
  static fqcn = "App\\Support\\Roles"
  static get PLATFORM(): any { return R.once(this, 'PLATFORM', () => R.l("super_admin", "platform_sales")) }
}
R.register(Roles)

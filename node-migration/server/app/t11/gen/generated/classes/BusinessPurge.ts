// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class BusinessPurge {
  static fqcn = "App\\Support\\BusinessPurge"

  static enabled(): any {

return R.t(F.config("purge.enabled", false));
  }
}
R.register(BusinessPurge)

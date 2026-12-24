// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class GoogleBusiness {
  static fqcn = "App\\Support\\GoogleBusiness"

  static configured(): any {
let $key: any; 
L1: for (const [, v1] of R.each(R.l("client_id", "client_secret", "redirect"))) {
$key = v1;
if (F.blank(F.config(("services.google_business." + R.s($key))))) {
return false;
}
}
return true;
  }
}
R.register(GoogleBusiness)

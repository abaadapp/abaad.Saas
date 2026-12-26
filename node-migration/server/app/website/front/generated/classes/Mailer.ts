// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class Mailer {
  static fqcn = "App\\Support\\Mailer"
  static get SINKS(): any { return R.once(this, 'SINKS', () => R.l("log", "array", "null")) }

  static configured(): any {
let $driver: any, $keys: any; 
$driver = R.s(F.config("mail.default"));
if (F.in_array($driver, Mailer.SINKS, true)) {
return false;
}
if ((($driver === "smtp") && F.blank(F.config("mail.mailers.smtp.host")))) {
return false;
}
$keys = R.m(["resend", "services.resend.key"], ["postmark", "services.postmark.key"]);
if (((R.at($keys, $driver) != null) && F.blank(F.config(R.at($keys, $driver))))) {
return false;
}
return true;
  }
}
R.register(Mailer)

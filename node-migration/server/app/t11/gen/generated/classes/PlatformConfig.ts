// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class PlatformConfig {
  static fqcn = "App\\Support\\PlatformConfig"

  static mailStatus(): any {
let $mailer: any; 
$mailer = R.s(F.config("mail.default"));
return R.m(["mailer", $mailer], ["host", R.s((F.config(("" + "mail.mailers." + R.s($mailer) + ".host")) ?? ""))], ["port", F.config(("" + "mail.mailers." + R.s($mailer) + ".port"))], ["fromAddress", R.s(F.config("mail.from.address"))], ["fromName", R.s(F.config("mail.from.name"))], ["delivers", !F.in_array($mailer, R.l("log", "array", "null"), true)]);
  }
}
R.register(PlatformConfig)

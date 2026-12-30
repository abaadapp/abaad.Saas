// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Mailer } from './Mailer.js'
import { R, F } from '../../runtime/index.js'

export class PasswordPolicy {
  static fqcn = "App\\Support\\PasswordPolicy"

  static recoveryOpen(): any {

return ((F.config("auth.recovery_by_mail") === true) && R.t(Mailer.configured()));
  }
}
R.register(PasswordPolicy)

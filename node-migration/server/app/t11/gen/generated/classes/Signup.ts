// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Signup {
  static fqcn = "App\\Support\\Signup"
  static get TEAM_SIZE(): any { return R.once(this, 'TEAM_SIZE', () => "team_size") }
  static get TRIAL_DAYS(): any { return R.once(this, 'TRIAL_DAYS', () => 14) }
}
R.register(Signup)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class SignupRequests {
  static fqcn = 'App\\Support\\Signup\\SignupRequests'
  static get CANCELLED(): any {
    return R.once(this, 'CANCELLED', () => 'cancelled')
  }
}
R.register(SignupRequests)

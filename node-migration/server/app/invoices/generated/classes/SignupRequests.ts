// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class SignupRequests {
  static fqcn = 'App\\Support\\Signup\\SignupRequests'
  static get CANCELLED(): any {
    return R.once(this, 'CANCELLED', () => 'cancelled')
  }
}
R.register(SignupRequests)

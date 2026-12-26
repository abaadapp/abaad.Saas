// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class TillTicket {
  static fqcn = 'App\\Support\\TillTicket'
  static get REVIEW_SUBJECT(): any {
    return R.once(this, 'REVIEW_SUBJECT', () => 'till_review')
  }
  static get UNVERIFIED(): any {
    return R.once(this, 'UNVERIFIED', () => 'unverified')
  }
}
R.register(TillTicket)

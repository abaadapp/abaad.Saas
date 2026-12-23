// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class PrintJobs {
  static fqcn = 'App\\Support\\PrintJobs'
  static get CLAIM_SECONDS(): any {
    return R.once(this, 'CLAIM_SECONDS', () => 180)
  }
}
R.register(PrintJobs)

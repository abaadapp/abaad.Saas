// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class Cheques {
  static fqcn = 'App\\Support\\Cheques'
  static get BOUNCED(): any {
    return R.once(this, 'BOUNCED', () => 'مرتجع')
  }
  static get PENDING(): any {
    return R.once(this, 'PENDING', () => 'تحت التحصيل')
  }
  static get METHOD(): any {
    return R.once(this, 'METHOD', () => 'شيك')
  }
  static get CLEARED(): any {
    return R.once(this, 'CLEARED', () => 'محصَّل')
  }
  static get ACCOUNT(): any {
    return R.once(this, 'ACCOUNT', () => 'cheques_receivable')
  }
  static get SOURCE_CLEAR(): any {
    return R.once(this, 'SOURCE_CLEAR', () => 'تحصيل شيك')
  }

  static account($businessId: any): any {
    $businessId = R.int($businessId)
    return Cheques.ACCOUNT
  }

  static isCheque($method: any): any {
    if ($method != null) $method = R.s($method)
    return R.same(F.trim(R.s($method)), Cheques.METHOD)
  }
}
R.register(Cheques)

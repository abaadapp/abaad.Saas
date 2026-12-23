// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Catalog {
  static fqcn = 'App\\Support\\Addons\\Catalog'
  static get FEATURE_KEYS(): any {
    return R.once(this, 'FEATURE_KEYS', () =>
      R.l(Catalog.POS, 'website', 'marketing_tools', 'loyalty', 'whatsapp')
    )
  }
  static get POS(): any {
    return R.once(this, 'POS', () => 'pos')
  }
  static get INCLUDED(): any {
    return R.once(this, 'INCLUDED', () => 'included')
  }

  static cycleLabel($cycle: any): any {
    let _t1: any
    if ($cycle != null) $cycle = R.s($cycle)
    return (
      (_t1 = $cycle),
      _t1 === 'yearly' ? 'سنويًّا' : _t1 === 'semiannual' ? 'نصف سنويًّا' : 'شهريًّا'
    )
  }
}
R.register(Catalog)

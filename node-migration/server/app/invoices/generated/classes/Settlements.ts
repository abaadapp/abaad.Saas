// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class Settlements {
  static fqcn = 'App\\Support\\Settlements'
  static get SUPPLIER_SOURCE(): any {
    return R.once(this, 'SUPPLIER_SOURCE', () => 'سداد مورّد')
  }
}
R.register(Settlements)

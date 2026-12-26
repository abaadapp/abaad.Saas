// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Settlements {
  static fqcn = 'App\\Support\\Settlements'
  static get SUPPLIER_SOURCE(): any {
    return R.once(this, 'SUPPLIER_SOURCE', () => 'سداد مورّد')
  }
}
R.register(Settlements)

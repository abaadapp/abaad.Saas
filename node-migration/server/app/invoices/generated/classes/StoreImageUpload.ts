// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class StoreImageUpload {
  static fqcn = 'App\\Support\\Store\\StoreImageUpload'
  static get MAX_SIDE(): any {
    return R.once(this, 'MAX_SIDE', () => 2560)
  }
}
R.register(StoreImageUpload)

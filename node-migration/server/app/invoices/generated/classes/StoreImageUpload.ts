// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class StoreImageUpload {
  static fqcn = 'App\\Support\\Store\\StoreImageUpload'
  static get MAX_SIDE(): any {
    return R.once(this, 'MAX_SIDE', () => 2560)
  }

  static storeShrunk($file: any, $folder: any, $side: any): any {
    $folder = R.s($folder)
    $side = R.int($side)
    return F.store_image($file, $folder, $side)
  }
}
R.register(StoreImageUpload)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class ProductImages {
  static fqcn = "App\\Support\\ProductImages"
  static get MAX_SIDE(): any { return R.once(this, 'MAX_SIDE', () => 1600) }

  static hasRealMain($product: any): any {

return F.filled(R.call($product, "getRawOriginal", ["image"]));
  }
}
R.register(ProductImages)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class ProductName {
  static fqcn = 'App\\Support\\ProductName'

  static display($name: any, $nameEn: any, $locale: any): any {
    if ($name != null) $name = R.s($name)
    if ($nameEn != null) $nameEn = R.s($nameEn)
    $locale = R.s($locale)
    if ($locale === 'en' && F.filled($nameEn)) {
      return R.s($nameEn)
    }
    return R.s($name)
  }
}
R.register(ProductName)

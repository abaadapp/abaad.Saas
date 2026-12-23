// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class ProductName {
  static fqcn = "App\\Support\\ProductName"

  static display($name: any, $nameEn: any, $locale: any): any {
if ($name != null) $name = R.s($name); if ($nameEn != null) $nameEn = R.s($nameEn); $locale = R.s($locale); 
if ((($locale === "en") && F.filled($nameEn))) {
return R.s($nameEn);
}
return R.s($name);
  }

  static other($name: any, $nameEn: any, $locale: any): any {
let $shown: any, $other: any; if ($name != null) $name = R.s($name); if ($nameEn != null) $nameEn = R.s($nameEn); $locale = R.s($locale); 
$shown = ProductName.display($name, $nameEn, $locale);
$other = (R.same($shown, R.s($name)) ? R.s($nameEn) : R.s($name));
return (((F.trim($other) !== "") && !R.same($other, $shown)) ? $other : null);
  }

  static searchable($name: any, $nameEn: any): any {
if ($name != null) $name = R.s($name); if ($nameEn != null) $nameEn = R.s($nameEn); 
return F.trim(((R.s($name) + " ") + R.s($nameEn)));
  }
}
R.register(ProductName)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class ProductDescription {
  static fqcn = "App\\Support\\ProductDescription"

  static display($ar: any, $en: any, $locale: any): any {
if ($ar != null) $ar = R.s($ar); if ($en != null) $en = R.s($en); $locale = R.s($locale); 
$en = F.trim(R.s($en));
if ((($locale === "en") && ($en !== ""))) {
return $en;
}
return F.trim(R.s($ar));
  }

  static online($p: any, $locale: any): any {
$locale = R.s($locale); 
if (!R.t((R.prop($p, "description_web_enabled") ?? true))) {
return "";
}
return ProductDescription.display(R.prop($p, "description"), R.prop($p, "description_en"), $locale);
  }
}
R.register(ProductDescription)

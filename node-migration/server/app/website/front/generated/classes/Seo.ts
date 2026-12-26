// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { MarketingSettings } from './MarketingSettings.js'
import { R, F } from '../../runtime/index.js'

export class Seo {
  static fqcn = "App\\Support\\Seo"

  static measurementId($input: any): any {
let $value: any; if ($input != null) $input = R.s($input); 
$value = F.strtoupper(F.trim(R.s($input)));
return (R.t(F.preg_match("/^G-[A-Z0-9]{4,}$/", $value)) ? $value : null);
  }

  static snippet($measurementId: any): any {
$measurementId = R.s($measurementId); 
return ("" + "<!-- Google tag (gtag.js) -->\n<script async src=\"https://www.googletagmanager.com/gtag/js?id=" + R.s($measurementId) + "\"></script>\n<script>\n  window.dataLayer = window.dataLayer || [];\n  function gtag(){dataLayer.push(arguments);}\n  gtag('js', new Date());\n  gtag('config', '" + R.s($measurementId) + "');\n</script>");
  }

  static async tagFor($businessId: any): Promise<any> {
let $id: any; $businessId = R.int($businessId); 
$id = Seo.measurementId((R.at((await MarketingSettings.group($businessId, "seo")), "ga_measurement_id") ?? null));
return (($id == null) ? null : Seo.snippet($id));
  }
}
R.register(Seo)

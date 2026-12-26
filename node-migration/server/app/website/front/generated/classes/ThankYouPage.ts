// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { MarketingSettings } from './MarketingSettings.js'
import { RibbonTexts } from './RibbonTexts.js'
import { R, F } from '../../runtime/index.js'

export class ThankYouPage {
  static fqcn = "App\\Support\\Store\\ThankYouPage"
  static get FIELDS(): any { return R.once(this, 'FIELDS', () => R.m(["title", "thanks"], ["message", null], ["receipt", "viewReceipt"], ["continue", "continueShopping"])) }

  static key($field: any, $lang: any): any {
$field = R.s($field); $lang = R.s($lang); 
return (("store_thanks_" + R.s($field)) + R.s((($lang === "en") ? "_en" : "")));
  }

  static async texts($businessId: any, $lang: any): Promise<any> {
let $site: any, $system: any, $out: any, $field: any, $fallback: any, $mine: any; $businessId = R.int($businessId); $lang = R.s($lang); 
$lang = (($lang === "en") ? "en" : "ar");
$site = (await MarketingSettings.group($businessId, "website"));
$system = RibbonTexts.for($lang);
$out = R.l();
L1: for (const [k1, v1] of R.each(ThankYouPage.FIELDS)) {
$field = k1;
$fallback = v1;
$mine = F.trim(R.s((R.at($site, (await ThankYouPage.key($field, $lang))) ?? "")));
$out = R.put($out, [$field], R.cp((($mine !== "") ? $mine : (($fallback == null) ? "" : R.s(R.at($system, $fallback))))));
}
return $out;
  }
}
R.register(ThankYouPage)

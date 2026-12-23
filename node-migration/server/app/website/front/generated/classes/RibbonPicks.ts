// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { MarketingSettings } from './MarketingSettings.js'
import { StorePage } from './StorePage.js'
import { ProductList } from './ProductList.js'
import { R, F } from '../../runtime/index.js'

export class RibbonPicks {
  static fqcn = "App\\Support\\Store\\RibbonPicks"
  static get MAX(): any { return R.once(this, 'MAX', () => 8) }
  static get SECTION(): any { return R.once(this, 'SECTION', () => "picks") }

  static allowed($businessId: any): any {
let $list: any; $businessId = R.int($businessId); 
$list = F.array_map("intval", R.arr(F.config("storefront.ribbon_picks_businesses", R.l())));
return F.in_array($businessId, $list, true);
  }

  static async ids($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return StorePage.ids((R.at((await MarketingSettings.group($businessId, "website")), "store_picks") ?? ""), RibbonPicks.MAX);
  }

  static async pick($businessId: any, $shown: any): Promise<any> {
$businessId = R.int($businessId); 
if (!R.t(RibbonPicks.allowed($businessId))) {
return F.collect();
}
return (await ProductList.pick($shown, (await RibbonPicks.ids($businessId))));
  }

  static async title($businessId: any, $lang: any, $t: any): Promise<any> {
let $key: any, $written: any; $businessId = R.int($businessId); $lang = R.s($lang); 
$key = (($lang === "en") ? "store_picks_title_en" : "store_picks_title");
$written = F.trim(R.s((R.at((await MarketingSettings.group($businessId, "website")), $key) ?? "")));
return (($written !== "") ? $written : R.at($t, "picksTitle"));
  }
}
R.register(RibbonPicks)

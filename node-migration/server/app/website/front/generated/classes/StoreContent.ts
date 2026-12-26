// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { StoreSite } from './StoreSite.js'
import { MarketingSettings } from './MarketingSettings.js'
import { R, F } from '../../runtime/index.js'

export class StoreContent {
  static fqcn = "App\\Support\\Store\\StoreContent"
  static get VERSIONED(): any { return R.once(this, 'VERSIONED', () => R.l("store_headline", "store_about", "store_about_en", "store_tagline", "store_tagline_en", "store_hero_title", "store_hero_title_en", "store_hero_sub", "store_hero_sub_en", "store_hero_image", "store_banner_image", "store_about_image", "store_featured", "store_sections", "store_pages", "store_new_arrivals_mode", "store_new_arrivals", "store_shelf_order", "store_block_on", "store_block_title", "store_block_text", "store_block_image", "store_block_cta", "store_block_href", "store_block_title_en", "store_block_text_en", "store_block_cta_en", "store_picks", "store_picks_title", "store_picks_title_en", "store_ribbon_upsells", "store_announcement_ar", "store_announcement_en", "store_announcement_align", "store_shop_nav_categories", "store_collections", "store_visual_bar", "store_shop_row", "store_menu", "store_custom_pages", "store_catalog_fit", "store_hero_image_fit", "store_banner_image_fit", "store_block_image_fit", "store_footer")) }

  static async draft($businessId: any): Promise<any> {
let $site: any; $businessId = R.int($businessId); 
$site = (await R.call(StoreSite.query().where("business_id", $businessId), "first", []));
if (($site == null)) {
return (await StoreContent.live($businessId));
}
return StoreContent.only(F.array_merge((await MarketingSettings.group($businessId, "website")), StoreContent.only(R.arr(R.prop($site, "draft")))));
  }

  static async live($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return StoreContent.only((await MarketingSettings.group($businessId, "website")));
  }

  static only($values: any): any {
let $out: any, $key: any; 
$out = R.l();
L1: for (const [, v1] of R.each(StoreContent.VERSIONED)) {
$key = v1;
if ((F.array_key_exists($key, $values) && R.t(F.is_scalar(R.at($values, $key))))) {
$out = R.put($out, [$key], R.s(R.at($values, $key)));
}
}
return $out;
  }
}
R.register(StoreContent)

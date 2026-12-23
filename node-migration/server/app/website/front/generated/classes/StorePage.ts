// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { RibbonPicks } from './RibbonPicks.js'
import { MarketingSettings } from './MarketingSettings.js'
import { R, F } from '../../runtime/index.js'

export class StorePage {
  static fqcn = "App\\Support\\Store\\StorePage"
  static get NEW_MANUAL(): any { return R.once(this, 'NEW_MANUAL', () => "manual") }
  static get MAX_FEATURED(): any { return R.once(this, 'MAX_FEATURED', () => 4) }
  static get NEW_ARRIVALS(): any { return R.once(this, 'NEW_ARRIVALS', () => 4) }
  static get NEW_AUTO(): any { return R.once(this, 'NEW_AUTO', () => "auto") }
  static get SECTIONS(): any { return R.once(this, 'SECTIONS', () => R.m(R.spread(StorePage.DEFAULT_ORDER), [R.NEXT, RibbonPicks.SECTION])) }
  static get DEFAULT_ORDER(): any { return R.once(this, 'DEFAULT_ORDER', () => R.l("cats", "best", "new", "banner", "block", "about", "reviews")) }

  static async about($businessId: any, $lang: any = "ar"): Promise<any> {
let $key: any; $businessId = R.int($businessId); $lang = R.s($lang); 
$key = (($lang === "en") ? "store_about_en" : "store_about");
return F.trim(R.s((R.at((await MarketingSettings.group($businessId, "website")), $key) ?? "")));
  }

  static async bannerImage($businessId: any): Promise<any> {
let $raw: any; $businessId = R.int($businessId); 
$raw = F.trim(R.s((R.at((await MarketingSettings.group($businessId, "website")), "store_banner_image") ?? "")));
return (($raw !== "") ? $raw : null);
  }

  static async block($businessId: any, $lang: any = "ar"): Promise<any> {
let $site: any, $suffix: any, $title: any, $text: any, $cta: any, $href: any, $i: any; $businessId = R.int($businessId); $lang = R.s($lang); 
$site = (await MarketingSettings.group($businessId, "website"));
if ((R.s((R.at($site, "store_block_on") ?? "0")) !== "1")) {
return null;
}
$suffix = (($lang === "en") ? "_en" : "");
$title = F.trim(R.s((R.at($site, ("store_block_title" + R.s($suffix))) ?? "")));
$text = F.trim(R.s((R.at($site, ("store_block_text" + R.s($suffix))) ?? "")));
if ((($title === "") || ($text === ""))) {
return null;
}
$cta = F.trim(R.s((R.at($site, ("store_block_cta" + R.s($suffix))) ?? "")));
$href = F.trim(R.s((R.at($site, "store_block_href") ?? "")));
return R.m(["title", $title], ["text", $text], ["image", ((($i = F.trim(R.s((R.at($site, "store_block_image") ?? "")))) !== "") ? $i : null)], ["cta", ((($cta !== "") && ($href !== "")) ? $cta : null)], ["href", ((($cta !== "") && ($href !== "")) ? $href : null)]);
  }

  static async featured($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return StorePage.ids((R.at((await MarketingSettings.group($businessId, "website")), "store_featured") ?? ""), StorePage.MAX_FEATURED);
  }

  static async heroImage($businessId: any): Promise<any> {
let $raw: any; $businessId = R.int($businessId); 
$raw = F.trim(R.s((R.at((await MarketingSettings.group($businessId, "website")), "store_hero_image") ?? "")));
return (($raw !== "") ? $raw : null);
  }

  static async heroSub($businessId: any, $lang: any, $t: any): Promise<any> {
let $key: any; $businessId = R.int($businessId); $lang = R.s($lang); 
$key = (($lang === "en") ? "store_hero_sub_en" : "store_hero_sub");
return (StorePage.text((R.at((await MarketingSettings.group($businessId, "website")), $key) ?? "")) ?? R.at($t, "heroSub"));
  }

  static async heroTitle($businessId: any, $lang: any, $t: any): Promise<any> {
let $site: any; $businessId = R.int($businessId); $lang = R.s($lang); 
$site = (await MarketingSettings.group($businessId, "website"));
if (($lang === "en")) {
return (StorePage.text((R.at($site, "store_hero_title_en") ?? "")) ?? R.at($t, "heroTitle"));
}
return (StorePage.text((R.at($site, "store_hero_title") ?? "")) ?? (StorePage.text((R.at($site, "store_headline") ?? "")) ?? R.at($t, "heroTitle")));
  }

  static async hours($businessId: any, $lang: any = "ar"): Promise<any> {
let $key: any; $businessId = R.int($businessId); $lang = R.s($lang); 
$key = (($lang === "en") ? "store_hours_en" : "store_hours");
return F.trim(R.s((R.at((await MarketingSettings.group($businessId, "website")), $key) ?? "")));
  }

  static ids($raw: any, $max: any): any {
let $ids: any; if ($raw != null) $raw = R.s($raw); $max = R.int($max); 
$ids = F.array_values(F.array_unique(F.array_filter(F.array_map("intval", F.explode(",", F.trim(R.s($raw)))), (($id: any): any => (R.cmp($id, 0) > 0)))));
return F.array_slice($ids, 0, $max);
  }

  static mode($raw: any): any {
if ($raw != null) $raw = R.s($raw); 
return (R.same($raw, StorePage.NEW_MANUAL) ? StorePage.NEW_MANUAL : StorePage.NEW_AUTO);
  }

  static async newArrivalIds($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return StorePage.ids((R.at((await MarketingSettings.group($businessId, "website")), "store_new_arrivals") ?? ""), StorePage.NEW_ARRIVALS);
  }

  static async newArrivalsMode($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return StorePage.mode((R.at((await MarketingSettings.group($businessId, "website")), "store_new_arrivals_mode") ?? ""));
  }

  static async order($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return StorePage.orderFrom($businessId, R.s((R.at((await MarketingSettings.group($businessId, "website")), "store_sections") ?? "")));
  }

  static orderFrom($businessId: any, $raw: any): any {
let $known: any, $picked: any, _t1: any; $businessId = R.int($businessId); $raw = R.s($raw); 
$raw = F.trim($raw);
$known = (R.t(RibbonPicks.allowed($businessId)) ? StorePage.SECTIONS : StorePage.DEFAULT_ORDER);
$picked = F.array_values(F.array_unique(F.array_filter(F.array_map("trim", F.explode(",", $raw)), (($s: any): any => F.in_array($s, $known, true)))));
return (R.t(_t1 = $picked) ? _t1 : StorePage.DEFAULT_ORDER);
  }

  static async tagline($businessId: any, $lang: any = "ar"): Promise<any> {
let $key: any, $raw: any; $businessId = R.int($businessId); $lang = R.s($lang); 
$key = (($lang === "en") ? "store_tagline_en" : "store_tagline");
$raw = F.trim(R.s((R.at((await MarketingSettings.group($businessId, "website")), $key) ?? "")));
return (($raw !== "") ? $raw : null);
  }

  static text($raw: any): any {
let $text: any; 
$text = F.trim(R.s($raw));
return (($text !== "") ? $text : null);
  }
}
R.register(StorePage)

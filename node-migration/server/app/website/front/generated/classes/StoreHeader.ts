// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { MarketingSettings } from './MarketingSettings.js'
import { StoreCollections } from './StoreCollections.js'
import { StorePage } from './StorePage.js'
import { R, F } from '../../runtime/index.js'

export class StoreHeader {
  static fqcn = "App\\Support\\Store\\StoreHeader"
  static get VIEW_BEST(): any { return R.once(this, 'VIEW_BEST', () => "best") }
  static get ANNOUNCEMENT_EN(): any { return R.once(this, 'ANNOUNCEMENT_EN', () => "store_announcement_en") }
  static get ANNOUNCEMENT_AR(): any { return R.once(this, 'ANNOUNCEMENT_AR', () => "store_announcement_ar") }
  static get ALIGN(): any { return R.once(this, 'ALIGN', () => "store_announcement_align") }
  static get ALIGNS(): any { return R.once(this, 'ALIGNS', () => R.l("left", "center", "right")) }
  static get DEFAULT_ALIGN(): any { return R.once(this, 'DEFAULT_ALIGN', () => "center") }
  static get ROW(): any { return R.once(this, 'ROW', () => "store_shop_row") }
  static get SHORTCUTS(): any { return R.once(this, 'SHORTCUTS', () => "store_shop_nav_categories") }
  static get MAX_SHORTCUTS(): any { return R.once(this, 'MAX_SHORTCUTS', () => 6) }

  static align($raw: any): any {
if ($raw != null) $raw = R.s($raw); 
return (F.in_array($raw, StoreHeader.ALIGNS, true) ? $raw : StoreHeader.DEFAULT_ALIGN);
  }

  static async announcement($businessId: any, $lang: any): Promise<any> {
let $site: any, $text: any; $businessId = R.int($businessId); $lang = R.s($lang); 
$site = (await MarketingSettings.group($businessId, "website"));
$text = F.trim(R.s((R.at($site, (($lang === "en") ? StoreHeader.ANNOUNCEMENT_EN : StoreHeader.ANNOUNCEMENT_AR)) ?? "")));
if (($text === "")) {
return null;
}
return R.m(["text", $text], ["align", StoreHeader.align((R.at($site, StoreHeader.ALIGN) ?? null))]);
  }

  static ordered($options: any, $tokens: any): any {
let $rank: any, $keyed: any, $i: any, $o: any; $tokens = R.cp($tokens); 
if (R.same($tokens, R.l())) {
return $options;
}
if (!F.in_array("all", R.cp($tokens), true)) {
F.array_unshift($tokens, "all");
}
$rank = F.array_flip(R.cp($tokens));
$keyed = R.l();
L1: for (const [k1, v1] of R.each($options)) {
$i = k1;
$o = v1;
$keyed = R.put($keyed, [R.NEXT], R.l((R.at($rank, StoreHeader.token(R.at($o, "key"))) ?? R.add(F.count(R.cp($tokens)), $i)), $o));
}
F.usort($keyed, (($a: any, $b: any): any => R.cmp(R.at($a, 0), R.at($b, 0))));
return F.array_column(R.cp($keyed), 1);
  }

  static async rowTokens($businessId: any): Promise<any> {
let $raw: any; $businessId = R.int($businessId); 
$raw = F.trim(R.s((R.at((await MarketingSettings.group($businessId, "website")), StoreHeader.ROW) ?? "")));
return (($raw === "") ? R.l() : F.array_values(F.array_unique(F.array_filter(F.array_map("trim", F.explode(",", $raw)), (($t: any): any => ($t !== ""))))));
  }

  static async shopOptions($businessId: any, $categories: any, $t: any, $base: any, $cat: any, $best: any, $collections: any = R.l(), $collection: any = null, $lang: any = "ar"): Promise<any> {
let $byId: any, $inCollection: any, $out: any, $c: any, $id: any; $businessId = R.int($businessId); $base = R.s($base); $cat = R.int($cat); $best = R.t($best); if ($collection != null) $collection = R.s($collection); $lang = R.s($lang); 
$byId = R.call($categories, "keyBy", ["id"]);
$inCollection = (($collection != null) && ($collection !== ""));
$out = R.l(R.m(["key", "all"], ["label", R.at($t, "allProducts")], ["href", (R.s($base) + "/shop")], ["current", ((!R.t($best) && ($cat === 0)) && !R.t($inCollection))]), R.m(["key", StoreHeader.VIEW_BEST], ["label", R.at($t, "bestSellers")], ["href", ((R.s($base) + "/shop?view=") + R.s(StoreHeader.VIEW_BEST))], ["current", $best]));
L2: for (const [, v2] of R.each($collections)) {
$c = v2;
if (!R.t((R.at($c, "in_row") ?? true))) {
continue L2;
}
$out = R.put($out, [R.NEXT], R.m(["key", ("col-" + R.s(R.at($c, "slug")))], ["label", StoreCollections.title($c, $lang)], ["href", ((((R.s($base) + "/shop?") + R.s(StoreCollections.QUERY)) + "=") + R.s(R.at($c, "slug")))], ["current", (!R.t($best) && R.same($collection, R.at($c, "slug")))]));
}
L3: for (const [, v3] of R.each((await StoreHeader.shortcutIds($businessId)))) {
$id = v3;
if (!R.t(R.call($byId, "has", [$id]))) {
continue L3;
}
$out = R.put($out, [R.NEXT], R.m(["key", ("cat-" + R.s($id))], ["label", R.s(R.at(R.at($byId, $id), "name"))], ["href", ((R.s($base) + "/shop?cat=") + R.s($id))], ["current", ((!R.t($best) && !R.t($inCollection)) && R.same($cat, $id))]));
}
return StoreHeader.ordered(R.cp($out), (await StoreHeader.rowTokens($businessId)));
  }

  static async shortcutIds($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return StorePage.ids((R.at((await MarketingSettings.group($businessId, "website")), StoreHeader.SHORTCUTS) ?? ""), StoreHeader.MAX_SHORTCUTS);
  }

  static token($key: any): any {
$key = R.s($key); 
return ((F.str_starts_with($key, "col-")) ? ("col:" + F.substr($key, 4)) : (F.str_starts_with($key, "cat-")) ? ("cat:" + F.substr($key, 4)) : $key);
  }
}
R.register(StoreHeader)

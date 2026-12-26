// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { StoreNav } from './StoreNav.js'
import { StoreCustomPages } from './StoreCustomPages.js'
import { StoreTarget } from './StoreTarget.js'
import { StoreCollections } from './StoreCollections.js'
import { StoreMedia } from './StoreMedia.js'
import { MarketingSettings } from './MarketingSettings.js'
import { R, F } from '../../runtime/index.js'

export class StoreVisualBar {
  static fqcn = "App\\Support\\Store\\StoreVisualBar"
  static get ON_BROWSE(): any { return R.once(this, 'ON_BROWSE', () => "browse") }
  static get BROWSING(): any { return R.once(this, 'BROWSING', () => R.l(StoreNav.HOME, StoreNav.SHOP, "p", StoreNav.ABOUT, StoreNav.CONTACT, StoreCustomPages.PATH)) }
  static get KEY(): any { return R.once(this, 'KEY', () => "store_visual_bar") }
  static get ON_HOME(): any { return R.once(this, 'ON_HOME', () => "home") }
  static get MAX_CARDS(): any { return R.once(this, 'MAX_CARDS', () => 12) }
  static get TARGETS(): any { return R.once(this, 'TARGETS', () => StoreTarget.TYPES) }
  static get PAGES(): any { return R.once(this, 'PAGES', () => R.l(StoreVisualBar.ON_HOME, StoreVisualBar.ON_BROWSE)) }

  static async cards($businessId: any, $lang: any, $base: any, $page: any): Promise<any> {
let $bar: any, $where: any, $sfx: any, $cards: any, $hrefs: any, $out: any, $i: any, $c: any, $image: any, $fit: any, $collection: any; $businessId = R.int($businessId); $lang = R.s($lang); $base = R.s($base); $page = R.s($page); 
$bar = (await StoreVisualBar.settings($businessId));
if ((!R.t(R.at($bar, "on")) || R.same(R.at($bar, "cards"), R.l()))) {
return R.l();
}
$where = (R.same(R.at($bar, "pages"), StoreVisualBar.ON_BROWSE) ? StoreVisualBar.BROWSING : R.l(StoreNav.HOME));
if (!F.in_array($page, $where, true)) {
return R.l();
}
$sfx = (($lang === "en") ? "_en" : "_ar");
$cards = F.array_values(F.array_filter(R.at($bar, "cards"), (($c: any): any => (R.t(R.at($c, "visible")) && (R.at($c, ("title" + R.s($sfx))) !== "")))));
if (R.same($cards, R.l())) {
return R.l();
}
$hrefs = (await StoreTarget.hrefs($businessId, $base, $lang, F.array_map((($c: any): any => R.at($c, "target")), $cards)));
$out = R.l();
L1: for (const [k1, v1] of R.each($cards)) {
$i = k1;
$c = v1;
if ((R.at($hrefs, $i) == null)) {
continue L1;
}
$image = R.at($c, "image");
$fit = R.at($c, "fit");
if ((($image === "") && (R.at(R.at($c, "target"), "type") === "collection"))) {
$collection = (await StoreCollections.find($businessId, R.s(R.at(R.at($c, "target"), "value"))));
$image = R.s((R.at($collection, "image") ?? ""));
$fit = R.s((R.at($collection, "fit") ?? ""));
}
$out = R.put($out, [R.NEXT], R.m(["href", R.at($hrefs, $i)], ["image", (($image !== "") ? $image : null)], ["fit", StoreMedia.fit($fit)], ["title", R.at($c, ("title" + R.s($sfx)))], ["sub", R.at($c, ("sub" + R.s($sfx)))], ["cta", R.at($c, ("cta" + R.s($sfx)))]));
}
return $out;
  }

  static parse($raw: any): any {
let $off: any, $bar: any, $cards: any, $c: any, $target: any, $card: any, $field: any, $sfx: any; $raw = R.s($raw); 
$off = R.m(["on", false], ["pages", StoreVisualBar.ON_HOME], ["cards", R.l()]);
if (($raw === "")) {
return $off;
}
$bar = F.json_decode($raw, true);
if ((!F.is_array($bar) || R.t(F.array_is_list($bar)))) {
return $off;
}
$cards = R.l();
L2: for (const [, v2] of R.each(F.array_slice((F.is_array((R.at($bar, "cards") ?? null)) ? F.array_values(R.at($bar, "cards")) : R.l()), 0, StoreVisualBar.MAX_CARDS))) {
$c = v2;
$target = (F.is_array($c) ? StoreTarget.parse((R.at($c, "target") ?? null)) : null);
if ((($target == null) || !F.in_array(R.at($target, "type"), StoreVisualBar.TARGETS, true))) {
continue L2;
}
$card = R.m(["image", StoreVisualBar.text((R.at($c, "image") ?? ""))], ["fit", (F.in_array((R.at($c, "fit") ?? null), StoreMedia.FITS, true) ? R.at($c, "fit") : "")], ["target", $target], ["visible", R.t((R.at($c, "visible") ?? true))]);
L3: for (const [, v3] of R.each(R.l("title", "sub", "cta"))) {
$field = v3;
L4: for (const [, v4] of R.each(R.l("_ar", "_en"))) {
$sfx = v4;
$card = R.put($card, [(R.s($field) + R.s($sfx))], R.cp(StoreVisualBar.text((R.at($c, (R.s($field) + R.s($sfx))) ?? ""))));
}
}
$cards = R.put($cards, [R.NEXT], R.cp($card));
}
return R.m(["on", R.t((R.at($bar, "on") ?? false))], ["pages", (F.in_array((R.at($bar, "pages") ?? null), StoreVisualBar.PAGES, true) ? R.at($bar, "pages") : StoreVisualBar.ON_HOME)], ["cards", R.cp($cards)]);
  }

  static async settings($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return StoreVisualBar.parse(R.s((R.at((await MarketingSettings.group($businessId, "website")), StoreVisualBar.KEY) ?? "")));
  }

  static text($value: any): any {

return (R.t(F.is_scalar($value)) ? F.trim(R.s($value)) : "");
  }
}
R.register(StoreVisualBar)

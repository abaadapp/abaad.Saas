// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { MarketingSettings } from './MarketingSettings.js'
import { MerchantData } from './MerchantData.js'
import { StorePage } from './StorePage.js'
import { StoreTarget } from './StoreTarget.js'
import { Product } from './Product.js'
import { R, F } from '../../runtime/index.js'

export class StoreNav {
  static fqcn = "App\\Support\\Store\\StoreNav"
  static get OPTIONAL(): any { return R.once(this, 'OPTIONAL', () => R.l(StoreNav.ABOUT, StoreNav.CONTACT)) }
  static get HOME(): any { return R.once(this, 'HOME', () => "home") }
  static get ABOUT(): any { return R.once(this, 'ABOUT', () => "about") }
  static get CONTACT(): any { return R.once(this, 'CONTACT', () => "contact") }
  static get SHOP(): any { return R.once(this, 'SHOP', () => "shop") }
  static get ALL(): any { return R.once(this, 'ALL', () => R.l(StoreNav.HOME, StoreNav.SHOP, StoreNav.ABOUT, StoreNav.CONTACT)) }
  static get LABELS(): any { return R.once(this, 'LABELS', () => R.m([StoreNav.HOME, "navHome"], [StoreNav.SHOP, "navShop"], [StoreNav.ABOUT, "navAbout"], [StoreNav.CONTACT, "navContact"])) }
  static get PATHS(): any { return R.once(this, 'PATHS', () => R.m([StoreNav.HOME, "/"], [StoreNav.SHOP, "/shop"], [StoreNav.ABOUT, "/about"], [StoreNav.CONTACT, "/contact"])) }
  static get MENU(): any { return R.once(this, 'MENU', () => "store_menu") }
  static get LINK_ID(): any { return R.once(this, 'LINK_ID', () => "/^[a-z0-9]{1,16}$/") }
  static get MAX_LINKS(): any { return R.once(this, 'MAX_LINKS', () => 10) }

  static async allowed($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return StoreNav.allowedFrom((R.at((await MarketingSettings.group($businessId, "website")), "store_pages") ?? ""));
  }

  static allowedFrom($value: any): any {
let $raw: any; if ($value != null) $value = R.s($value); 
$raw = F.trim(R.s($value));
if (($raw === "")) {
return StoreNav.OPTIONAL;
}
return F.array_values(F.array_unique(F.array_filter(F.array_map("trim", F.explode(",", $raw)), (($p: any): any => F.in_array($p, StoreNav.OPTIONAL, true)))));
  }

  static async contactLines($businessId: any, $lang: any = "ar"): Promise<any> {
let $identity: any, $hours: any; $businessId = R.int($businessId); $lang = R.s($lang); 
$identity = (await MerchantData.identity($businessId));
$hours = (await StorePage.hours($businessId, $lang));
return F.array_filter(R.m(["phone", R.at($identity, "phone")], ["whatsapp", R.at($identity, "whatsapp")], ["email", R.at($identity, "email")], ["address", R.at($identity, "address")], ["hours", $hours]), (($v: any): any => (F.trim(R.s($v)) !== "")));
  }

  static async customized($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return !R.same((await StoreNav.menu($businessId)), R.l());
  }

  static async has($businessId: any, $page: any, $lang: any = "ar"): Promise<any> {
let _t1: any; $businessId = R.int($businessId); $page = R.s($page); $lang = R.s($lang); 
return (_t1 = $page, (R.same(_t1, StoreNav.HOME)) ? true : (R.same(_t1, StoreNav.SHOP)) ? (await StoreNav.shelf($businessId)) : (R.same(_t1, StoreNav.ABOUT)) ? (F.in_array(StoreNav.ABOUT, (await StoreNav.allowed($businessId)), true) && ((await StorePage.about($businessId, $lang)) !== "")) : (R.same(_t1, StoreNav.CONTACT)) ? (F.in_array(StoreNav.CONTACT, (await StoreNav.allowed($businessId)), true) && !R.same((await StoreNav.contactLines($businessId)), R.l())) : false);
  }

  static async links($businessId: any, $base: any, $t: any, $current: any = StoreNav.HOME, $lang: any = "ar", $here: any = null): Promise<any> {
let $menu: any, $out: any, $page: any; $businessId = R.int($businessId); $base = R.s($base); $current = R.s($current); $lang = R.s($lang); 
$menu = (await StoreNav.menu($businessId));
if (!R.same($menu, R.l())) {
return (await StoreNav.menuLinks($businessId, $menu, $base, $t, $current, $lang, $here));
}
$out = R.l();
L1: for (const [, v1] of R.each(StoreNav.ALL)) {
$page = v1;
if (!R.t((await StoreNav.has($businessId, $page, $lang)))) {
continue L1;
}
$out = R.put($out, [R.NEXT], R.m(["key", $page], ["label", R.s((R.at($t, R.at(StoreNav.LABELS, $page)) ?? $page))], ["href", (R.s($base) + R.s(((R.at(StoreNav.PATHS, $page) === "/") ? "/" : R.at(StoreNav.PATHS, $page))))], ["current", R.same($page, $current)], ["external", false]));
}
return ((F.count(R.cp($out)) > 1) ? $out : R.l());
  }

  static async menu($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return StoreNav.menuFromJson(R.s((R.at((await MarketingSettings.group($businessId, "website")), StoreNav.MENU) ?? "")));
  }

  static menuFromJson($raw: any): any {
let $list: any, $out: any, $pages: any, $ids: any, $item: any, $id: any, $type: any, $target: any, $title: any, $page: any; $raw = R.s($raw); 
$list = (($raw === "") ? null : F.json_decode($raw, true));
if (((!F.is_array($list) || !R.t(F.array_is_list($list))) || R.same($list, R.l()))) {
return R.l();
}
$out = R.l();
$pages = R.l();
$ids = R.l();
L2: for (const [, v2] of R.each($list)) {
$item = v2;
if (!F.is_array($item)) {
continue L2;
}
if (((((R.at($item, "type") ?? null) === "page") && F.in_array((R.at($item, "key") ?? null), StoreNav.ALL, true)) && !F.in_array(R.at($item, "key"), R.cp($pages), true))) {
$pages = R.put($pages, [R.NEXT], R.cp(R.at($item, "key")));
$out = R.put($out, [R.NEXT], R.m(["type", "page"], ["key", R.at($item, "key")]));
continue L2;
}
$id = (F.is_string((R.at($item, "id") ?? null)) ? R.at($item, "id") : "");
$type = (R.at($item, "type") ?? null);
$target = (($type === "link") ? StoreTarget.parse((R.at($item, "target") ?? null)) : null);
if (((((!F.in_array($type, R.l("link", "label"), true) || (($type === "link") && ($target == null))) || (F.preg_match(StoreNav.LINK_ID, $id) !== 1)) || (R.at($ids, $id) != null)) || (R.cmp(F.count(R.cp($ids)), StoreNav.MAX_LINKS) >= 0))) {
continue L2;
}
$title = R.l(StoreNav.text((R.at($item, "title_ar") ?? "")), StoreNav.text((R.at($item, "title_en") ?? "")));
if (R.same($title, R.l("", ""))) {
continue L2;
}
$ids = R.put($ids, [$id], true);
$out = R.put($out, [R.NEXT], R.cp(R.add(R.add(R.m(["type", $type], ["id", $id], ["title_ar", R.at($title, 0)], ["title_en", R.at($title, 1)]), (($type === "link") ? R.m(["target", $target]) : R.l())), R.m(["visible", R.t((R.at($item, "visible") ?? true))]))));
}
L3: for (const [, v3] of R.each(F.array_diff(StoreNav.ALL, R.cp($pages)))) {
$page = v3;
$out = R.put($out, [R.NEXT], R.m(["type", "page"], ["key", $page]));
}
return $out;
  }

  static async menuLinks($businessId: any, $menu: any, $base: any, $t: any, $current: any, $lang: any, $here: any): Promise<any> {
let $links: any, $hrefs: any, $hrefOf: any, $lit: any, $k: any, $link: any, $out: any, $item: any, $page: any, $mine: any, $label: any, $href: any; $businessId = R.int($businessId); $base = R.s($base); $current = R.s($current); $lang = R.s($lang); 
$links = F.array_values(F.array_filter($menu, (($i: any): any => ((R.at($i, "type") === "link") && R.t(R.at($i, "visible"))))));
$hrefs = (await StoreTarget.hrefs($businessId, $base, $lang, F.array_map((($i: any): any => R.at($i, "target")), $links)));
$hrefOf = R.l();
$lit = null;
L4: for (const [k4, v4] of R.each($links)) {
$k = k4;
$link = v4;
$hrefOf = R.put($hrefOf, [R.at($link, "id")], R.cp(R.at($hrefs, $k)));
if (((($lit == null) && (R.at($hrefs, $k) != null)) && R.t(StoreTarget.same(R.at($link, "target"), $here)))) {
$lit = R.at($link, "id");
}
}
$out = R.l();
L5: for (const [, v5] of R.each($menu)) {
$item = v5;
if ((R.at($item, "type") === "page")) {
$page = R.at($item, "key");
if (R.t((await StoreNav.has($businessId, $page, $lang)))) {
$out = R.put($out, [R.NEXT], R.m(["key", $page], ["label", R.s((R.at($t, R.at(StoreNav.LABELS, $page)) ?? $page))], ["href", (R.s($base) + R.s(((R.at(StoreNav.PATHS, $page) === "/") ? "/" : R.at(StoreNav.PATHS, $page))))], ["current", (($lit == null) && R.same($page, $current))], ["external", false]));
}
continue L5;
}
$mine = (($lang === "en") ? R.at($item, "title_en") : R.at($item, "title_ar"));
$label = (($mine !== "") ? $mine : (($lang === "en") ? R.at($item, "title_ar") : R.at($item, "title_en")));
if ((R.at($item, "type") === "label")) {
if (R.t(R.at($item, "visible"))) {
$out = R.put($out, [R.NEXT], R.m(["key", ("label-" + R.s(R.at($item, "id")))], ["label", $label], ["href", null], ["current", false], ["external", false]));
}
continue L5;
}
$href = (R.at($hrefOf, R.at($item, "id")) ?? null);
if (($href == null)) {
continue L5;
}
$out = R.put($out, [R.NEXT], R.m(["key", ("link-" + R.s(R.at($item, "id")))], ["label", $label], ["href", $href], ["current", R.same($lit, R.at($item, "id"))], ["external", StoreTarget.external($href)]));
}
return ((F.count(R.cp($out)) > 1) ? $out : R.l());
  }

  static async shelf($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await R.call(R.call(R.call(Product.query().where("business_id", $businessId), "where", ["active", true]), "where", ["published", true]), "exists", []));
  }

  static text($value: any): any {

return (R.t(F.is_scalar($value)) ? F.trim(R.s($value)) : "");
  }
}
R.register(StoreNav)

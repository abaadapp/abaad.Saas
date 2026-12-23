// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { StoreCollections } from './StoreCollections.js'
import { R, F } from '../../runtime/index.js'

export class StoreWhatsapp {
  static fqcn = "App\\Support\\Store\\StoreWhatsapp"
  static get OPTION(): any { return R.once(this, 'OPTION', () => "__OPTION__") }
  static get PRIVATE(): any { return R.once(this, 'PRIVATE', () => R.l("cart", "checkout", "done", "paying")) }
  static get KEEP(): any { return R.once(this, 'KEEP', () => R.l("cat", "q", "view", StoreCollections.QUERY)) }

  static here(): any {
let $keep: any; 
$keep = F.array_filter(F.array_intersect_key(R.call(F.request(), "query", []), F.array_flip(StoreWhatsapp.KEEP)), (($v: any): any => (F.is_string($v) && ($v !== ""))));
return (R.s(R.call(F.request(), "url", [])) + R.s((R.same($keep, R.l()) ? "" : ("?" + R.s(F.http_build_query($keep, "", "&", 2))))));
  }

  static number($bid: any, $identity: any): any {
let $listed: any; $bid = R.int($bid); 
$listed = F.in_array($bid, F.array_map("intval", R.arr(F.config("storefront.ribbon_floating_whatsapp_businesses", R.l()))), true);
return (R.t($listed) ? R.s(F.preg_replace("/\\D/", "", R.s((R.at($identity, "whatsapp") ?? "")))) : "");
  }

  static page($t: any, $store: any, $current: any, $here: any, $data: any): any {
let $q: any, $at: any, _t1: any, $key: any, $name: any, $text: any; $store = R.s($store); $current = R.s($current); 
if (F.in_array($current, StoreWhatsapp.PRIVATE, true)) {
return StoreWhatsapp.say(R.at($t, (($current === "cart") ? "waAskCart" : "waFloatText")), $store);
}
$q = F.mb_substr(F.trim(R.s((R.at($data, "q") ?? ""))), 0, 100);
$at = (R.at($here, "type") ?? null);
(_t1 = ((($current === "p")) ? R.l("waAskProduct", (R.at(R.at($data, "product"), "name") ?? "")) : (($q !== "")) ? R.l("waAskSearch", $q) : (($at === "collection")) ? R.l("waAskCollection", (R.at(R.at($data, "collection"), "title") ?? "")) : (($at === "category")) ? R.l("waAskCategory", (R.at($data, "catName") ?? "")) : (($at === "page")) ? R.l("waAskPage", (R.at(R.at($data, "customPage"), "title") ?? "")) : (($current === "shop")) ? R.l("waAskShop", null) : R.l("waAskHome", null)), $key = R.at(_t1, 0), $name = R.at(_t1, 1), _t1);
$text = ((($name == null)) ? StoreWhatsapp.say(R.at($t, $key), $store) : ((F.trim(R.s($name)) !== "")) ? StoreWhatsapp.say(R.at($t, $key), $store, F.trim(R.s($name))) : StoreWhatsapp.say(R.at($t, "waAskHome"), $store));
return ((R.s($text) + "\n") + R.s(StoreWhatsapp.here()));
  }

  static product($t: any, $name: any, $link: any, $option: any = ""): any {
$name = R.s($name); $link = R.s($link); $option = R.s($option); 
return (((R.s(StoreWhatsapp.say(R.at($t, "waAskProduct"), "", $name)) + R.s((($option !== "") ? ((("\n" + R.s(R.at($t, "size"))) + ": ") + R.s($option)) : ""))) + "\n") + R.s($link));
  }

  static productLink($base: any, $id: any): any {
$base = R.s($base); $id = R.int($id); 
return (((R.s(R.call(F.request(), "getSchemeAndHttpHost", [])) + R.s($base)) + "/p/") + R.s($id));
  }

  static say($text: any, $store: any, $name: any = ""): any {
$text = R.s($text); $store = R.s($store); $name = R.s($name); 
return F.strtr($text, R.m([":store", $store], [":name", $name]));
  }

  static url($number: any, $text: any): any {
$number = R.s($number); $text = R.s($text); 
return ((("https://wa.me/" + R.s($number)) + "?text=") + R.s(F.rawurlencode($text)));
  }
}
R.register(StoreWhatsapp)

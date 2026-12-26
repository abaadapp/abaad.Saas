// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ImageVariants } from './ImageVariants.js'
import { R, F, Storage, HtmlString } from '../../runtime/index.js'

export class StoreMedia {
  static fqcn = "App\\Support\\Store\\StoreMedia"
  static get ABOUT(): any { return R.once(this, 'ABOUT', () => R.l(R.l(1280, 0, 591), R.l(717, 48, (-24)), R.l(0, 100, (-48)))) }
  static get HERO(): any { return R.once(this, 'HERO', () => R.l(R.l(1280, 0, 591), R.l(759, 48, (-24)), R.l(348, 100, (-48)), R.l(0, 0, 300))) }
  static get WIDE(): any { return R.once(this, 'WIDE', () => R.l(R.l(1280, 0, 1232), R.l(0, 100, (-48)))) }
  static get GALLERY(): any { return R.once(this, 'GALLERY', () => R.l(R.l(1280, 0, 296), R.l(1136, 25, (-24)), R.l(860, 33.34, (-26.66)), R.l(584, 50, (-32)), R.l(0, 100, (-48)))) }
  static get SECTION(): any { return R.once(this, 'SECTION', () => R.l(R.l(1280, 0, 592), R.l(1200, 50, (-48)), R.l(717, 48, (-24)), R.l(0, 100, (-48)))) }
  static get PROMO(): any { return R.once(this, 'PROMO', () => R.l(R.l(1280, 0, 548), R.l(1200, 50, (-92)), R.l(1000, 46, (-44)), R.l(737, 44, (-24)), R.l(601, 92, (-48)), R.l(0, 100, (-96)))) }
  static get BANNER(): any { return R.once(this, 'BANNER', () => R.l(R.l(1280, 0, 549), R.l(740, 46, (-40)), R.l(601, 92, (-48)), R.l(0, 100, (-96)))) }
  static get BLOCK(): any { return R.once(this, 'BLOCK', () => R.l(R.l(1280, 0, 596), R.l(728, 50, (-44)), R.l(0, 100, (-48)))) }
  static get COVER(): any { return R.once(this, 'COVER', () => "cover") }
  static get CONTAIN(): any { return R.once(this, 'CONTAIN', () => "contain") }
  static get FILE(): any { return R.once(this, 'FILE', () => "/^[A-Za-z0-9][A-Za-z0-9._-]{0,190}$/") }
  static get FITS(): any { return R.once(this, 'FITS', () => R.l(StoreMedia.CONTAIN, StoreMedia.COVER)) }

  static cardSizes($cards: any, $size: any, $fit: any): any {
let _t1: any, $min: any, $gap: any, $pad: any, $wide: any, $border: any, $most: any, $rules: any, $k: any; $cards = R.int($cards); $fit = R.s($fit); 
(_t1 = R.l(160, 16, 24, 1280, 2), $min = R.at(_t1, 0), $gap = R.at(_t1, 1), $pad = R.at(_t1, 2), $wide = R.at(_t1, 3), $border = R.at(_t1, 4), _t1);
$most = F.min(F.max(1, $cards), F.intdiv(R.add((R.num($wide) - (2 * R.num($pad))), $gap), R.add($min, $gap)));
$rules = R.l(R.l($wide, 0, (R.div(((R.num($wide) - (2 * R.num($pad))) - ((R.num($most) - 1) * R.num($gap))), R.num($most)) - R.num($border))));
L1: for (($k = $most); (R.cmp($k, 1) >= 0); (($k = R.num($k) + -1) - -1)) {
$rules = R.put($rules, [R.NEXT], R.l((($k === 1) ? 0 : (((R.num(R.add($min, $gap)) * R.num($k)) - R.num($gap)) + (2 * R.num($pad)))), R.div(100, R.num($k)), (-R.num(R.add(R.div(((2 * R.num($pad)) + ((R.num($k) - 1) * R.num($gap))), R.num($k)), $border)))));
}
return StoreMedia.sizes(R.cp($rules), StoreMedia.factor($size, $fit, R.div(4, 3)));
  }

  static factor($size: any, $fit: any, $box: any): any {
let $ratio: any; $fit = R.s($fit); if ($box != null) $box = R.num($box); 
if (((($size == null) || ($box == null)) || (R.cmp(R.at($size, "h"), 1) < 0))) {
return 1;
}
$ratio = R.div(R.div(R.num(R.at($size, "w")), R.num(R.at($size, "h"))), R.num($box));
return (R.same($fit, StoreMedia.CONTAIN) ? F.min(1, $ratio) : F.max(1, $ratio));
  }

  static fileName($businessId: any, $url: any): any {
let $prefix: any; $businessId = R.int($businessId); $url = R.s($url); 
L2: for (const [, v2] of R.each(StoreMedia.prefixes($businessId))) {
$prefix = v2;
if (F.str_starts_with($url, $prefix)) {
return F.substr($url, F.strlen($prefix));
}
}
return null;
  }

  static fit($raw: any): any {
if ($raw != null) $raw = R.s($raw); 
return (R.same($raw, StoreMedia.CONTAIN) ? StoreMedia.CONTAIN : StoreMedia.COVER);
  }

  static owned($businessId: any, $url: any): any {
let $prefix: any, $file: any; $businessId = R.int($businessId); $url = R.s($url); 
if (($url === "")) {
return true;
}
L3: for (const [, v3] of R.each(StoreMedia.prefixes($businessId))) {
$prefix = v3;
if (F.str_starts_with($url, $prefix)) {
$file = F.substr($url, F.strlen($prefix));
return ((F.preg_match(StoreMedia.FILE, $file) === 1) && !F.str_contains($file, ".."));
}
}
return false;
  }

  static prefixes($businessId: any): any {
let $absolute: any, $path: any; $businessId = R.int($businessId); 
$absolute = R.call(Storage.disk("public"), "url", [(("website/" + R.s($businessId)) + "/")]);
$path = R.s(F.parse_url($absolute, 5));
return F.array_values(F.array_unique(F.array_filter(R.l($absolute, $path))));
  }

  static size($businessId: any, $url: any): any {
let $file: any, $path: any, $info: any; $businessId = R.int($businessId); $url = R.s($url); 
if ((($url === "") || !R.t(StoreMedia.owned($businessId, $url)))) {
return null;
}
$file = StoreMedia.fileName($businessId, $url);
$path = (($file == null) ? null : R.call(Storage.disk("public"), "path", [((("website/" + R.s($businessId)) + "/") + R.s($file))]));
$info = ((($path != null) && R.t(F.is_file($path))) ? F.getimagesize($path) : false);
return (((F.is_array($info) && (R.cmp(R.at($info, 0), 0) > 0)) && (R.cmp(R.at($info, 1), 0) > 0)) ? R.m(["w", R.int(R.at($info, 0))], ["h", R.int(R.at($info, 1))]) : null);
  }

  static async sized($businessId: any, $url: any, $rules: any, $fit: any = StoreMedia.COVER, $box: any = null): Promise<any> {
let $set: any, $sizes: any; $businessId = R.int($businessId); if ($url != null) $url = R.s($url); $fit = R.s($fit); if ($box != null) $box = R.num($box); 
$set = (await ImageVariants.srcset($url));
if (($set == null)) {
return new HtmlString("");
}
$sizes = StoreMedia.sizes($rules, StoreMedia.factor(StoreMedia.size($businessId, R.s($url)), $fit, $box));
return new HtmlString(((((" srcset=\"" + F.e($set)) + "\" sizes=\"") + F.e($sizes)) + "\""));
  }

  static sizes($rules: any, $f: any = 1): any {
let $num: any, $out: any, $from: any, $vw: any, $plus: any, $add: any, $value: any; $f = R.num($f); 
$num = (($n: any): any => { $n = R.num($n); return F.rtrim(F.rtrim(F.sprintf("%.2F", $n), "0"), ".") });
$out = R.l();
L4: for (const [, v4] of R.each($rules)) {
$from = R.at(v4, 0); $vw = R.at(v4, 1); $plus = R.at(v4, 2);
$add = F.round((R.num($plus) * R.num($f)), 6);
$vw = F.round(((R.num($vw) * R.num($f)) * 100), 6);
$value = (R.eq($vw, 0) ? (R.s($num(F.ceil($add))) + "px") : (((("calc(" + R.s($num(R.div(F.ceil($vw), 100)))) + "vw ") + R.s(((R.cmp($add, 0) < 0) ? ("- " + R.s($num(R.div(F.floor(F.round(((-R.num($add)) * 100), 6)), 100)))) : ("+ " + R.s($num(R.div(F.ceil(F.round((R.num($add) * 100), 6)), 100))))))) + "px)"));
$out = R.put($out, [R.NEXT], R.cp(((R.cmp($from, 0) > 0) ? ((("(min-width: " + R.s($from)) + "px) ") + R.s($value)) : $value)));
}
return F.implode(", ", R.cp($out));
  }
}
R.register(StoreMedia)

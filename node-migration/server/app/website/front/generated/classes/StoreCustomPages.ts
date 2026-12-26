// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { MarketingSettings } from './MarketingSettings.js'
import { StoreCollections } from './StoreCollections.js'
import { StoreMedia } from './StoreMedia.js'
import { StoreTarget } from './StoreTarget.js'
import { R, F } from '../../runtime/index.js'

export class StoreCustomPages {
  static fqcn = "App\\Support\\Store\\StoreCustomPages"
  static get PATH(): any { return R.once(this, 'PATH', () => "page") }
  static get COLLECTION_SHOWN(): any { return R.once(this, 'COLLECTION_SHOWN', () => 12) }
  static get KEY(): any { return R.once(this, 'KEY', () => "store_custom_pages") }
  static get MAX(): any { return R.once(this, 'MAX', () => 12) }
  static get LEGACY_KIND(): any { return R.once(this, 'LEGACY_KIND', () => "textimage") }
  static get KINDS(): any { return R.once(this, 'KINDS', () => R.m(["text", R.l("heading", "text", "button")], ["images", R.l("image", "gallery", "button")], ["textimage", R.l("image", "textimage", "button")], ["products", R.l("heading", "text", "products", "collection", "button")], ["mixed", StoreCustomPages.BLOCKS])) }
  static get MAX_BLOCKS(): any { return R.once(this, 'MAX_BLOCKS', () => 20) }
  static get BLOCKS(): any { return R.once(this, 'BLOCKS', () => R.l("heading", "text", "image", "gallery", "textimage", "products", "collection", "button", "promo")) }
  static get MAX_GALLERY(): any { return R.once(this, 'MAX_GALLERY', () => 12) }
  static get LAYOUTS(): any { return R.once(this, 'LAYOUTS', () => R.l("side", "top")) }
  static get MAX_PRODUCTS(): any { return R.once(this, 'MAX_PRODUCTS', () => 40) }

  static async all($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return StoreCustomPages.fromJson(R.s((R.at((await MarketingSettings.group($businessId, "website")), StoreCustomPages.KEY) ?? "")));
  }

  static async find($businessId: any, $slug: any): Promise<any> {
let $p: any; $businessId = R.int($businessId); $slug = R.s($slug); 
L1: for (const [, v1] of R.each((await StoreCustomPages.visible($businessId)))) {
$p = v1;
if (R.same(R.at($p, "slug"), $slug)) {
return $p;
}
}
return null;
  }

  static async findAny($businessId: any, $slug: any): Promise<any> {
let $p: any; $businessId = R.int($businessId); $slug = R.s($slug); 
L2: for (const [, v2] of R.each((await StoreCustomPages.all($businessId)))) {
$p = v2;
if (R.same(R.at($p, "slug"), $slug)) {
return $p;
}
}
return null;
  }

  static fromJson($raw: any): any {
let $list: any, $out: any, $seen: any, $p: any, $slug: any, $row: any, $field: any, $sfx: any, $legacy: any, $kind: any, $blocks: any, $b: any, $block: any; $raw = R.s($raw); 
if (($raw === "")) {
return R.l();
}
$list = F.json_decode($raw, true);
if ((!F.is_array($list) || !R.t(F.array_is_list($list)))) {
return R.l();
}
$out = R.l();
$seen = R.l();
L3: for (const [, v3] of R.each(F.array_slice($list, 0, StoreCustomPages.MAX))) {
$p = v3;
if (!F.is_array($p)) {
continue L3;
}
$slug = StoreCustomPages.text((R.at($p, "slug") ?? ""));
if (((F.preg_match(StoreCollections.SLUG, $slug) !== 1) || (R.at($seen, $slug) != null))) {
continue L3;
}
$row = R.m(["slug", $slug]);
L4: for (const [, v4] of R.each(R.l("title", "intro"))) {
$field = v4;
L5: for (const [, v5] of R.each(R.l("_ar", "_en"))) {
$sfx = v5;
$row = R.put($row, [(R.s($field) + R.s($sfx))], R.cp(StoreCustomPages.text((R.at($p, (R.s($field) + R.s($sfx))) ?? ""))));
}
}
if (((R.at($row, "title_ar") === "") && (R.at($row, "title_en") === ""))) {
continue L3;
}
$legacy = !F.array_key_exists("blocks", $p);
$kind = (R.t($legacy) ? StoreCustomPages.LEGACY_KIND : ((F.is_string((R.at($p, "kind") ?? null)) && (R.at(StoreCustomPages.KINDS, R.at($p, "kind")) != null)) ? R.at($p, "kind") : "mixed"));
$seen = R.put($seen, [$slug], true);
$row = R.cp(R.add(R.add(R.m(["slug", $slug], ["kind", $kind]), $row), R.m(["blocks", R.l()])));
L6: for (const [, v6] of R.each(F.array_slice((F.is_array(($blocks = (R.t($legacy) ? StoreCustomPages.legacyBlocks($p) : R.at($p, "blocks")))) ? F.array_values($blocks) : R.l()), 0, StoreCustomPages.MAX_BLOCKS))) {
$b = v6;
$block = (F.is_array($b) ? StoreCustomPages.readBlock($b) : null);
if (($block != null)) {
$row = R.put($row, ["blocks", R.NEXT], R.cp($block));
}
}
$row = R.put($row, ["visible"], R.t((R.at($p, "visible") ?? true)));
$out = R.put($out, [R.NEXT], R.cp($row));
}
return $out;
  }

  static image($businessId: any, $url: any, $fit: any): any {
let $size: any; $businessId = R.int($businessId); $url = R.s($url); $fit = R.s($fit); 
if (($url === "")) {
return null;
}
$size = StoreMedia.size($businessId, $url);
return R.m(["url", $url], ["fit", StoreMedia.fit($fit)], ["w", (R.at($size, "w") ?? null)], ["h", (R.at($size, "h") ?? null)]);
  }

  static legacyBlocks($p: any): any {
let $blocks: any, $s: any, $cta: any; 
$blocks = R.l();
if ((StoreCustomPages.text((R.at($p, "image") ?? "")) !== "")) {
$blocks = R.put($blocks, [R.NEXT], R.m(["type", "image"], ["image", R.at($p, "image")], ["fit", (R.at($p, "fit") ?? "")]));
}
L7: for (const [, v7] of R.each((F.is_array((R.at($p, "sections") ?? null)) ? F.array_values(R.at($p, "sections")) : R.l()))) {
$s = v7;
$blocks = R.put($blocks, [R.NEXT], R.cp((F.is_array($s) ? R.add(R.m(["type", "textimage"], ["layout", "side"]), $s) : $s)));
}
$cta = (F.is_array((R.at($p, "cta") ?? null)) ? R.at($p, "cta") : null);
if ((($cta != null) && ((StoreCustomPages.text((R.at($cta, "label_ar") ?? "")) !== "") || (StoreCustomPages.text((R.at($cta, "label_en") ?? "")) !== "")))) {
$blocks = R.put($blocks, [R.NEXT], R.cp(R.add(R.m(["type", "button"]), $cta)));
}
return $blocks;
  }

  static link($label: any, $href: any): any {
$label = R.s($label); $href = R.s($href); 
return R.m(["label", $label], ["href", $href], ["external", StoreTarget.external($href)]);
  }

  static promo($businessId: any, $b: any, $sfx: any, $href: any): any {
let $image: any, $button: any; $businessId = R.int($businessId); $sfx = R.s($sfx); if ($href != null) $href = R.s($href); 
$image = StoreCustomPages.image($businessId, R.at($b, "image"), R.at($b, "fit"));
$button = (($href == null) ? null : StoreCustomPages.link(R.at($b, ("label" + R.s($sfx))), $href));
if ((((($image == null) && (R.at($b, ("title" + R.s($sfx))) === "")) && (R.at($b, ("body" + R.s($sfx))) === "")) && ($button == null))) {
return null;
}
return R.m(["title", R.at($b, ("title" + R.s($sfx)))], ["body", R.at($b, ("body" + R.s($sfx)))], ["image", $image], ["button", $button]);
  }

  static readBlock($b: any): any {
let $type: any, $texts: any, $fit: any, $ids: any, _t1: any, $t: any; 
$type = (F.is_string((R.at($b, "type") ?? null)) ? R.at($b, "type") : "");
$texts = (($fields: any): any => { let $out: any, $field: any, $sfx: any; $out = R.l();
L8: for (const [, v8] of R.each($fields)) {
$field = v8;
L9: for (const [, v9] of R.each(R.l("_ar", "_en"))) {
$sfx = v9;
$out = R.put($out, [(R.s($field) + R.s($sfx))], R.cp(StoreCustomPages.text((R.at($b, (R.s($field) + R.s($sfx))) ?? ""))));
}
}
return $out; });
$fit = (F.in_array((R.at($b, "fit") ?? null), StoreMedia.FITS, true) ? R.at($b, "fit") : "");
$ids = ((): any => F.array_values(F.array_unique(F.array_filter(F.array_map((($v: any): any => (F.is_numeric($v) ? R.int($v) : 0)), (F.is_array((R.at($b, "products") ?? null)) ? R.at($b, "products") : R.l())), (($v: any): any => { $v = R.int($v); return (R.cmp($v, 0) > 0) })))));
return (_t1 = $type, (_t1 === "heading") ? R.add(R.m(["type", $type]), $texts(R.l("text"))) : (_t1 === "text") ? R.add(R.m(["type", $type]), $texts(R.l("body"))) : (_t1 === "image") ? R.m(["type", $type], ["image", StoreCustomPages.text((R.at($b, "image") ?? ""))], ["fit", $fit]) : (_t1 === "gallery") ? R.m(["type", $type], ["images", F.array_slice(F.array_values(F.array_filter(F.array_map((($u: any): any => StoreCustomPages.text($u)), (F.is_array((R.at($b, "images") ?? null)) ? R.at($b, "images") : R.l())), (($u: any): any => { $u = R.s($u); return ($u !== "") }))), 0, StoreCustomPages.MAX_GALLERY)], ["fit", $fit]) : (_t1 === "textimage") ? R.add(R.m(["type", $type], ["image", StoreCustomPages.text((R.at($b, "image") ?? ""))], ["fit", $fit], ["layout", (F.in_array((R.at($b, "layout") ?? null), StoreCustomPages.LAYOUTS, true) ? R.at($b, "layout") : "side")]), $texts(R.l("title", "body"))) : (_t1 === "products") ? R.add(R.add(R.m(["type", $type]), $texts(R.l("title"))), R.m(["products", F.array_slice($ids(), 0, StoreCustomPages.MAX_PRODUCTS)])) : (_t1 === "collection") ? R.add(R.m(["type", $type], ["slug", StoreCustomPages.text((R.at($b, "slug") ?? ""))]), $texts(R.l("title"))) : (_t1 === "button") ? ((($t = StoreTarget.parse((R.at($b, "target") ?? null))) == null) ? null : R.add(R.add(R.m(["type", $type]), $texts(R.l("label"))), R.m(["target", $t]))) : (_t1 === "promo") ? R.add(R.add(R.m(["type", $type], ["image", StoreCustomPages.text((R.at($b, "image") ?? ""))], ["fit", $fit]), $texts(R.l("title", "body", "label"))), R.m(["target", StoreTarget.parse((R.at($b, "target") ?? null))])) : null);
  }

  static text($value: any): any {

return (R.t(F.is_scalar($value)) ? F.trim(F.str_replace("\r\n", "\n", R.s($value))) : "");
  }

  static textImage($businessId: any, $b: any, $sfx: any): any {
let $image: any; $businessId = R.int($businessId); $sfx = R.s($sfx); 
$image = StoreCustomPages.image($businessId, R.at($b, "image"), R.at($b, "fit"));
if (((($image == null) && (R.at($b, ("title" + R.s($sfx))) === "")) && (R.at($b, ("body" + R.s($sfx))) === ""))) {
return null;
}
return R.m(["title", R.at($b, ("title" + R.s($sfx)))], ["body", R.at($b, ("body" + R.s($sfx)))], ["image", $image], ["layout", R.at($b, "layout")], ["flip", false]);
  }

  static title($p: any, $lang: any): any {
let $mine: any; $lang = R.s($lang); 
$mine = (($lang === "en") ? R.at($p, "title_en") : R.at($p, "title_ar"));
return (($mine !== "") ? $mine : (($lang === "en") ? R.at($p, "title_ar") : R.at($p, "title_en")));
  }

  static async view($businessId: any, $p: any, $lang: any, $base: any): Promise<any> {
let $sfx: any, $targets: any, $i: any, $b: any, $hrefs: any, $collections: any, $c: any, $out: any, $side: any, $first: any, _t1: any, $img: any, $imgs: any, $view: any; $businessId = R.int($businessId); $lang = R.s($lang); $base = R.s($base); 
$sfx = (($lang === "en") ? "_en" : "_ar");
$targets = R.l();
L10: for (const [k10, v10] of R.each(R.at($p, "blocks"))) {
$i = k10;
$b = v10;
if (((F.in_array(R.at($b, "type"), R.l("button", "promo"), true) && (R.at($b, "target") != null)) && (R.at($b, ("label" + R.s($sfx))) !== ""))) {
$targets = R.put($targets, [$i], R.cp(R.at($b, "target")));
}
}
$hrefs = (R.same($targets, R.l()) ? R.l() : F.array_combine(F.array_keys(R.cp($targets)), (await StoreTarget.hrefs($businessId, $base, $lang, F.array_values(R.cp($targets))))));
$collections = R.l();
L11: for (const [, v11] of R.each((await StoreCollections.visible($businessId)))) {
$c = v11;
$collections = R.put($collections, [R.at($c, "slug")], R.cp($c));
}
$out = R.l();
$side = 0;
$first = null;
L12: for (const [k12, v12] of R.each(R.at($p, "blocks"))) {
$i = k12;
$b = v12;
$view = R.cp((_t1 = R.at($b, "type"), (_t1 === "heading") ? ((R.at($b, ("text" + R.s($sfx))) === "") ? null : R.m(["text", R.at($b, ("text" + R.s($sfx)))])) : (_t1 === "text") ? ((R.at($b, ("body" + R.s($sfx))) === "") ? null : R.m(["body", R.at($b, ("body" + R.s($sfx)))])) : (_t1 === "image") ? ((($img = StoreCustomPages.image($businessId, R.at($b, "image"), R.at($b, "fit"))) == null) ? null : R.m(["image", $img])) : (_t1 === "gallery") ? (R.same(($imgs = F.array_values(F.array_filter(F.array_map((($b: any): any => (($url: any): any => { $url = R.s($url); return StoreCustomPages.image($businessId, $url, R.at($b, "fit")) }))($b), R.at($b, "images"))))), R.l()) ? null : R.m(["images", $imgs], ["fit", StoreMedia.fit(R.at($b, "fit"))])) : (_t1 === "textimage") ? StoreCustomPages.textImage($businessId, $b, $sfx) : (_t1 === "products") ? (R.same(R.at($b, "products"), R.l()) ? null : R.m(["title", R.at($b, ("title" + R.s($sfx)))], ["ids", R.at($b, "products")])) : (_t1 === "collection") ? ((R.at($collections, R.at($b, "slug")) != null) ? R.m(["title", ((R.at($b, ("title" + R.s($sfx))) !== "") ? R.at($b, ("title" + R.s($sfx))) : StoreCollections.title(R.at($collections, R.at($b, "slug")), $lang))], ["ids", F.array_values(R.at(R.at($collections, R.at($b, "slug")), "products"))], ["href", ((((R.s($base) + "/shop?") + R.s(StoreCollections.QUERY)) + "=") + R.s(R.at($b, "slug")))]) : null) : (_t1 === "button") ? (((R.at($hrefs, $i) ?? null) == null) ? null : StoreCustomPages.link(R.at($b, ("label" + R.s($sfx))), R.at($hrefs, $i))) : (_t1 === "promo") ? StoreCustomPages.promo($businessId, $b, $sfx, (R.at($hrefs, $i) ?? null)) : null));
if (($view == null)) {
continue L12;
}
if ((((R.at($b, "type") === "textimage") && (R.at($view, "image") != null)) && (R.at($view, "layout") === "side"))) {
$view = R.put($view, ["flip"], R.cp(((R.int($side) % R.int(2)) === 1)));
(($side = R.num($side) + 1) - 1);
}
$first ??= (R.at($view, "image") ?? (R.at(R.at($view, "images"), 0) ?? null));
$out = R.put($out, [R.NEXT], R.cp(R.add(R.m(["type", R.at($b, "type")]), $view)));
}
return R.m(["slug", R.at($p, "slug")], ["kind", R.at($p, "kind")], ["title", StoreCustomPages.title($p, $lang)], ["intro", R.at($p, ("intro" + R.s($sfx)))], ["blocks", R.cp($out)], ["visible", R.at($p, "visible")], ["image", $first]);
  }

  static async visible($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return F.array_values(F.array_filter((await StoreCustomPages.all($businessId)), (($p: any): any => R.at($p, "visible"))));
  }
}
R.register(StoreCustomPages)

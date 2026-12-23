// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { StoreCollections } from './StoreCollections.js'
import { R, F } from '../../runtime/index.js'

export class StoreFooter {
  static fqcn = "App\\Support\\Store\\StoreFooter"
  static get KEY(): any { return R.once(this, 'KEY', () => "store_footer") }
  static get MAX_TEXT(): any { return R.once(this, 'MAX_TEXT', () => 2) }
  static get COLUMNS(): any { return R.once(this, 'COLUMNS', () => R.l("pages", "shop", "contact")) }
  static get CONTACT(): any { return R.once(this, 'CONTACT', () => R.l("phone", "whatsapp", "email", "address", "hours")) }
  static get TEXT_ID(): any { return R.once(this, 'TEXT_ID', () => "/^[a-z0-9]{1,16}$/") }
  static get LINK_KEY(): any { return R.once(this, 'LINK_KEY', () => "/^(?:home|shop|about|contact|link-[a-z0-9]{1,16})$/") }

  static column($key: any): any {
let $base: any, _t1: any; $key = R.s($key); 
$base = R.m(["key", $key], ["visible", true], ["title_ar", ""], ["title_en", ""]);
return R.add($base, (_t1 = $key, (_t1 === "pages") ? R.m(["hide", R.l()]) : (_t1 === "shop") ? R.m(["all", true], ["categories", true], ["collections", R.l()]) : (_t1 === "contact") ? F.array_fill_keys(StoreFooter.CONTACT, true) : R.l()));
  }

  static defaults(): any {

return R.m(["about", true], ["social", true], ["columns", F.array_map((($key: any): any => { $key = R.s($key); return StoreFooter.column($key) }), StoreFooter.COLUMNS)], ["line", true], ["copyright", true], ["copyright_ar", ""], ["copyright_en", ""]);
  }

  static readColumn($c: any): any {
let $key: any, $id: any, $col: any, $k: any, $v: any; 
$key = (F.is_string((R.at($c, "key") ?? null)) ? R.at($c, "key") : "");
if (($key === "text")) {
$id = (F.is_string((R.at($c, "id") ?? null)) ? R.at($c, "id") : "");
return ((F.preg_match(StoreFooter.TEXT_ID, $id) !== 1) ? null : R.m(["key", "text"], ["id", $id], ["visible", R.t((R.at($c, "visible") ?? true))], ["title_ar", StoreFooter.text((R.at($c, "title_ar") ?? ""))], ["title_en", StoreFooter.text((R.at($c, "title_en") ?? ""))], ["body_ar", StoreFooter.text((R.at($c, "body_ar") ?? ""))], ["body_en", StoreFooter.text((R.at($c, "body_en") ?? ""))]));
}
if (!F.in_array($key, StoreFooter.COLUMNS, true)) {
return null;
}
$col = R.cp(StoreFooter.column($key));
$col = R.put($col, ["visible"], R.t((R.at($c, "visible") ?? true)));
$col = R.put($col, ["title_ar"], R.cp(StoreFooter.text((R.at($c, "title_ar") ?? ""))));
$col = R.put($col, ["title_en"], R.cp(StoreFooter.text((R.at($c, "title_en") ?? ""))));
L1: for (const [k1, v1] of R.each($col)) {
$k = k1;
$v = v1;
if (((R.t(F.is_bool($v)) && ($k !== "visible")) && F.array_key_exists($k, $c))) {
$col = R.put($col, [$k], R.t(R.at($c, $k)));
}
}
if (($key === "pages")) {
$col = R.put($col, ["hide"], R.cp(StoreFooter.strings((R.at($c, "hide") ?? null), StoreFooter.LINK_KEY)));
}
if (($key === "shop")) {
$col = R.put($col, ["collections"], R.cp(StoreFooter.strings((R.at($c, "collections") ?? null), StoreCollections.SLUG)));
}
return $col;
  }

  static settings($raw: any): any {
let $cfg: any, $in: any, $k: any, $columns: any, $seen: any, $texts: any, $c: any, $col: any, $id: any, $key: any; $raw = R.s($raw); 
$cfg = R.cp(StoreFooter.defaults());
$in = (($raw === "") ? null : F.json_decode($raw, true));
if ((!F.is_array($in) || R.t(F.array_is_list($in)))) {
return $cfg;
}
L2: for (const [, v2] of R.each(R.l("about", "social", "line", "copyright"))) {
$k = v2;
if (F.array_key_exists($k, $in)) {
$cfg = R.put($cfg, [$k], R.t(R.at($in, $k)));
}
}
L3: for (const [, v3] of R.each(R.l("copyright_ar", "copyright_en"))) {
$k = v3;
$cfg = R.put($cfg, [$k], R.cp(StoreFooter.text((R.at($in, $k) ?? ""))));
}
$columns = R.l();
$seen = R.l();
$texts = 0;
L4: for (const [, v4] of R.each((F.is_array((R.at($in, "columns") ?? null)) ? F.array_values(R.at($in, "columns")) : R.l()))) {
$c = v4;
$col = (F.is_array($c) ? StoreFooter.readColumn($c) : null);
if (($col == null)) {
continue L4;
}
$id = ((R.at($col, "key") === "text") ? ("text:" + R.s(R.at($col, "id"))) : R.at($col, "key"));
if (((R.at($seen, $id) != null) || ((R.at($col, "key") === "text") && (R.cmp(($texts = R.num($texts) + 1), StoreFooter.MAX_TEXT) > 0)))) {
continue L4;
}
$seen = R.put($seen, [$id], true);
$columns = R.put($columns, [R.NEXT], R.cp($col));
}
L5: for (const [, v5] of R.each(StoreFooter.COLUMNS)) {
$key = v5;
if (!(R.at($seen, $key) != null)) {
$columns = R.put($columns, [R.NEXT], R.cp(StoreFooter.column($key)));
}
}
$cfg = R.put($cfg, ["columns"], R.cp($columns));
return $cfg;
  }

  static strings($raw: any, $pattern: any): any {
let $out: any, $v: any; $pattern = R.s($pattern); 
$out = R.l();
L6: for (const [, v6] of R.each((F.is_array($raw) ? F.array_slice(F.array_values($raw), 0, 40) : R.l()))) {
$v = v6;
if (((F.is_string($v) && (F.preg_match($pattern, $v) === 1)) && !F.in_array($v, R.cp($out), true))) {
$out = R.put($out, [R.NEXT], R.cp($v));
}
}
return $out;
  }

  static text($value: any): any {

return (R.t(F.is_scalar($value)) ? F.trim(F.str_replace("\r\n", "\n", R.s($value))) : "");
  }

  static view($cfg: any, $lang: any, $t: any, $base: any, $nav: any, $categories: any, $collections: any, $brand: any): any {
let $sfx: any, $titles: any, $bySlug: any, $c: any, $columns: any, $col: any, $title: any, $links: any, $slug: any, $mine: any; $lang = R.s($lang); $base = R.s($base); $brand = R.s($brand); 
$sfx = (($lang === "en") ? "_en" : "_ar");
$titles = R.m(["pages", R.at($t, "footPages")], ["shop", R.at($t, "footShop")], ["contact", R.at($t, "footContact")]);
$bySlug = R.l();
L7: for (const [, v7] of R.each($collections)) {
$c = v7;
$bySlug = R.put($bySlug, [R.at($c, "slug")], R.cp($c));
}
$columns = R.l();
L8: for (const [, v8] of R.each(R.at($cfg, "columns"))) {
$col = v8;
if (!R.t(R.at($col, "visible"))) {
continue L8;
}
$title = ((R.at($col, ("title" + R.s($sfx))) !== "") ? R.at($col, ("title" + R.s($sfx))) : (R.at($titles, R.at($col, "key")) ?? ""));
if ((R.at($col, "key") === "pages")) {
$links = R.cp(F.array_values(F.array_filter($nav, (($col: any): any => (($l: any): any => ((R.at($l, "href") != null) && !F.in_array(R.at($l, "key"), R.at($col, "hide"), true))))($col))));
if (!R.same($links, R.l())) {
$columns = R.put($columns, [R.NEXT], R.m(["key", "pages"], ["title", $title], ["links", R.cp($links)]));
}
continue L8;
}
if ((R.at($col, "key") === "shop")) {
$links = R.l();
if (R.t(R.at($col, "all"))) {
$links = R.put($links, [R.NEXT], R.m(["href", (R.s($base) + "/shop")], ["label", R.at($t, "all")], ["testid", null]));
}
L9: for (const [, v9] of R.each(R.at($col, "collections"))) {
$slug = v9;
if ((R.at($bySlug, $slug) != null)) {
$links = R.put($links, [R.NEXT], R.m(["href", ((((R.s($base) + "/shop?") + R.s(StoreCollections.QUERY)) + "=") + R.s($slug))], ["label", StoreCollections.title(R.at($bySlug, $slug), $lang)], ["testid", ("rb-foot-col-" + R.s($slug))]));
}
}
if (R.t(R.at($col, "categories"))) {
L10: for (const [, v10] of R.each($categories)) {
$c = v10;
$links = R.put($links, [R.NEXT], R.m(["href", ((R.s($base) + "/shop?cat=") + R.s(R.at($c, "id")))], ["label", R.at($c, "name")], ["testid", null]));
}
}
if (!R.same($links, R.l())) {
$columns = R.put($columns, [R.NEXT], R.m(["key", "shop"], ["title", $title], ["links", R.cp($links)]));
}
continue L8;
}
if ((R.at($col, "key") === "contact")) {
$columns = R.put($columns, [R.NEXT], R.cp(R.add(R.m(["key", "contact"], ["title", $title]), F.array_intersect_key($col, F.array_flip(StoreFooter.CONTACT)))));
continue L8;
}
if (((R.at($col, ("title" + R.s($sfx))) !== "") || (R.at($col, ("body" + R.s($sfx))) !== ""))) {
$columns = R.put($columns, [R.NEXT], R.m(["key", "text"], ["id", R.at($col, "id")], ["title", R.at($col, ("title" + R.s($sfx)))], ["body", R.at($col, ("body" + R.s($sfx)))]));
}
}
$mine = R.at($cfg, ("copyright" + R.s($sfx)));
return R.m(["about", R.at($cfg, "about")], ["social", R.at($cfg, "social")], ["columns", R.cp($columns)], ["line", R.at($cfg, "line")], ["copyright", (!R.t(R.at($cfg, "copyright")) ? null : (($mine !== "") ? $mine : ((("© " + R.s(R.prop(F.now(), "year"))) + " ") + R.s($brand))))]);
  }
}
R.register(StoreFooter)

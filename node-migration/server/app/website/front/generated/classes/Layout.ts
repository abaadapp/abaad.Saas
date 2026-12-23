// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Theme } from './Theme.js'
import { R, F } from '../../runtime/index.js'

export class Layout {
  static fqcn = "App\\Support\\Website\\Layout"
  static get ALLOWED(): any { return R.once(this, 'ALLOWED', () => R.m(["width", R.l("normal", "narrow", "wide", "full")], ["density", R.l("balanced", "compact", "spacious")], ["scale", R.l("balanced", "compact", "editorial", "display", "precise")], ["heading", R.l("center", "start", "editorial")], ["header", R.l("minimal", "centered", "commerce", "editorial")], ["hero", R.l("classic", "centered", "split", "editorial", "showcase")], ["card", R.l("plain", "soft", "commerce", "editorial", "bare")], ["grid", R.l("classic", "dense", "large", "editorial")], ["ratio", R.l("square", "portrait", "landscape")], ["categories", R.l("cards", "pills", "covers", "tiles", "list")], ["footer", R.l("columns", "minimal", "brand", "split")], ["surface_style", R.l("bordered", "flat", "raised")])) }

  static defaults(): any {

return R.add(F.array_map((($values: any): any => R.at($values, 0)), Layout.ALLOWED), R.m(["heading_font", ""]));
  }

  static normalize($input: any, $current: any = R.l()): any {
let $base: any, $out: any, $key: any, $values: any, $raw: any, $font: any; 
$base = F.array_merge(Layout.defaults(), F.array_intersect_key($current, Layout.defaults()));
$out = R.l();
L1: for (const [k1, v1] of R.each(Layout.ALLOWED)) {
$key = k1;
$values = v1;
$raw = R.s((R.t(F.is_scalar((R.at($input, $key) ?? null))) ? R.at($input, $key) : ""));
$out = R.put($out, [$key], R.cp((F.in_array($raw, $values, true) ? $raw : R.s(R.at($base, $key)))));
}
$font = R.s((R.t(F.is_scalar((R.at($input, "heading_font") ?? null))) ? R.at($input, "heading_font") : ""));
$out = R.put($out, ["heading_font"], R.cp((F.array_key_exists($font, Theme.FONTS) ? $font : R.s((R.at($base, "heading_font") ?? "")))));
return $out;
  }
}
R.register(Layout)

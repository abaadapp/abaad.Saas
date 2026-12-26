// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Color } from './Color.js'
import { R, F } from '../../runtime/index.js'

export class Document_Theme {
  static fqcn = "App\\Support\\Document\\Theme"
  static get DEFAULTS(): any { return R.once(this, 'DEFAULTS', () => R.m(["primary", "#111827"], ["accent", ""])) }
  static get GEOMETRY(): any { return R.once(this, 'GEOMETRY', () => R.m(["spacing", 6], ["field_line", 14.6], ["field_gap", 21.6], ["section_gap", 15], ["radius", 3], ["radius_lg", 6], ["cover_height", 108], ["logo_height", 40], ["text_xs", 10], ["text_sm", 11], ["text_base", 12], ["text_md", 13], ["text_lg", 18], ["text_xl", 24], ["text_currency", 14], ["text_display", 28.8])) }
  static get PRINT_CONTRAST(): any { return R.once(this, 'PRINT_CONTRAST', () => 6) }

  static async ink($color: any, $on: any = "#ffffff"): Promise<any> {
let $out: any, $i: any; $color = R.s($color); $on = R.s($on); 
$out = $color;
L1: for (($i = 0); ((R.cmp($i, 20) < 0) && (R.cmp((await Color.contrast($out, $on)), Document_Theme.PRINT_CONTRAST) < 0)); (($i = R.num($i) + 1) - 1)) {
$out = (await Color.darken($out, 0.08));
}
return $out;
  }

  static normalize($input: any, $current: any = R.l()): any {
let $base: any; 
$base = F.array_merge(Document_Theme.DEFAULTS, F.array_intersect_key($current, Document_Theme.DEFAULTS));
return R.m(["primary", Color.normalize((R.at($input, "primary") ?? null), R.at($base, "primary"))], ["accent", (F.array_key_exists("accent", $input) ? Color.normalize(R.at($input, "accent"), "") : R.at($base, "accent"))]);
  }

  static async tokens($brand: any = R.l(), $scale: any = 1): Promise<any> {
let $primary: any, $accentRaw: any, $accent: any, $ink: any, $paper: any; $scale = R.num($scale); 
$primary = Color.normalize((R.at($brand, "primary") ?? null), R.at(Document_Theme.DEFAULTS, "primary"));
$accentRaw = Color.normalize((R.at($brand, "accent") ?? null), "");
$accent = (($accentRaw !== "") ? $accentRaw : (await Color.mix($primary, "#ffffff", 0.3)));
$ink = "#354058";
$paper = "#ffffff";
return R.m(["primary", $primary], ["accent", $accent], ["primary_ink", (await Document_Theme.ink($primary, $paper))], ["accent_ink", (await Document_Theme.ink($accent, $paper))], ["on_primary", (await Color.readableOn($primary))], ["on_accent", (await Color.readableOn($accent))], ["primary_wash", (await Color.mix($primary, $paper, 0.94))], ["primary_tint", (await Color.mix($primary, $paper, 0.88))], ["primary_edge", (await Color.mix($primary, $paper, 0.8))], ["text", $ink], ["muted", (await Color.mix($ink, $paper, 0.42))], ["faint", (await Color.mix($ink, $paper, 0.6))], ["second", "#8898b3"], ["background", $paper], ["surface", "#fafafa"], ["border", "#cbd5e1"], ["rule", "#cbd5e1"], ["radius", R.at(Document_Theme.GEOMETRY, "radius")], ["radius_lg", R.at(Document_Theme.GEOMETRY, "radius_lg")], ["spacing", R.at(Document_Theme.GEOMETRY, "spacing")], ["cover_height", R.at(Document_Theme.GEOMETRY, "cover_height")], ["logo_height", R.at(Document_Theme.GEOMETRY, "logo_height")], ["scale", $scale]);
  }
}
R.register(Document_Theme)

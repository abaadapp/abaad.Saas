// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Color } from './Color.js'
import { R, F } from '../../runtime/index.js'

export class Theme {
  static fqcn = "App\\Support\\Website\\Theme"
  static get FONTS(): any { return R.once(this, 'FONTS', () => R.m(["system", "خط النظام (الأسرع)"], ["cairo", "القاهرة"], ["tajawal", "تجوّل"], ["almarai", "المراعي"], ["ibm-plex-arabic", "IBM Plex عربي"], ["rubik", "روبيك"], ["amiri", "أميري (للعناوين)"])) }
  static get DEFAULTS(): any { return R.once(this, 'DEFAULTS', () => R.m(["primary", "#111111"], ["background", "#ffffff"], ["text", "#111111"], ["font", "system"], ["radius", "medium"], ["button", "solid"])) }
  static get RADII(): any { return R.once(this, 'RADII', () => R.m(["none", "حادّة"], ["small", "خفيفة"], ["medium", "متوسطة"], ["large", "دائرية"])) }
  static get BUTTONS(): any { return R.once(this, 'BUTTONS', () => R.m(["solid", "ممتلئ"], ["outline", "محدَّد"], ["soft", "فاتح"])) }
  static get MIN_CONTRAST(): any { return R.once(this, 'MIN_CONTRAST', () => 4.5) }
  static get RADIUS_PX(): any { return R.once(this, 'RADIUS_PX', () => R.m(["none", 0], ["small", 6], ["medium", 12], ["large", 999])) }

  static color($value: any, $fallback: any): any {
$fallback = R.s($fallback); 
return Color.normalize($value, $fallback);
  }

  static async contrast($a: any, $b: any): Promise<any> {
$a = R.s($a); $b = R.s($b); 
return (await Color.contrast($a, $b));
  }

  static async darken($hex: any, $amount: any): Promise<any> {
$hex = R.s($hex); $amount = R.num($amount); 
return (await Color.darken($hex, $amount));
  }

  static async lighten($hex: any, $amount: any): Promise<any> {
$hex = R.s($hex); $amount = R.num($amount); 
return (await Color.lighten($hex, $amount));
  }

  static luminance($hex: any): any {
$hex = R.s($hex); 
return Color.luminance($hex);
  }

  static async mix($a: any, $b: any, $weight: any): Promise<any> {
$a = R.s($a); $b = R.s($b); $weight = R.num($weight); 
return (await Color.mix($a, $b, $weight));
  }

  static async normalize($input: any, $current: any = R.l()): Promise<any> {
let $base: any, $theme: any; 
$base = F.array_merge(Theme.DEFAULTS, F.array_intersect_key($current, Theme.DEFAULTS));
$theme = R.m(["primary", Theme.color((R.at($input, "primary") ?? null), R.at($base, "primary"))], ["background", Theme.color((R.at($input, "background") ?? null), R.at($base, "background"))], ["text", Theme.color((R.at($input, "text") ?? null), R.at($base, "text"))], ["font", Theme.pick((R.at($input, "font") ?? null), Theme.FONTS, R.at($base, "font"))], ["radius", Theme.pick((R.at($input, "radius") ?? null), Theme.RADII, R.at($base, "radius"))], ["button", Theme.pick((R.at($input, "button") ?? null), Theme.BUTTONS, R.at($base, "button"))]);
if ((R.cmp((await Theme.contrast(R.at($theme, "text"), R.at($theme, "background"))), Theme.MIN_CONTRAST) < 0)) {
$theme = R.put($theme, ["text"], R.cp((await Theme.readableOn(R.at($theme, "background")))));
}
return $theme;
  }

  static pick($value: any, $allowed: any, $fallback: any): any {
let $raw: any; $fallback = R.s($fallback); 
$raw = R.s((R.t(F.is_scalar($value)) ? $value : ""));
return (F.array_key_exists($raw, $allowed) ? $raw : $fallback);
  }

  static async readableOn($background: any): Promise<any> {
$background = R.s($background); 
return (await Color.readableOn($background));
  }

  static async tokens($theme: any): Promise<any> {
let $dark: any; 
$theme = (await Theme.normalize($theme));
$dark = (R.cmp(Theme.luminance(R.at($theme, "background")), 0.4) < 0);
return R.add($theme, R.m(["on_primary", (await Theme.readableOn(R.at($theme, "primary")))], ["surface", (R.t($dark) ? (await Theme.lighten(R.at($theme, "background"), 0.06)) : (await Theme.darken(R.at($theme, "background"), 0.03)))], ["border", (R.t($dark) ? (await Theme.lighten(R.at($theme, "background"), 0.14)) : (await Theme.darken(R.at($theme, "background"), 0.1)))], ["muted", (await Theme.mix(R.at($theme, "text"), R.at($theme, "background"), 0.45))], ["radius_px", R.at(Theme.RADIUS_PX, R.at($theme, "radius"))]));
  }
}
R.register(Theme)

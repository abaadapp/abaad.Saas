// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ProductImages } from './ProductImages.js'
import { StoreImageUpload } from './StoreImageUpload.js'
import { R, F, Storage } from '../../runtime/index.js'

export class ImageVariants {
  static fqcn = "App\\Support\\ImageVariants"
  static get DISPLAY(): any { return R.once(this, 'DISPLAY', () => 0) }
  static get THUMB(): any { return R.once(this, 'THUMB', () => 640) }
  static get DISK(): any { return R.once(this, 'DISK', () => "public") }
  static get MID(): any { return R.once(this, 'MID', () => 1280) }
  static get SIDES(): any { return R.once(this, 'SIDES', () => R.m(["products", ProductImages.MAX_SIDE], ["website", StoreImageUpload.MAX_SIDE])) }

  static base($path: any): any {
$path = R.s($path); 
return R.s(F.preg_replace("/(\\.w\\d+\\.webp)+$/", "", $path));
  }

  static chosen($raw: any, $side: any): any {
let $display: any, _t1: any, $wanted: any, $candidate: any; $raw = R.s($raw); $side = R.int($side); 
if (((($display = ImageVariants.display($raw)) == null) || F.str_ends_with($raw, ((".w" + R.s(ImageVariants.THUMB)) + ".webp")))) {
return $raw;
}
$wanted = (_t1 = $side, (R.same(_t1, ImageVariants.THUMB)) ? R.l(ImageVariants.path($raw, ImageVariants.THUMB), ImageVariants.path($raw, ImageVariants.MID), $display) : (R.same(_t1, ImageVariants.MID)) ? R.l(ImageVariants.path($raw, ImageVariants.MID), $display) : R.l($display));
L1: for (const [, v1] of R.each($wanted)) {
$candidate = v1;
if ((R.same($candidate, $raw) || R.t(F.is_file(R.call(Storage.disk(ImageVariants.DISK), "path", [$candidate]))))) {
return $candidate;
}
}
return $raw;
  }

  static display($path: any): any {
let $side: any; $path = R.s($path); 
$side = ImageVariants.side($path);
return (($side == null) ? null : ImageVariants.path($path, $side));
  }

  static isPath($raw: any): any {
$raw = R.s($raw); 
return (((((($raw !== "") && !F.str_starts_with($raw, "/")) && !F.str_contains($raw, "://")) && !F.str_contains($raw, "..")) && !F.str_contains($raw, ":")) && (ImageVariants.side($raw) != null));
  }

  static link($value: any, $side: any): any {
let $parts: any, _t1: any, $prefix: any, $raw: any, $chosen: any; if ($value != null) $value = R.s($value); $side = R.int($side); 
$value = F.trim(R.s($value));
$parts = ImageVariants.stored($value);
if (($parts == null)) {
return $value;
}
(_t1 = $parts, $prefix = R.at(_t1, 0), $raw = R.at(_t1, 1), _t1);
$chosen = ImageVariants.chosen($raw, $side);
return (R.same($chosen, $raw) ? $value : (R.s($prefix) + R.s($chosen)));
  }

  static path($path: any, $side: any): any {
$path = R.s($path); $side = R.int($side); 
return (((R.s(ImageVariants.base($path)) + ".w") + R.s($side)) + ".webp");
  }

  static side($path: any): any {
$path = R.s($path); 
return (R.at(ImageVariants.SIDES, F.strtok($path, "/")) ?? null);
  }

  static async srcset($value: any, $url: any = null): Promise<any> {
let $parts: any, _t1: any, $prefix: any, $raw: any, $disk: any, $set: any, $candidate: any, $info: any, $link: any; if ($value != null) $value = R.s($value); 
$value = F.trim(R.s($value));
$parts = (ImageVariants.stored($value) ?? (R.t(ImageVariants.isPath($value)) ? R.l("", $value) : null));
if (($parts == null)) {
return null;
}
(_t1 = $parts, $prefix = R.at(_t1, 0), $raw = R.at(_t1, 1), _t1);
$disk = Storage.disk(ImageVariants.DISK);
$set = R.l();
L2: for (const [, v2] of R.each(F.array_unique(R.l(ImageVariants.chosen($raw, ImageVariants.THUMB), ImageVariants.chosen($raw, ImageVariants.MID), ImageVariants.chosen($raw, ImageVariants.DISPLAY))))) {
$candidate = v2;
$info = F.getimagesize(R.call($disk, "path", [$candidate]));
if ((F.is_array($info) && (R.cmp(R.at($info, 0), 0) > 0))) {
$link = (($prefix === "") ? Storage.url($candidate) : (R.s($prefix) + R.s($candidate)));
$set = R.put($set, [R.int(R.at($info, 0))], (((R.s((($url == null) ? $link : (await R.fn($url)($link)))) + " ") + R.s(R.int(R.at($info, 0)))) + "w"));
}
}
F.ksort($set);
return ((F.count(R.cp($set)) > 1) ? F.implode(", ", R.cp($set)) : null);
  }

  static stored($value: any): any {
let $disk: any, $path: any, $app: any, $prefix: any, $raw: any; $value = R.s($value); 
if ((($value === "") || R.t(F.preg_match("/[?#\\\\\\s]|\\.\\./", $value)))) {
return null;
}
$disk = (F.rtrim(R.call(Storage.disk(ImageVariants.DISK), "url", [""]), "/") + "/");
$path = (F.rtrim(R.s(F.parse_url($disk, 5)), "/") + "/");
$app = (F.rtrim(R.s(F.config("app.url")), "/") + R.s($path));
L3: for (const [, v3] of R.each(F.array_unique(R.l($disk, $path, $app)))) {
$prefix = v3;
if ((($prefix !== "/") && F.str_starts_with($value, $prefix))) {
$raw = F.substr($value, F.strlen($prefix));
return (R.t(ImageVariants.isPath($raw)) ? R.l($prefix, $raw) : null);
}
}
return null;
  }

  static url($raw: any, $side: any): any {
if ($raw != null) $raw = R.s($raw); $side = R.int($side); 
if (F.blank($raw)) {
return "";
}
if (F.str_starts_with($raw, "http")) {
return $raw;
}
return Storage.url(ImageVariants.chosen($raw, $side));
  }
}
R.register(ImageVariants)

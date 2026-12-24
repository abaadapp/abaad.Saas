// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Sections } from './Sections.js'
import { ImageVariants } from './ImageVariants.js'
import { R, F, Storage } from '../../runtime/index.js'

export class Media {
  static fqcn = "App\\Support\\Website\\Media"

  static absolute($type: any, $data: any): any {
let $fields: any, $key: any, $subs: any; $type = R.s($type); $data = R.cp($data); 
$fields = Media.fields($type);
L1: for (const [, v1] of R.each(R.at($fields, "flat"))) {
$key = v1;
if ((R.at($data, $key) != null)) {
$data = R.put($data, [$key], R.cp((Media.url(Media.lighter(R.s(R.at($data, $key)))) ?? "")));
}
}
L2: for (const [k2, v2] of R.each(R.at($fields, "lists"))) {
$key = k2;
$subs = v2;
if (!F.is_array((R.at($data, $key) ?? null))) {
continue L2;
}
$data = R.put($data, [$key], R.cp(F.array_map((($subs: any): any => (($row: any): any => { let $sub: any; $row = R.cp($row); L3: for (const [, v3] of R.each($subs)) {
$sub = v3;
if ((F.is_array(R.cp($row)) && (R.at($row, $sub) != null))) {
$row = R.put($row, [$sub], R.cp((Media.url(Media.lighter(R.s(R.at($row, $sub)))) ?? "")));
}
}
return $row; }))($subs), R.at($data, $key))));
}
return $data;
  }

  static fields($type: any): any {
let $flat: any, $lists: any, $key: any, $field: any, $sub: any, $spec: any; $type = R.s($type); 
$flat = R.l();
$lists = R.l();
L4: for (const [k4, v4] of R.each((R.at(R.at(Sections.CATALOGUE, $type), "fields") ?? R.l()))) {
$key = k4;
$field = v4;
if (((R.at($field, "type") ?? "") === "image")) {
$flat = R.put($flat, [R.NEXT], R.cp($key));
continue L4;
}
L5: for (const [k5, v5] of R.each((R.at($field, "item") ?? R.l()))) {
$sub = k5;
$spec = v5;
if (((R.at($spec, "type") ?? "") === "image")) {
$lists = R.put($lists, [$key, R.NEXT], R.cp($sub));
}
}
}
return R.m(["flat", R.cp($flat)], ["lists", R.cp($lists)]);
  }

  static lighter($value: any): any {
$value = R.s($value); 
$value = F.trim($value);
if ((($value === "") || F.str_starts_with($value, "data:"))) {
return $value;
}
return ((F.str_contains($value, "://") || F.str_starts_with($value, "/")) ? ImageVariants.link($value, ImageVariants.DISPLAY) : ImageVariants.url($value, ImageVariants.DISPLAY));
  }

  static url($value: any): any {
let $path: any; if ($value != null) $value = R.s($value); 
$value = F.trim(R.s($value));
if (($value === "")) {
return null;
}
if ((F.str_starts_with($value, "http://") || F.str_starts_with($value, "https://"))) {
return $value;
}
if (F.str_starts_with($value, "data:image/")) {
return $value;
}
$path = (F.str_starts_with($value, "/") ? $value : Storage.url($value));
return ((F.rtrim(R.s(F.config("app.url")), "/") + "/") + F.ltrim($path, "/"));
  }
}
R.register(Media)

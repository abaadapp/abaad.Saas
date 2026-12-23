// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class StoreAsset {
  static fqcn = "App\\Support\\Store\\StoreAsset"
  static get _stamps(): any { return R.sget(this, 'stamps', () => R.l()) }
  static set _stamps(v: any) { R.sset(this, 'stamps', v) }

  static stamp($path: any): any {
let $file: any; $path = R.s($path); 
$file = F.public_path(F.ltrim(R.s(F.parse_url($path, 5)), "/"));
return (R.t(F.is_file($file)) ? F.substr(F.md5(R.s(F.filemtime($file))), 0, 8) : "");
  }

  static url($path: any): any {
let _t1: any, $stamp: any; $path = R.s($path); 
$stamp = ((R.at(StoreAsset._stamps, $path) ?? (_t1 = StoreAsset.stamp($path), StoreAsset._stamps = R.put(StoreAsset._stamps, [$path], _t1), _t1)));
return (($stamp === "") ? $path : ((R.s($path) + "?v=") + R.s($stamp)));
  }
}
R.register(StoreAsset)

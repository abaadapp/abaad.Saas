// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class PrinterAddress {
  static fqcn = "App\\Rules\\PrinterAddress"

  static allows($address: any): any {
$address = R.s($address); 
$address = F.trim($address);
return ((R.t(PrinterAddress.privateIpv4($address)) || R.t(PrinterAddress.privateIpv6($address))) || R.t(PrinterAddress.mdns($address)));
  }

  static mdns($address: any): any {
let $name: any, $labels: any, $label: any; $address = R.s($address); 
$name = F.strtolower($address);
if (!F.str_ends_with($name, ".local")) {
return false;
}
$labels = F.explode(".", F.substr($name, 0, (-F.strlen(".local"))));
L1: for (const [, v1] of R.each($labels)) {
$label = v1;
if (!R.t(F.preg_match("/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/", $label))) {
return false;
}
}
return true;
  }

  static privateIpv4($address: any): any {
let $m: any, _t1: any, $a: any, $b: any, $part: any; $address = R.s($address); 
if (!R.t(F.preg_match("/^(0|[1-9]\\d{0,2})\\.(0|[1-9]\\d{0,2})\\.(0|[1-9]\\d{0,2})\\.(0|[1-9]\\d{0,2})$/", $address, (m: any) => ($m = m)))) {
return false;
}
(_t1 = R.l(R.int(R.at($m, 1)), R.int(R.at($m, 2))), $a = R.at(_t1, 0), $b = R.at(_t1, 1), _t1);
L2: for (const [, v2] of R.each(F.array_slice($m, 1))) {
$part = v2;
if ((R.int($part) > 255)) {
return false;
}
}
return (((($a === 10) || ((($a === 172) && (R.cmp($b, 16) >= 0)) && (R.cmp($b, 31) <= 0))) || (($a === 192) && ($b === 168))) || (($a === 169) && ($b === 254)));
  }

  static privateIpv6($address: any): any {
let $bytes: any, $first: any, $second: any; $address = R.s($address); 
if ((!F.str_contains($address, ":") || (F.filter_var($address, 275, 2097152) === false))) {
return false;
}
$bytes = F.inet_pton($address);
if (($bytes === false)) {
return false;
}
$first = F.ord(R.at($bytes, 0));
$second = F.ord(R.at($bytes, 1));
return (((R.int($first) & R.int(254)) === 252) || (($first === 254) && ((R.int($second) & R.int(192)) === 128)));
  }
}
R.register(PrinterAddress)

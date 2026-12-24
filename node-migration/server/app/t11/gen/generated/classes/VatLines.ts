// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Baisa } from './Baisa.js'
import { R, F, BigInteger } from '../../runtime/index.js'

export class VatLines {
  static fqcn = "App\\Support\\VatLines"

  static document($lines: any, $discountB: any, $inclusive: any): any {
let $nets: any, $shares: any, $out: any, $tax: any, $i: any, $l: any, $taxable: any, $lineTax: any; $discountB = R.int($discountB); $inclusive = R.t($inclusive); 
$nets = F.array_map((($l: any): any => F.max(0, R.int(R.at($l, "net")))), $lines);
$shares = Baisa.spread($discountB, $nets);
$out = R.l();
$tax = 0;
L1: for (const [k1, v1] of R.each($lines)) {
$i = k1;
$l = v1;
$taxable = (R.num(R.at($nets, $i)) - R.num(R.at($shares, $i)));
$lineTax = VatLines.lineTax($taxable, R.num(R.at($l, "rate")), $inclusive);
$tax = R.add($tax, $lineTax);
$out = R.put($out, [R.NEXT], R.m(["net", R.at($nets, $i)], ["discount", R.at($shares, $i)], ["taxable", $taxable], ["tax", $lineTax]));
}
return R.m(["tax", R.cp($tax)], ["lines", R.cp($out)]);
  }

  static lineTax($netB: any, $rate: any, $inclusive: any): any {
let _t1: any, $rn: any, $rd: any, $num: any, $den: any; $netB = R.int($netB); $rate = R.num($rate); $inclusive = R.t($inclusive); 
if (((R.cmp($netB, 0) <= 0) || (R.cmp($rate, 0) <= 0))) {
return 0;
}
(_t1 = Baisa.exact($rate), $rn = R.at(_t1, 0), $rd = R.at(_t1, 1), _t1);
$num = R.call(BigInteger.of($netB), "multipliedBy", [$rn]);
$den = (R.t($inclusive) ? R.call(R.call($rd, "multipliedBy", [100]), "plus", [$rn]) : R.call($rd, "multipliedBy", [100]));
return R.call(Baisa.halfUp($num, $den), "toInt", []);
  }
}
R.register(VatLines)

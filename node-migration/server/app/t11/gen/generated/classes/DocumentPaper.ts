// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class DocumentPaper {
  static fqcn = "App\\Support\\DocumentPaper"

  static qty($value: any): any {
let $n: any; 
$n = R.num($value);
return (R.eq($n, R.int($n)) ? R.s(R.int($n)) : F.rtrim(F.rtrim(F.number_format($n, 3, ".", ""), "0"), "."));
  }
}
R.register(DocumentPaper)

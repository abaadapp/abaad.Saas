// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class DocumentRenderer {
  static fqcn = "App\\Support\\DocumentRenderer"

  static scale($font: any): any {
let _t1: any; $font = R.s($font); 
return (_t1 = $font, (_t1 === "صغير") ? 0.9 : (_t1 === "كبير") ? 1.14 : 1);
  }
}
R.register(DocumentRenderer)

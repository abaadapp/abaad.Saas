// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, RuntimeException } from '../../runtime/index.js'

export class QuickLinkFailed extends RuntimeException {
  static fqcn = "App\\Support\\Paymob\\QuickLinkFailed"
  uncertain: any

  constructor($message: any = "", $code: any = 0, $uncertain: any = false) {
super()
void $uncertain; $message = R.s($message); $code = R.int($code); $uncertain = R.t($uncertain); this.uncertain = $uncertain; 
super.__construct($message, $code);
  }
}
R.register(QuickLinkFailed)

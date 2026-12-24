// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, RuntimeException } from '../../runtime/index.js'

export class ReceiveRefused extends RuntimeException {
  static fqcn = "App\\Support\\ReceiveRefused"
  tone: any

  constructor($message: any, $tone: any = "danger") {
super()
void $tone; $message = R.s($message); $tone = R.s($tone); this.tone = $tone; 
super.__construct($message);
  }
}
R.register(ReceiveRefused)

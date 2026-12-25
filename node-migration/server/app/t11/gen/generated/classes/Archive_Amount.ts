// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Archive_Amount {
  static fqcn = "App\\Support\\Archive\\Amount"
  value: any

  constructor($value: any) {
void $value; $value = R.num($value); this.value = $value; 

  }

  static of($value: any): any {

return new Archive_Amount(R.num($value));
  }
}
R.register(Archive_Amount)

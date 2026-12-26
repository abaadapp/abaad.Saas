// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Text {
  static fqcn = "App\\Support\\Archive\\Text"
  value: any

  constructor($value: any) {
void $value; $value = R.s($value); this.value = $value; 

  }

  static of($value: any): any {
if ($value != null) $value = R.s($value); 
return new Text(R.s($value));
  }
}
R.register(Text)

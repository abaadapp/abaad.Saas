// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class Customers {
  static fqcn = "App\\Support\\Customers"

  static asEntered($data: any): any {
$data = R.cp($data); 
if (F.array_key_exists("name", R.cp($data))) {
$data = R.put($data, ["name"], R.cp(F.trim(R.s(R.at($data, "name")))));
}
R.unset($data, ["name_en"]);
return $data;
  }
}
R.register(Customers)

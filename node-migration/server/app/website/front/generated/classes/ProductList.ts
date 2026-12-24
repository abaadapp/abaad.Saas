// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class ProductList {
  static fqcn = "App\\Support\\Store\\ProductList"

  static async pick($shown: any, $ids: any): Promise<any> {
let $byId: any; 
$byId = R.call($shown, "keyBy", ["id"]);
return R.call(R.call((await R.call(F.collect($ids), "map", [(async ($id: any) => { $id = R.int($id); return (await R.call($byId, "get", [$id])) })])), "filter", []), "values", []);
  }
}
R.register(ProductList)

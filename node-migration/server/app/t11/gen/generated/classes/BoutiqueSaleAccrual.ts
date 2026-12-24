// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Boutique } from './Boutique.js'
import { R } from '../../runtime/index.js'

export class BoutiqueSaleAccrual {
  static fqcn = "App\\Support\\BoutiqueSaleAccrual"
  static get SOLD_BY_BOUTIQUE(): any { return R.once(this, 'SOLD_BY_BOUTIQUE', () => "boutique") }

  static async decide($boutique: any, $at: any = null): Promise<any> {
let _t1: any; 
if ((($boutique == null) || R.same(R.prop($boutique, "sold_in_name"), BoutiqueSaleAccrual.SOLD_BY_BOUTIQUE))) {
return null;
}
return (_t1 = (await R.call($boutique, "classAt", [$at])), (R.same(_t1, Boutique.CLASS_AGENT)) ? R.m(["account", "boutique_shares"], ["class", Boutique.CLASS_AGENT]) : (R.same(_t1, Boutique.CLASS_PRINCIPAL)) ? R.m(["account", "consigned_cogs"], ["class", Boutique.CLASS_PRINCIPAL]) : null);
  }
}
R.register(BoutiqueSaleAccrual)

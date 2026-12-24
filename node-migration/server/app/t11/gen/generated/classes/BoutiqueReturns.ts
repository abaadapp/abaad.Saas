// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { BoutiqueReturn } from './BoutiqueReturn.js'
import { BoutiqueReturnRecovery } from './BoutiqueReturnRecovery.js'
import { BoutiqueSettlement } from './BoutiqueSettlement.js'
import { R, F } from '../../runtime/index.js'

export class BoutiqueReturns {
  static fqcn = "App\\Support\\BoutiqueReturns"
  static get SOURCE(): any { return R.once(this, 'SOURCE', () => "مرتجع بوتيك") }

  static async payable($expense: any): Promise<any> {

return F.max(0, F.round((R.num(R.prop($expense, "amount")) - R.num((await BoutiqueReturns.reductions($expense)))), 3));
  }

  static async reductions($expense: any): Promise<any> {
let $sheet: any, $notes: any, $offsets: any; 
$sheet = (await BoutiqueReturns.sheetOf($expense));
if (($sheet == null)) {
return 0;
}
$notes = R.num((await R.call(R.call(BoutiqueReturn.query().where("boutique_settlement_id", R.prop($sheet, "id")), "where", ["status", BoutiqueReturn.REDUCED]), "sum", ["amount"])));
$offsets = R.num((await R.call(R.call(BoutiqueReturnRecovery.query().where("boutique_settlement_id", R.prop($sheet, "id")), "where", ["kind", BoutiqueReturnRecovery.OFFSET]), "sum", ["amount"])));
return F.round(R.add($notes, $offsets), 3);
  }

  static async sheetOf($expense: any): Promise<any> {

return (await R.call(R.call(BoutiqueSettlement.query().where("business_id", R.prop($expense, "business_id")), "where", ["expense_id", R.prop($expense, "id")]), "first", []));
  }
}
R.register(BoutiqueReturns)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Boutique } from './Boutique.js'
import { BoutiqueMoney } from './BoutiqueMoney.js'
import { Baisa } from './Baisa.js'
import { Expense } from './Expense.js'
import { R, F } from '../../runtime/index.js'
import { Ledger } from '../../native/ledger.js'

export class StockLosses {
  static fqcn = "App\\Support\\StockLosses"
  static get SOURCE(): any { return R.once(this, 'SOURCE', () => "تعديل مخزون") }
  static get CONSIGNED_TYPE(): any { return R.once(this, 'CONSIGNED_TYPE', () => "فقد قطعة أمانة") }
  static get EXPENSE_METHOD(): any { return R.once(this, 'EXPENSE_METHOD', () => "قيد داخلي") }

  static async consigned($product: any, $delta: any, $shopBears: any, $description: any, $when: any, $branchId: any = null, $userId: any = null, $employeeName: any = null, $sourceable: any = null): Promise<any> {
let $boutique: any, $bears: any, $net: any, $value: any, $businessId: any; $delta = R.int($delta); if ($shopBears != null) $shopBears = R.t($shopBears); $description = R.s($description); if ($branchId != null) $branchId = R.int($branchId); if ($userId != null) $userId = R.int($userId); if ($employeeName != null) $employeeName = R.s($employeeName); 
if (!R.t(R.prop($product, "boutique_id"))) {
return false;
}
if ((R.cmp($delta, 0) >= 0)) {
return true;
}
$boutique = (await R.call(Boutique.query().where("business_id", R.prop($product, "business_id")), "find", [R.prop($product, "boutique_id")]));
$bears = ($shopBears ?? R.t((R.prop($boutique, "shop_bears_loss") ?? false)));
if ((!R.t($bears) || !R.t($boutique))) {
return true;
}
$net = R.at(BoutiqueMoney.split(BoutiqueMoney.baisa(R.prop($product, "price")), BoutiqueMoney.rate(R.prop($boutique, "commission_rate"))), "net");
$value = Baisa.toMoney((R.num($net) * F.abs($delta)));
if ((R.cmp($value, 0) <= 0)) {
return true;
}
$businessId = R.int(R.prop($product, "business_id"));
(await Ledger.post($businessId, $description, R.l(R.m(["account", "stock_loss"], ["debit", $value]), R.m(["account", "boutique_payable"], ["credit", $value])), $when, StockLosses.SOURCE, $branchId, $userId, $sourceable));
(await StockLosses.expense($businessId, $value, $description, $when, $branchId, $employeeName, StockLosses.CONSIGNED_TYPE));
return true;
  }

  static async expense($businessId: any, $value: any, $description: any, $when: any, $branchId: any, $employeeName: any, $expenseType: any): Promise<any> {
$businessId = R.int($businessId); $value = R.num($value); $description = R.s($description); if ($branchId != null) $branchId = R.int($branchId); if ($employeeName != null) $employeeName = R.s($employeeName); $expenseType = R.s($expenseType); 
(await Expense.query().create(R.m(["business_id", $businessId], ["branch_id", $branchId], ["reference", ((("SHR-" + R.s(R.call($when, "format", ["YmdHis"]))) + "-") + R.s(F.random_int(100, 999)))], ["type", $expenseType], ["description", $description], ["amount", $value], ["method", StockLosses.EXPENSE_METHOD], ["employee_name", $employeeName], ["spent_at", R.call($when, "toDateString", [])])));
  }

  static async record($businessId: any, $value: any, $loss: any, $description: any, $when: any, $branchId: any = null, $userId: any = null, $employeeName: any = null, $expenseType: any = "فاقد جرد", $sourceable: any = null, $lossAccount: any = "other_expenses", $gainAccount: any = "cogs"): Promise<any> {
$businessId = R.int($businessId); $value = R.num($value); $loss = R.t($loss); $description = R.s($description); if ($branchId != null) $branchId = R.int($branchId); if ($userId != null) $userId = R.int($userId); if ($employeeName != null) $employeeName = R.s($employeeName); $expenseType = R.s($expenseType); $lossAccount = R.s($lossAccount); $gainAccount = R.s($gainAccount); 
$value = F.round($value, 3);
if ((R.cmp($value, 0) <= 0)) {
return null;
}
(await Ledger.post($businessId, $description, (R.t($loss) ? R.l(R.m(["account", $lossAccount], ["debit", $value]), R.m(["account", "inventory"], ["credit", $value])) : R.l(R.m(["account", "inventory"], ["debit", $value]), R.m(["account", $gainAccount], ["credit", $value]))), $when, StockLosses.SOURCE, $branchId, $userId, $sourceable));
if (!R.t($loss)) {
return null;
}
(await StockLosses.expense($businessId, $value, $description, $when, $branchId, $employeeName, $expenseType));
  }
}
R.register(StockLosses)

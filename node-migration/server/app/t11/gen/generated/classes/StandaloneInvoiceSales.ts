// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Order } from './Order.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { R, F, DB } from '../../runtime/index.js'
import { Ledger } from '../../native/ledger.js'

export class StandaloneInvoiceSales {
  static fqcn = "App\\Support\\StandaloneInvoiceSales"

  static lines($businessId: any, $from: any, $to: any, $branchId: any): any {
$businessId = R.int($businessId); if ($branchId != null) $branchId = R.int($branchId); 
return R.call(R.call(R.call(R.call(R.call(CustomerInvoices.ledgerLines($businessId), "where", [(($q: any): any => R.call(R.call($q, "where", ["a.system_key", "tax_payable"]), "orWhere", ["a.type", Ledger.REVENUE_TYPE]))]), "whereNotExists", [(($q: any): any => R.call(R.call(R.call(R.call(R.call(R.call($q, "selectRaw", ["1"]), "from", ["customer_credit_note_orders as cn"]), "join", ["orders as co", "co.id", "=", "cn.order_id"]), "whereColumn", ["cn.customer_credit_note_id", "je.sourceable_id"]), "where", ["je.sourceable_type", "App\\Models\\CustomerCreditNote"]), "where", ["co.status", Order.CANCELLED]))]), "where", ["je.entry_date", ">=", R.call($from, "toDateString", [])]), "when", [$to, (($q: any): any => R.call($q, "where", ["je.entry_date", "<", R.call($to, "toDateString", [])]))]), "when", [($branchId != null), (($q: any): any => R.call($q, "where", ["je.branch_id", $branchId]))]);
  }

  static async total($businessId: any, $from: any, $to: any = null, $branchId: any = null): Promise<any> {
$businessId = R.int($businessId); if ($branchId != null) $branchId = R.int($branchId); 
return F.round(R.num((await R.call(StandaloneInvoiceSales.lines($businessId, $from, $to, $branchId), "sum", [DB.raw("journal_lines.credit - journal_lines.debit")]))), 3);
  }
}
R.register(StandaloneInvoiceSales)

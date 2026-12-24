// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class PurchaseOrderTotals {
  static fqcn = "App\\Support\\PurchaseOrderTotals"
  static get SCALE(): any { return R.once(this, 'SCALE', () => 3) }

  static compute($items: any, $discount: any, $shipping: any, $taxRate: any): any {
let $subtotal: any, $item: any, $taxable: any, $tax: any; $discount = R.num($discount); $shipping = R.num($shipping); $taxRate = R.num($taxRate); 
$subtotal = 0;
L1: for (const [, v1] of R.each($items)) {
$item = v1;
$subtotal = R.add($subtotal, PurchaseOrderTotals.line($item));
}
$subtotal = R.cp(F.round(R.cp($subtotal), PurchaseOrderTotals.SCALE));
$discount = F.round(F.max(0, $discount), PurchaseOrderTotals.SCALE);
$shipping = F.round(F.max(0, $shipping), PurchaseOrderTotals.SCALE);
$discount = F.min($discount, R.cp($subtotal));
$taxable = F.round(R.add((R.num($subtotal) - R.num($discount)), $shipping), PurchaseOrderTotals.SCALE);
$tax = F.round((R.num($taxable) * R.div(R.num(F.max(0, $taxRate)), 100)), PurchaseOrderTotals.SCALE);
return R.m(["items_subtotal", R.cp($subtotal)], ["supplier_discount", $discount], ["shipping_cost", $shipping], ["taxable", $taxable], ["tax", $tax], ["tax_rate", F.round(F.max(0, $taxRate), 2)], ["total", F.round(R.add($taxable, $tax), PurchaseOrderTotals.SCALE)]);
  }

  static line($item: any): any {
let $gross: any, $discount: any; 
$gross = F.round((R.num((R.at($item, "cost") ?? 0)) * R.num((R.at($item, "quantity") ?? 0))), PurchaseOrderTotals.SCALE);
$discount = F.min($gross, F.round(F.max(0, R.num((R.at($item, "discount") ?? 0))), PurchaseOrderTotals.SCALE));
return F.round((R.num($gross) - R.num($discount)), PurchaseOrderTotals.SCALE);
  }

  static netUnitCost($cost: any, $quantity: any, $discount: any): any {
$cost = R.num($cost); $quantity = R.num($quantity); if ($discount != null) $discount = R.num($discount); 
if (((($discount == null) || (R.cmp($discount, 0) <= 0)) || (R.cmp($quantity, 0) <= 0))) {
return $cost;
}
return F.round(R.div(R.num(PurchaseOrderTotals.line(R.m(["cost", $cost], ["quantity", $quantity], ["discount", $discount]))), R.num($quantity)), PurchaseOrderTotals.SCALE);
  }
}
R.register(PurchaseOrderTotals)

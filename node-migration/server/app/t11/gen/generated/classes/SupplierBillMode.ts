// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SaudPurchases } from './SaudPurchases.js'
import { R, F, DB } from '../../runtime/index.js'

export class SupplierBillMode {
  static fqcn = "App\\Support\\SupplierBillMode"
  static get MONTHLY(): any { return R.once(this, 'MONTHLY', () => "monthly") }
  static get KEY(): any { return R.once(this, 'KEY', () => "supplier_bills.mode") }
  static get DIRECT(): any { return R.once(this, 'DIRECT', () => "direct") }
  static get LEGACY(): any { return R.once(this, 'LEGACY', () => "legacy") }
  static get LEGACY_SAUD(): any { return R.once(this, 'LEGACY_SAUD', () => "legacy_saud") }

  static async chosen($businessId: any): Promise<any> {
let $value: any; $businessId = R.int($businessId); 
if (!R.t(F.config("storefront.supplier_bill_modes_enabled", true))) {
return null;
}
try {
$value = (await R.call(R.call(R.call(R.call(DB.table("settings"), "where", ["business_id", $businessId]), "where", ["key", SupplierBillMode.KEY]), "orderByDesc", ["id"]), "value", ["value"]));
} catch (err: any) {
R.fatal(err);
{
return null;
}
}
return (R.at(SupplierBillMode.parse($value), "mode") ?? null);
  }

  static async of($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return ((await SupplierBillMode.chosen($businessId)) ?? (R.t(SaudPurchases.allowed($businessId)) ? SupplierBillMode.LEGACY_SAUD : SupplierBillMode.LEGACY));
  }

  static parse($raw: any): any {
let $data: any, $mode: any; 
$data = (F.is_string($raw) ? F.json_decode($raw, true) : null);
$mode = (F.is_array($data) ? (R.at($data, "mode") ?? null) : null);
if (!F.in_array($mode, R.l(SupplierBillMode.MONTHLY, SupplierBillMode.DIRECT), true)) {
return R.m(["mode", null], ["since", null]);
}
return R.m(["mode", $mode], ["since", (F.is_string((R.at($data, "since") ?? null)) ? R.at($data, "since") : null)]);
  }
}
R.register(SupplierBillMode)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class PosPeripheral extends R.Model {
  static fqcn = "App\\Models\\PosPeripheral"
  static meta = {"table":"pos_peripherals","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","active":"boolean","auto_print":"boolean","auto_print_website_confirm":"boolean","is_receipt_printer":"boolean","auto_print_customer_invoices":"boolean","paper_width":"integer","port":"integer"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\PosPeripheral","foreign":"pos_peripheral_id","fillable":[],"with":[],"appends":[],"events":false}
  static get PRINTER(): any { return R.once(this, 'PRINTER', () => "طابعة") }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }
}
R.register(PosPeripheral)

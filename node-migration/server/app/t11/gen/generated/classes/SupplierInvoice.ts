// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SupplierInvoices } from './SupplierInvoices.js'
import { R, F } from '../../runtime/index.js'

export class SupplierInvoice extends R.Model {
  static fqcn = "App\\Models\\SupplierInvoice"
  static meta = {"table":"supplier_invoices","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","issued_at":"date","due_at":"date","subtotal":"decimal:3","tax":"decimal:3","total":"decimal:3","paid":"decimal:3","approved_at":"datetime","rejected_at":"datetime","override_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\SupplierInvoice","foreign":"supplier_invoice_id","fillable":[],"with":[],"appends":[],"events":false}

  branch(): any {

return R.call(this, "belongsTo", ["App\\Models\\Branch"]);
  }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  outstanding(): any {

return F.round(F.max(0, (R.num(R.prop(this, "total")) - R.num(R.prop(this, "paid")))), 3);
  }

  owed(): any {

return R.same(R.prop(this, "approval_status"), SupplierInvoices.APPROVED);
  }

  scopeOwed($q: any): any {

return R.call($q, "where", ["approval_status", SupplierInvoices.APPROVED]);
  }

  supplier(): any {

return R.call(this, "belongsTo", ["App\\Models\\Supplier"]);
  }

  async syncStatus(): Promise<any> {
let $out: any; 
$out = (await R.call(this, "outstanding", []));
(await R.call(this, "update", [R.m(["status", ((R.cmp($out, 0.0005) <= 0) ? "مدفوع" : ((R.num(R.prop(this, "paid")) > 0) ? "جزئي" : "غير مدفوع"))])]));
  }
}
R.register(SupplierInvoice)

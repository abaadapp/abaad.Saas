// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class CustomerCreditNote extends R.Model {
  static fqcn = "App\\Models\\CustomerCreditNote"
  static meta = {"table":"customer_credit_notes","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","issued_at":"date","items":"array"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\CustomerCreditNote","foreign":"customer_credit_note_id","fillable":[],"with":[],"appends":[],"events":false}

  invoice(): any {

return R.call(this, "belongsTo", ["App\\Models\\CustomerInvoice", "customer_invoice_id"]);
  }
}
R.register(CustomerCreditNote)

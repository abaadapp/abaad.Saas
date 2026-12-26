// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, LogicException } from '../../runtime/index.js'

export class CustomerDebitNote extends R.Model {
  static fqcn = "App\\Models\\CustomerDebitNote"
  static meta = {"table":"customer_debit_notes","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","issued_at":"date","items":"array"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\CustomerDebitNote","foreign":"customer_debit_note_id","fillable":[],"with":[],"appends":[],"events":true}

  static boot$() {

R.on(this, 'updating', ((): any => { R.raise(new LogicException("الإشعار المدين لا يُعدَّل بعد صدوره — التصحيحُ مستندٌ جديد.")); }));
R.on(this, 'deleting', ((): any => { R.raise(new LogicException("الإشعار المدين لا يُحذف.")); }));
  }

  invoice(): any {

return R.call(this, "belongsTo", ["App\\Models\\CustomerInvoice", "customer_invoice_id"]);
  }

  revision(): any {

return R.call(this, "belongsTo", ["App\\Models\\CustomerInvoiceRevision", "revision_id"]);
  }
}
R.register(CustomerDebitNote)

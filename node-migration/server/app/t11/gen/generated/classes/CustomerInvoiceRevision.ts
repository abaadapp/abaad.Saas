// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, LogicException } from '../../runtime/index.js'

export class CustomerInvoiceRevision extends R.Model {
  static fqcn = "App\\Models\\CustomerInvoiceRevision"
  static meta = {"table":"customer_invoice_revisions","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","before":"array","after":"array","changes":"array","revision":"integer"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\CustomerInvoiceRevision","foreign":"customer_invoice_revision_id","fillable":[],"with":[],"appends":[],"events":true}

  static boot$() {

R.on(this, 'updating', ((): any => { R.raise(new LogicException("سجلُّ تعديل الفاتورة لا يُعدَّل — التعديلُ التالي سجلٌّ جديد.")); }));
R.on(this, 'deleting', ((): any => { R.raise(new LogicException("سجلُّ تعديل الفاتورة لا يُحذف.")); }));
  }

  invoice(): any {

return R.call(this, "belongsTo", ["App\\Models\\CustomerInvoice", "customer_invoice_id"]);
  }
}
R.register(CustomerInvoiceRevision)

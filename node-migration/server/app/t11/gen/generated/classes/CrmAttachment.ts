// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class CrmAttachment extends R.Model {
  static fqcn = "App\\Models\\CrmAttachment"
  static meta = {"table":"crm_attachments","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","size":"integer"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\CrmAttachment","foreign":"crm_attachment_id","fillable":[],"with":[],"appends":[],"events":false}

  message(): any {

return R.call(this, "belongsTo", ["App\\Models\\CrmMessage", "message_id"]);
  }
}
R.register(CrmAttachment)

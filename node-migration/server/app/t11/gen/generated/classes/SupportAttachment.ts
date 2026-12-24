// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class SupportAttachment extends R.Model {
  static fqcn = "App\\Models\\SupportAttachment"
  static meta = {"table":"support_attachments","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","size":"integer"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\SupportAttachment","foreign":"support_attachment_id","fillable":[],"with":[],"appends":[],"events":false}

  message(): any {

return R.call(this, "belongsTo", ["App\\Models\\SupportMessage", "message_id"]);
  }
}
R.register(SupportAttachment)

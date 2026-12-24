// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class SupportMessage extends R.Model {
  static fqcn = "App\\Models\\SupportMessage"
  static meta = {"table":"support_messages","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","is_internal":"boolean","event_meta":"array","external_meta":"array"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\SupportMessage","foreign":"support_message_id","fillable":[],"with":[],"appends":[],"events":false}

  attachments(): any {

return R.call(this, "hasMany", ["App\\Models\\SupportAttachment", "message_id"]);
  }

  sender(): any {

return R.call(this, "belongsTo", ["App\\Models\\User", "sender_id"]);
  }
}
R.register(SupportMessage)

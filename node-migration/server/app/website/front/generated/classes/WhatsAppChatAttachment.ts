// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppChatAttachment extends R.Model {
  static fqcn = "App\\Models\\WhatsAppChatAttachment"
  static meta = {"table":"whatsapp_chat_attachments","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppChatAttachment","foreign":"whats_app_chat_attachment_id","fillable":[],"with":[],"appends":[],"events":false}

  message(): any {

return R.call(this, "belongsTo", ["App\\Models\\WhatsAppChatMessage", "message_id"]);
  }
}
R.register(WhatsAppChatAttachment)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppChatRead extends R.Model {
  static fqcn = "App\\Models\\WhatsAppChatRead"
  static meta = {"table":"whatsapp_chat_reads","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppChatRead","foreign":"whats_app_chat_read_id","fillable":[],"with":[],"appends":[],"events":false}
}
R.register(WhatsAppChatRead)

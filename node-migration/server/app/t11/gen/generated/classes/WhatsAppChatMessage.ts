// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, LogicException } from '../../runtime/index.js'

export class WhatsAppChatMessage extends R.Model {
  static fqcn = "App\\Models\\WhatsAppChatMessage"
  static meta = {"table":"whatsapp_chat_messages","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","received_at":"datetime","sent_at":"datetime","delivered_at":"datetime","read_at":"datetime","failed_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppChatMessage","foreign":"whats_app_chat_message_id","fillable":[],"with":[],"appends":[],"events":true}
  static get OUT(): any { return R.once(this, 'OUT', () => "out") }
  static get IN(): any { return R.once(this, 'IN', () => "in") }
  static get HISTORY(): any { return R.once(this, 'HISTORY', () => "history") }
  static get SEALED(): any { return R.once(this, 'SEALED', () => R.l("business_id", "chat_id", "direction", "body", "media_type", "whatsapp_connection_id", "phone_number_id", "sender_user_id", "sender_name")) }
  static get RECEIVED(): any { return R.once(this, 'RECEIVED', () => "received") }

  static boot$() {

R.on(this, 'updating', (($message: any): any => { let $sealed: any; $sealed = R.cp(F.array_values(F.array_filter(WhatsAppChatMessage.SEALED, (($c: any): any => R.call($message, "isDirty", [$c])))));
if ((R.t(R.call($message, "isDirty", ["wamid"])) && F.filled(R.call($message, "getOriginal", ["wamid"])))) {
$sealed = R.put($sealed, [R.NEXT], "wamid");
}
if (!R.same($sealed, R.l())) {
R.raise(new LogicException(("رسالةُ المحادثة سجلٌّ لا يُعدَّل: " + F.implode(", ", R.cp($sealed)))));
} }));
R.on(this, 'deleting', ((): any => { R.raise(new LogicException("رسالةُ المحادثة سجلٌّ لا يُحذف.")); }));
  }

  attachments(): any {

return R.call(this, "hasMany", ["App\\Models\\WhatsAppChatAttachment", "message_id"]);
  }

  chat(): any {

return R.call(this, "belongsTo", ["App\\Models\\WhatsAppChat", "chat_id"]);
  }

  sender(): any {

return R.call(this, "belongsTo", ["App\\Models\\User", "sender_user_id"]);
  }
}
R.register(WhatsAppChatMessage)

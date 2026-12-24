// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class SupportConversation extends R.Model {
  static fqcn = "App\\Models\\SupportConversation"
  static meta = {"table":"support_conversations","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","assigned_at":"datetime","last_message_at":"datetime","whatsapp_window_at":"datetime","resolved_at":"datetime","closed_at":"datetime","external_meta":"array"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\SupportConversation","foreign":"support_conversation_id","fillable":[],"with":[],"appends":[],"events":false}

  assignee(): any {

return R.call(this, "belongsTo", ["App\\Models\\User", "assigned_to"]);
  }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  messages(): any {

return R.call(this, "hasMany", ["App\\Models\\SupportMessage", "conversation_id"]);
  }

  opener(): any {

return R.call(this, "belongsTo", ["App\\Models\\User", "opened_by"]);
  }

  scopeLive($q: any): any {

return R.call($q, "whereNotIn", ["status", R.l("resolved", "closed")]);
  }
}
R.register(SupportConversation)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class CrmMessage extends R.Model {
  static fqcn = "App\\Models\\CrmMessage"
  static meta = {"table":"crm_messages","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\CrmMessage","foreign":"crm_message_id","fillable":[],"with":[],"appends":[],"events":false}
  static get IN(): any { return R.once(this, 'IN', () => "in") }
  static get OUT(): any { return R.once(this, 'OUT', () => "out") }

  attachments(): any {

return R.call(this, "hasMany", ["App\\Models\\CrmAttachment", "message_id"]);
  }

  lead(): any {

return R.call(this, "belongsTo", ["App\\Models\\CrmLead", "lead_id"]);
  }

  sender(): any {

return R.call(this, "belongsTo", ["App\\Models\\User", "sender_id"]);
  }
}
R.register(CrmMessage)

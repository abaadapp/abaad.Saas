// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class CrmNote extends R.Model {
  static fqcn = "App\\Models\\CrmNote"
  static meta = {"table":"crm_notes","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\CrmNote","foreign":"crm_note_id","fillable":[],"with":[],"appends":[],"events":false}

  lead(): any {

return R.call(this, "belongsTo", ["App\\Models\\CrmLead", "lead_id"]);
  }
}
R.register(CrmNote)

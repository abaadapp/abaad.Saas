// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class CrmAiFeedback extends R.Model {
  static fqcn = "App\\Models\\CrmAiFeedback"
  static meta = {"table":"crm_ai_feedback","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\CrmAiFeedback","foreign":"crm_ai_feedback_id","fillable":[],"with":[],"appends":[],"events":false}

  lead(): any {

return R.call(this, "belongsTo", ["App\\Models\\CrmLead", "lead_id"]);
  }
}
R.register(CrmAiFeedback)

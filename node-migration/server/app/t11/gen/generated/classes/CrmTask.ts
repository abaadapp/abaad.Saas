// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class CrmTask extends R.Model {
  static fqcn = "App\\Models\\CrmTask"
  static meta = {"table":"crm_tasks","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","due_at":"datetime","completed_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\CrmTask","foreign":"crm_task_id","fillable":[],"with":[],"appends":[],"events":false}

  assignee(): any {

return R.call(this, "belongsTo", ["App\\Models\\User", "assigned_to"]);
  }

  lead(): any {

return R.call(this, "belongsTo", ["App\\Models\\CrmLead", "lead_id"]);
  }

  overdue(): any {

return ((R.prop(this, "status") === "open") && R.t(R.call(R.prop(this, "due_at"), "isPast", [])));
  }

  scopeOpen($q: any): any {

return R.call($q, "where", ["status", "open"]);
  }
}
R.register(CrmTask)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Project extends R.Model {
  static fqcn = "App\\Models\\Project"
  static meta = {"table":"projects","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","starts_at":"date","ends_at":"date","budget":"decimal:3"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\Project","foreign":"project_id","fillable":[],"with":[],"appends":[],"events":false}
  static get ACTIVE(): any { return R.once(this, 'ACTIVE', () => "قيد التنفيذ") }
  static get DONE(): any { return R.once(this, 'DONE', () => "مكتمل") }
  static get ON_HOLD(): any { return R.once(this, 'ON_HOLD', () => "معلّق") }
  static get STATUSES(): any { return R.once(this, 'STATUSES', () => R.l(Project.ACTIVE, Project.ON_HOLD, Project.DONE, Project.CANCELLED)) }
  static get CANCELLED(): any { return R.once(this, 'CANCELLED', () => "ملغى") }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  customer(): any {

return R.call(this, "belongsTo", ["App\\Models\\Customer"]);
  }

  invoices(): any {

return R.call(this, "hasMany", ["App\\Models\\CustomerInvoice"]);
  }
}
R.register(Project)

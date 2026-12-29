// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class PurgeRun extends R.Model {
  static fqcn = "App\\Models\\PurgeRun"
  static meta = {"table":"business_purges","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","business_id":"integer","requested_by":"integer","rows_total":"integer","users_deleted":"integer","files_deleted":"integer","archive_bytes":"integer","offsite_bytes":"integer","failures":"array","verified_at":"datetime","started_at":"datetime","finished_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\PurgeRun","foreign":"purge_run_id","fillable":[],"with":[],"appends":[],"events":false}
  static get PENDING(): any { return R.once(this, 'PENDING', () => "pending") }
  static get RUNNING(): any { return R.once(this, 'RUNNING', () => "running") }

  isActive(): any {

return F.in_array(R.prop(this, "status"), R.l(PurgeRun.PENDING, PurgeRun.RUNNING), true);
  }
}
R.register(PurgeRun)

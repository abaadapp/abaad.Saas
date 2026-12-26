// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class InstagramDataDeletion extends R.Model {
  static fqcn = "App\\Models\\InstagramDataDeletion"
  static meta = {"table":"instagram_data_deletions","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","completed_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\InstagramDataDeletion","foreign":"instagram_data_deletion_id","fillable":[],"with":[],"appends":[],"events":false}
  static get COMPLETED(): any { return R.once(this, 'COMPLETED', () => "completed") }
}
R.register(InstagramDataDeletion)

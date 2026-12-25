// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class DismissedNotification extends R.Model {
  static fqcn = "App\\Models\\DismissedNotification"
  static meta = {"table":"dismissed_notifications","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\DismissedNotification","foreign":"dismissed_notification_id","fillable":[],"with":[],"appends":[],"events":false}
}
R.register(DismissedNotification)

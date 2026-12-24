// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class NotificationState extends R.Model {
  static fqcn = "App\\Models\\NotificationState"
  static meta = {"table":"notification_states","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","seen_at":"datetime","snooze_until":"datetime","done_at":"datetime","resolved_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\NotificationState","foreign":"notification_state_id","fillable":[],"with":[],"appends":[],"events":false}

  open(): any {

return (R.prop(this, "resolved_at") == null);
  }

  snoozing(): any {

return ((R.prop(this, "snooze_until") != null) && R.t(R.call(R.prop(this, "snooze_until"), "isFuture", [])));
  }
}
R.register(NotificationState)

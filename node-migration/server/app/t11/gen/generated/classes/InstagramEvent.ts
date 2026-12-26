// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class InstagramEvent extends R.Model {
  static fqcn = "App\\Models\\InstagramEvent"
  static meta = {"table":"instagram_events","key":"id","incrementing":true,"timestamps":false,"stamps":["created_at","updated_at"],"casts":{"id":"int","payload":"array","received_at":"datetime","processed_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\InstagramEvent","foreign":"instagram_event_id","fillable":[],"with":[],"appends":[],"events":false}
}
R.register(InstagramEvent)

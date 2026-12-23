// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class SupportRead extends R.Model {
  static fqcn = "App\\Models\\SupportRead"
  static meta = {"table":"support_reads","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","last_read_message_id":"integer"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\SupportRead","foreign":"support_read_id","fillable":[],"with":[],"appends":[],"events":false}
}
R.register(SupportRead)

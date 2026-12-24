// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class SignupRequestSend extends R.Model {
  static fqcn = "App\\Models\\SignupRequestSend"
  static meta = {"table":"signup_request_sends","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","attempts":"integer","sent_at":"datetime","delivered_at":"datetime","read_at":"datetime","failed_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\SignupRequestSend","foreign":"signup_request_send_id","fillable":[],"with":[],"appends":[],"events":false}
}
R.register(SignupRequestSend)

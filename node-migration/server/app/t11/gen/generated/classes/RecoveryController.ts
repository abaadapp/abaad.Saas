// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { MerchantAccount } from './MerchantAccount.js'
import { PasswordPolicy } from './PasswordPolicy.js'
import { R, F } from '../../runtime/index.js'

export class RecoveryController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\RecoveryController"
  static sig: Record<string, string[]> = {"setEmail":["*request","#id"],"resend":["*request","#id"],"clear":["*request","#id"]}

  static async view($business: any): Promise<any> {
let $owner: any; 
$owner = (await MerchantAccount.owner($business));
return R.m(["has_owner", R.t($owner)], ["email", R.prop($owner, "recovery_email")], ["verified", (R.prop($owner, "recovery_email_verified_at") != null)], ["verified_at", R.call(F.optional(R.prop($owner, "recovery_email_verified_at")), "format", ["Y-m-d H:i"])], ["mail_ready", PasswordPolicy.recoveryOpen()]);
  }
}
R.register(RecoveryController)

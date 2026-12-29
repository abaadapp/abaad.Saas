// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { User } from './User.js'
import { JobTitle } from './JobTitle.js'
import { Roles } from './Roles.js'
import { R, F } from '../../runtime/index.js'

export class MerchantAccount {
  static fqcn = "App\\Support\\MerchantAccount"
  static get DOMAIN(): any { return R.once(this, 'DOMAIN', () => "@abaadapp.om") }

  static async create($business: any, $username: any, $password: any): Promise<any> {
$username = R.s($username); $password = R.s($password); 
return (await MerchantAccount.provision($business, MerchantAccount.email($username), $password));
  }

  static email($username: any): any {
$username = R.s($username); 
return (R.s(F.mb_strtolower(F.trim($username))) + R.s(MerchantAccount.DOMAIN));
  }

  static messages(): any {

return R.m(["login_username.regex", F.__("اسم المستخدم بحروف إنجليزية وأرقام ونقطة أو شرطة فقط.")], ["login_username.min", F.__("اسم المستخدم ثلاثة أحرف على الأقل.")]);
  }

  static async owner($business: any): Promise<any> {

return (await R.call(R.call(R.call(User.query().where("business_id", R.prop($business, "id")), "where", ["role", "admin"]), "orderBy", ["id"]), "first", []));
  }

  static async provision($business: any, $email: any, $password: any, $name: any = null): Promise<any> {
let _t1: any, _t2: any; $email = R.s($email); $password = R.s($password); if ($name != null) $name = R.s($name); 
(await JobTitle.seedDefaults(R.prop($business, "id")));
return (await User.query().create(R.m(["business_id", R.prop($business, "id")], ["name", (R.t(_t1 = $name) ? _t1 : (R.t(_t2 = R.prop($business, "owner_name")) ? _t2 : R.prop($business, "name")))], ["email", F.mb_strtolower(F.trim($email))], ["phone", R.prop($business, "phone")], ["role", "admin"], ["job_title", Roles.name("admin")], ["status", "نشط"], ["password", $password])));
  }

  static async taken($username: any, $exceptUserId: any = null): Promise<any> {
$username = R.s($username); if ($exceptUserId != null) $exceptUserId = R.int($exceptUserId); 
return (await R.call(R.call(R.call(User.query().withTrashed(), "where", ["email", MerchantAccount.email($username)]), "when", [$exceptUserId, (($q: any): any => R.call($q, "where", ["id", "!=", $exceptUserId]))]), "exists", []));
  }

  static usernameRules(): any {

return R.l("string", "min:3", "max:40", "regex:/^[a-z0-9][a-z0-9._-]*$/i");
  }
}
R.register(MerchantAccount)

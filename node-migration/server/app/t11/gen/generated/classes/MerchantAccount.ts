// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { User } from './User.js'
import { R } from '../../runtime/index.js'

export class MerchantAccount {
  static fqcn = "App\\Support\\MerchantAccount"

  static async owner($business: any): Promise<any> {

return (await R.call(R.call(R.call(User.query().where("business_id", R.prop($business, "id")), "where", ["role", "admin"]), "orderBy", ["id"]), "first", []));
  }
}
R.register(MerchantAccount)

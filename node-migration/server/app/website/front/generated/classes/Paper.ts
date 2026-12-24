// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class Paper {
  static fqcn = "App\\Support\\Paper"

  static async crNumber($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return F.trim(R.s((await R.call(R.call(Setting.query().where("business_id", $businessId), "where", ["key", "cr_number"]), "value", ["value"]))));
  }

  static async vatNumber($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return F.trim(R.s((await R.call(R.call(Setting.query().where("business_id", $businessId), "where", ["key", "vat_number"]), "value", ["value"]))));
  }
}
R.register(Paper)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, Cache } from '../../runtime/index.js'

export class CustomerPhone {
  static fqcn = "App\\Support\\CustomerPhone"

  static async forget($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
(await Cache.forget(CustomerPhone.key($businessId)));
  }

  static key($businessId: any): any {
$businessId = R.int($businessId); 
return ("customer-phone-review-ids:" + R.s($businessId));
  }
}
R.register(CustomerPhone)

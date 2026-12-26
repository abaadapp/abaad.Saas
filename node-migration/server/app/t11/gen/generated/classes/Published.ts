// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Website } from './Website.js'
import { R } from '../../runtime/index.js'

export class Published {
  static fqcn = "App\\Support\\Website\\Published"

  static async hasPublished($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await R.call(R.call(Website.query().where("business_id", $businessId), "whereNotNull", ["published_version_id"]), "exists", []));
  }
}
R.register(Published)

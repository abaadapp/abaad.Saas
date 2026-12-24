// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { BranchGooglePlace } from './BranchGooglePlace.js'
import { R } from '../../runtime/index.js'

export class BranchGoogle {
  static fqcn = "App\\Support\\BranchGoogle"

  static async primaryFor($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await R.call(R.call(R.call(R.call(R.call(R.call(R.call(BranchGooglePlace.query(), "linked", []), "join", ["branches", "branches.id", "=", "branch_google_places.branch_id"]), "where", ["branches.business_id", $businessId]), "whereNull", ["branches.deleted_at"]), "orderBy", ["branches.id"]), "select", ["branch_google_places.*"]), "first", []));
  }
}
R.register(BranchGoogle)

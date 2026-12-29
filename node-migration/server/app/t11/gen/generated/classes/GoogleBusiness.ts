// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { GoogleBusinessAccount } from './GoogleBusinessAccount.js'
import { Branch } from './Branch.js'
import { BranchGooglePlace } from './BranchGooglePlace.js'
import { R, F } from '../../runtime/index.js'

export class GoogleBusiness {
  static fqcn = "App\\Support\\GoogleBusiness"
  static get UNAVAILABLE(): any { return R.once(this, 'UNAVAILABLE', () => "unavailable") }
  static get RECONNECT(): any { return R.once(this, 'RECONNECT', () => "reconnect") }
  static get OFF(): any { return R.once(this, 'OFF', () => "off") }
  static get API_BLOCKED(): any { return R.once(this, 'API_BLOCKED', () => "api_blocked") }
  static get LINK_BRANCHES(): any { return R.once(this, 'LINK_BRANCHES', () => "link_branches") }
  static get READY(): any { return R.once(this, 'READY', () => "ready") }

  static configured(): any {
let $key: any; 
L1: for (const [, v1] of R.each(R.l("client_id", "client_secret", "redirect"))) {
$key = v1;
if (F.blank(F.config(("services.google_business." + R.s($key))))) {
return false;
}
}
return true;
  }

  static async needsReconnect($businessId: any): Promise<any> {
let $account: any; $businessId = R.int($businessId); 
$account = (await R.call(GoogleBusinessAccount.query().where("business_id", $businessId), "first", []));
return ((($account != null) && (R.prop($account, "revoked_at") == null)) && F.blank(R.prop($account, "refresh_token")));
  }

  static async state($businessId: any): Promise<any> {
let $account: any, $branches: any, $locations: any; $businessId = R.int($businessId); 
$account = (await R.call(GoogleBusinessAccount.query().where("business_id", $businessId), "first", []));
$branches = (await R.call(Branch.query().where("business_id", $businessId), "pluck", ["id"]));
$locations = (await R.call(R.call(BranchGooglePlace.query().whereNotNull("gbp_location"), "whereIn", ["branch_id", $branches]), "count", []));
return R.m(["state", ((!R.t(GoogleBusiness.configured())) ? GoogleBusiness.UNAVAILABLE : (R.t((await GoogleBusiness.needsReconnect($businessId)))) ? GoogleBusiness.RECONNECT : ((($account == null) || !R.t(R.call($account, "isLive", [])))) ? GoogleBusiness.OFF : ((R.prop($account, "api_blocked_at") != null)) ? GoogleBusiness.API_BLOCKED : (($locations === 0)) ? GoogleBusiness.LINK_BRANCHES : GoogleBusiness.READY)], ["maps", (await R.call(R.call(R.call(R.call(BranchGooglePlace.query(), "linked", []), "whereIn", ["branch_id", $branches]), "where", ["place_id", "!=", ""]), "exists", []))], ["locations", $locations], ["branches", (await R.call($branches, "count", []))]);
  }

  static async status($businessId: any): Promise<any> {
let $account: any, $journey: any; $businessId = R.int($businessId); 
$account = (await R.call(GoogleBusinessAccount.query().where("business_id", $businessId), "first", []));
$journey = (await GoogleBusiness.state($businessId));
return R.m(["state", R.at($journey, "state")], ["connected", (($account != null) && R.t(R.call($account, "isLive", [])))], ["reconnect", (await GoogleBusiness.needsReconnect($businessId))], ["apiBlocked", (R.prop($account, "api_blocked_at") != null)], ["locations", R.at($journey, "locations")], ["syncedAt", R.call(F.optional(R.prop($account, "synced_at")), "toIso8601String", [])], ["error", (F.filled(R.prop($account, "last_error")) || R.t((await R.call(R.call(BranchGooglePlace.query().whereNotNull("gbp_sync_error"), "whereIn", ["branch_id", (await R.call(Branch.query().where("business_id", $businessId), "pluck", ["id"]))]), "exists", []))))]);
  }
}
R.register(GoogleBusiness)

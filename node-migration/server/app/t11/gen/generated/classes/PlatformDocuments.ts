// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class PlatformDocuments {
  static fqcn = "App\\Support\\PlatformDocuments"

  static async provider(): Promise<any> {
let $s: any, $get: any; 
$s = (await R.call(R.call(Setting.query().whereNull("business_id"), "whereIn", ["key", R.l("official_email", "phone", "website", "legal_name", "legal_trade_name", "legal_cr", "legal_address")]), "pluck", ["value", "key"]));
$get = (async ($k: any) => { $k = R.s($k); return F.trim(R.s((await R.call($s, "get", [$k])))) });
return R.m(["name", (await $get("legal_name"))], ["legal_name", (await $get("legal_name"))], ["trade_name", (await $get("legal_trade_name"))], ["cr", (await $get("legal_cr"))], ["address", (await $get("legal_address"))], ["email", (await $get("official_email"))], ["phone", (await $get("phone"))], ["website", (await $get("website"))]);
  }
}
R.register(PlatformDocuments)

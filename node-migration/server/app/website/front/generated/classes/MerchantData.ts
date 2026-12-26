// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { MarketingSettings } from './MarketingSettings.js'
import { R, F } from '../../runtime/index.js'

export class MerchantData {
  static fqcn = "App\\Support\\Website\\MerchantData"

  static async identity($businessId: any): Promise<any> {
let $business: any, $site: any, _t1: any; $businessId = R.int($businessId); 
$business = (await Business.query().find($businessId));
$site = (await MarketingSettings.group($businessId, "website"));
return R.m(["name", R.s((R.prop($business, "name") ?? ""))], ["logo", R.s((R.prop($business, "logo") ?? ""))], ["tagline", F.trim(R.s(R.at($site, "store_headline")))], ["about", F.trim(R.s(R.at($site, "store_about")))], ["phone", R.s((R.prop($business, "phone") ?? ""))], ["email", R.s((R.prop($business, "email") ?? ""))], ["address", F.trim(F.implode("، ", F.array_filter(R.l(R.prop($business, "address"), R.prop($business, "city")))))], ["city", R.s((R.prop($business, "city") ?? ""))], ["whatsapp", (R.t(_t1 = F.trim(R.s(R.at($site, "store_whatsapp")))) ? _t1 : R.s((R.prop($business, "phone") ?? "")))], ["instagram", F.ltrim(F.trim(R.s(R.at($site, "store_instagram"))), "@")]);
  }
}
R.register(MerchantData)

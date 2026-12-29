// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { MarketingSettings } from './MarketingSettings.js'
import { BranchGoogle } from './BranchGoogle.js'
import { R, F, Crypt } from '../../runtime/index.js'

export class GoogleReviews {
  static fqcn = "App\\Support\\GoogleReviews"

  static async apiKey($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
if (!R.t((await GoogleReviews.enabled($businessId)))) {
return null;
}
return (await GoogleReviews.ownKey($businessId));
  }

  static decrypt($stored: any): any {
let $key: any; if ($stored != null) $stored = R.s($stored); 
$stored = F.trim(R.s($stored));
if (($stored === "")) {
return null;
}
try {
$key = F.trim(Crypt.decryptString($stored));
} catch (err: any) {
R.fatal(err);
{
return null;
}
}
return (($key === "") ? null : $key);
  }

  static async enabled($businessId: any): Promise<any> {
let $flag: any; $businessId = R.int($businessId); 
$flag = R.s((R.at((await MarketingSettings.group($businessId, "google")), "google_enabled") ?? ""));
return (($flag === "") ? ((await GoogleReviews.ownKey($businessId)) != null) : ($flag === "1"));
  }

  static async forBusiness($businessId: any): Promise<any> {
let $place: any, $id: any, _t1: any; $businessId = R.int($businessId); 
$place = (await BranchGoogle.primaryFor($businessId));
$id = R.prop($place, "place_id");
return R.m(["place_id", $id], ["place_name", R.prop($place, "place_name")], ["branch_id", R.prop($place, "branch_id")], ["on_receipt", ((R.at((await MarketingSettings.group($businessId, "google")), "google_review_on_receipt") ?? "0") === "1")], ["review_url", GoogleReviews.reviewUrl($id)], ["place_url", (R.t(_t1 = R.prop($place, "maps_url")) ? _t1 : GoogleReviews.placeUrl($id))]);
  }

  static async keyHint($businessId: any): Promise<any> {
let $key: any; $businessId = R.int($businessId); 
$key = (await GoogleReviews.ownKey($businessId));
return (($key == null) ? null : ("••••" + F.substr($key, (-4))));
  }

  static async ownKey($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return GoogleReviews.decrypt((R.at((await MarketingSettings.group($businessId, "google")), "google_api_key") ?? ""));
  }

  static placeId($input: any): any {
let $pattern: any, $m: any; if ($input != null) $input = R.s($input); 
$input = F.trim(R.s($input));
if (($input === "")) {
return null;
}
if (R.t(F.preg_match("/^[A-Za-z0-9_-]{20,}$/", $input))) {
return $input;
}
L1: for (const [, v1] of R.each(R.l("/place_id[:=]([A-Za-z0-9_-]{20,})/", "/placeid=([A-Za-z0-9_-]{20,})/i"))) {
$pattern = v1;
if (R.t(F.preg_match($pattern, $input, (m: any) => ($m = m)))) {
return R.at($m, 1);
}
}
return null;
  }

  static placeUrl($placeId: any): any {
let $id: any; if ($placeId != null) $placeId = R.s($placeId); 
$id = GoogleReviews.placeId($placeId);
return (($id == null) ? null : ("https://www.google.com/maps/place/?q=place_id:" + R.s($id)));
  }

  static reviewUrl($placeId: any): any {
let $id: any; if ($placeId != null) $placeId = R.s($placeId); 
$id = GoogleReviews.placeId($placeId);
return (($id == null) ? null : ("https://search.google.com/local/writereview?placeid=" + R.s($id)));
  }
}
R.register(GoogleReviews)

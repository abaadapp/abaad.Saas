// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { MarketingSettings } from './MarketingSettings.js'
import { BranchGoogle } from './BranchGoogle.js'
import { Branch } from './Branch.js'
import { R, F } from '../../runtime/index.js'

export class GoogleReviews {
  static fqcn = "App\\Support\\GoogleReviews"

  static async onReceipt($businessId: any, $branchId: any = null): Promise<any> {
let $on: any, $branch: any; $businessId = R.int($businessId); if ($branchId != null) $branchId = R.int($branchId); 
$on = ((R.at((await MarketingSettings.group($businessId, "google")), "google_review_on_receipt") ?? "0") === "1");
if (!R.t($on)) {
return null;
}
if (($branchId == null)) {
return GoogleReviews.reviewUrl(R.prop((await BranchGoogle.primaryFor($businessId)), "place_id"));
}
$branch = (await R.call(R.call(Branch.query().withTrashed(), "where", ["business_id", $businessId]), "find", [$branchId]));
if (($branch == null)) {
return null;
}
return BranchGoogle.reviewUrl((await BranchGoogle.for($branch)));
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

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppNumberChoice } from './WhatsAppNumberChoice.js'
import { WhatsAppBillingTrials } from './WhatsAppBillingTrials.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppConnections {
  static fqcn = "App\\Support\\WhatsAppConnections"

  static async allForBusiness($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await R.call(R.call(R.call(WhatsAppConnection.query(), "forBusiness", [$businessId]), "orderByDesc", ["id"]), "get", []));
  }

  static async forBusiness($businessId: any): Promise<any> {
let $chosen: any, $all: any, $usable: any; $businessId = R.int($businessId); 
if (R.t(($chosen = (await WhatsAppNumberChoice.connection($businessId, WhatsAppNumberChoice.NOTIFICATIONS))))) {
return $chosen;
}
$all = (await WhatsAppConnections.allForBusiness($businessId));
if ((R.cmp((await R.call($all, "count", [])), 1) <= 0)) {
return (await R.call($all, "first", []));
}
$usable = (await R.call($all, "filter", [(async ($c: any) => (await R.call($c, "isUsable", [])))]));
return ((await R.call($usable, "first", [(async ($c: any) => ((await WhatsAppBillingTrials.of($c)) == null))])) ?? ((await R.call($usable, "first", [])) ?? ((await R.call($all, "first", [(($c: any): any => R.call($c, "isConnected", []))])) ?? (await R.call($all, "first", [])))));
  }

  static async forBusinessKind($businessId: any, $kind: any): Promise<any> {
$businessId = R.int($businessId); $kind = R.s($kind); 
return (await R.call(R.call(R.call(R.call(WhatsAppConnection.query(), "forBusiness", [$businessId]), "ofKind", [$kind]), "orderByDesc", ["id"]), "first", []));
  }

  static async forKindOrDefault($businessId: any, $kind: any): Promise<any> {
$businessId = R.int($businessId); if ($kind != null) $kind = R.s($kind); 
return (F.in_array($kind, WhatsAppNumberChoice.KINDS, true) ? (await WhatsAppConnections.forBusinessKind($businessId, $kind)) : (await WhatsAppConnections.forBusiness($businessId)));
  }

  static async forLinking($businessId: any, $kind: any, $phoneNumberId: any = null): Promise<any> {
let $sameNumber: any; $businessId = R.int($businessId); $kind = R.s($kind); if ($phoneNumberId != null) $phoneNumberId = R.s($phoneNumberId); 
$sameNumber = (F.filled($phoneNumberId) ? (await R.call(R.call(R.call(R.call(WhatsAppConnection.query(), "forBusiness", [$businessId]), "where", ["phone_number_id", $phoneNumberId]), "orderByDesc", ["id"]), "first", [])) : null);
return ($sameNumber ?? (await WhatsAppConnections.forBusinessKind($businessId, $kind)));
  }

  static async ownNumbers($businessId: any = null): Promise<any> {
if ($businessId != null) $businessId = R.int($businessId); 
return R.call(R.call(R.call((await R.call(R.call(R.call(R.call(R.call(R.call(WhatsAppConnection.query(), "where", ["owner_type", WhatsAppMode.OWNER_BUSINESS]), "whereNotNull", ["business_id"]), "when", [$businessId, (($q: any): any => R.call($q, "where", ["business_id", $businessId]))]), "with", ["business", "billings"]), "orderByDesc", ["id"]), "get", [])), "unique", [(($c: any): any => ((R.s(R.prop($c, "business_id")) + "|") + R.s(R.call($c, "kind", []))))]), "reject", [(($c: any): any => R.same(R.prop($c, "status"), WhatsAppConnection.INACTIVE))]), "values", []);
  }

  static async platform(): Promise<any> {

return (await R.call(R.call(R.call(R.call((await R.call(WhatsAppConnection.query(), "platform", [])), "where", ["purpose", WhatsAppMode.PURPOSE_NOTIFICATIONS]), "where", ["status", WhatsAppConnection.ACTIVE]), "orderByDesc", ["id"]), "first", []));
  }

  static async publicView($c: any, $withIds: any = false): Promise<any> {
let $out: any; $withIds = R.t($withIds); 
if (!R.t($c)) {
return null;
}
$out = R.m(["kind", R.call($c, "kind", [])], ["kind_label", (R.t(R.prop($c, "coexistence")) ? F.__("رقم تطبيق واتساب للأعمال") : F.__("رقم API"))], ["status", R.prop($c, "status")], ["usable", (await R.call($c, "isUsable", []))], ["display_phone_number", R.prop($c, "display_phone_number")], ["connected_at", R.call(F.optional(R.prop($c, "connected_at")), "format", ["Y-m-d H:i"])], ["disconnected_at", R.call(F.optional(R.prop($c, "disconnected_at")), "format", ["Y-m-d H:i"])], ["expires_at", R.call(F.optional(R.prop($c, "token_expires_at")), "format", ["Y-m-d"])]);
if (R.t($withIds)) {
$out = R.put($out, ["waba_id"], R.cp(R.prop($c, "waba_id")));
$out = R.put($out, ["phone_number_id"], R.cp(R.prop($c, "phone_number_id")));
$out = R.put($out, ["supports_inbox"], R.t(R.prop($c, "supports_inbox")));
}
return $out;
  }

  static async resolve($business: any): Promise<any> {
let $connection: any; 
$connection = (R.same((await WhatsAppFeature.effectiveMode($business)), WhatsAppMode.BUSINESS_OWN) ? (await WhatsAppConnections.forBusiness(R.prop($business, "id"))) : (await WhatsAppConnections.platform()));
return (await WhatsAppConnections.validated($business, $connection));
  }

  static async resolveConnection($business: any, $connection: any): Promise<any> {

if (!R.same((await WhatsAppFeature.effectiveMode($business)), WhatsAppMode.BUSINESS_OWN)) {
return null;
}
return (await WhatsAppConnections.validated($business, $connection));
  }

  static async validated($business: any, $connection: any): Promise<any> {
let $platform: any; 
if ((!R.t($connection) || !R.t((await R.call($connection, "isUsable", []))))) {
return null;
}
$platform = R.same(R.prop($connection, "owner_type"), WhatsAppMode.OWNER_PLATFORM);
if ((R.t($platform) && !R.t(WhatsAppFeature.canUseShared($business)))) {
return null;
}
if ((!R.t($platform) && !R.same(R.int(R.prop($connection, "business_id")), R.int(R.prop($business, "id"))))) {
return null;
}
return $connection;
  }

  static async whyNone($business: any): Promise<any> {

return ((R.same((await WhatsAppFeature.effectiveMode($business)), WhatsAppMode.BUSINESS_OWN) && ((await WhatsAppBillingLock.stop((await WhatsAppConnections.forBusiness(R.prop($business, "id"))))) != null)) ? WhatsAppStatus.SKIP_BILLING : WhatsAppStatus.SKIP_NO_CONNECTION);
  }
}
R.register(WhatsAppConnections)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { NotificationState } from './NotificationState.js'
import { R, F } from '../../runtime/index.js'

export class Notifications {
  static fqcn = "App\\Support\\Notifications"
  static get AUTO(): any { return R.once(this, 'AUTO', () => "auto") }
  static get MANUAL(): any { return R.once(this, 'MANUAL', () => "manual") }
  static get MAP(): any { return R.once(this, 'MAP', () => R.m(["support-reply-", R.l(Notifications.INFO, Notifications.AUTO)], ["support-", R.l(Notifications.INFO, Notifications.AUTO)], ["sub-", R.l(Notifications.INFO, Notifications.MANUAL)], ["crm-inquiry-", R.l(Notifications.INFO, Notifications.MANUAL)], ["self-signup-business-", R.l(Notifications.INFO, Notifications.MANUAL)], ["backup-stale-", R.l(Notifications.TASK, Notifications.AUTO)], ["backup-docs-", R.l(Notifications.TASK, Notifications.AUTO)], ["gbp-review-", R.l(Notifications.TASK, Notifications.MANUAL)], ["wa-delivery", R.l(Notifications.TASK, Notifications.AUTO)], ["wa-client-link-", R.l(Notifications.INFO, Notifications.MANUAL)], ["wa-sender-on-", R.l(Notifications.INFO, Notifications.MANUAL)], ["wa-sender-wait-", R.l(Notifications.TASK, Notifications.AUTO)], ["wa-sender-down-", R.l(Notifications.TASK, Notifications.AUTO)], ["daily-", R.l(Notifications.INFO, Notifications.MANUAL)], ["archive-", R.l(Notifications.INFO, Notifications.MANUAL)], ["archive-changed-", R.l(Notifications.INFO, Notifications.MANUAL)], ["grn-", R.l(Notifications.TASK, Notifications.AUTO)], ["month-payroll-", R.l(Notifications.TASK, Notifications.AUTO)], ["month-depreciation-", R.l(Notifications.TASK, Notifications.AUTO)], ["month-joined-", R.l(Notifications.TASK, Notifications.MANUAL)], ["month-left-", R.l(Notifications.TASK, Notifications.MANUAL)], ["low-", R.l(Notifications.TASK, Notifications.AUTO)], ["boutique-unsettled-", R.l(Notifications.TASK, Notifications.AUTO)], ["till-printer-", R.l(Notifications.TASK, Notifications.AUTO)], ["branch-rejected-", R.l(Notifications.INFO, Notifications.AUTO)], ["branch-repeat-", R.l(Notifications.INFO, Notifications.AUTO)], ["branch-", R.l(Notifications.TASK, Notifications.AUTO)], ["dormant-", R.l(Notifications.TASK, Notifications.MANUAL)], ["custom-", R.l(Notifications.TASK, Notifications.MANUAL)], ["stray-payment-", R.l(Notifications.TASK, Notifications.MANUAL)], ["refund-due-", R.l(Notifications.TASK, Notifications.MANUAL)], ["refunded-order-", R.l(Notifications.TASK, Notifications.MANUAL)], ["loyalty-review-", R.l(Notifications.TASK, Notifications.MANUAL)], ["link-paid-", R.l(Notifications.INFO, Notifications.MANUAL)], ["order-", R.l(Notifications.TASK, Notifications.AUTO)])) }
  static get INFO(): any { return R.once(this, 'INFO', () => "info") }
  static get TASK(): any { return R.once(this, 'TASK', () => "task") }

  static async closeWhatIsGone($states: any, $rows: any, $full: any): Promise<any> {
let $missing: any, $gone: any, $doomed: any; 
$missing = R.call(R.call($states, "keys", []), "diff", [F.array_column($rows, "key")]);
if (R.t(R.call($missing, "isEmpty", []))) {
return $states;
}
$gone = R.call($missing, "diff", [F.array_column((await R.fn($full)()), "key")]);
if (R.t(R.call($gone, "isEmpty", []))) {
return $states;
}
$doomed = R.call($states, "filter", [(($s: any): any => R.call($gone, "contains", [R.prop($s, "notif_key")]))]);
(await R.call(NotificationState.query().whereIn("id", R.call((await R.call($doomed, "pluck", ["id"])), "all", [])), "update", [R.m(["resolved_at", F.now()], ["updated_at", F.now()])]));
return R.call($states, "reject", [(($s: any): any => R.call($gone, "contains", [R.prop($s, "notif_key")]))]);
  }

  static decorate($item: any): any {

return R.add($item, R.m(["kind", Notifications.kindOfItem($item)], ["resolve", Notifications.resolveOf($item)]));
  }

  static describe($items: any): any {

return F.array_map(((...a: any[]) => (Notifications.decorate as any)(...a)), $items);
  }

  static kindOf($key: any): any {
let $prefix: any; $key = R.s($key); 
$prefix = Notifications.sourceOf($key);
return (($prefix == null) ? null : R.m(["kind", R.at(R.at(Notifications.MAP, $prefix), 0)], ["resolve", R.at(R.at(Notifications.MAP, $prefix), 1)]));
  }

  static kindOfItem($item: any): any {

return (R.at($item, "kind") ?? (R.at(Notifications.kindOf(R.at($item, "key")), "kind") ?? Notifications.INFO));
  }

  static async openStates($user: any, $businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return R.call((await R.call(R.call(R.call(NotificationState.query().where("user_id", R.prop($user, "id")), "where", ["business_id", $businessId]), "whereNull", ["resolved_at"]), "get", [])), "keyBy", ["notif_key"]);
  }

  static resolveOf($item: any): any {

return (R.at($item, "resolve") ?? (R.at(Notifications.kindOf(R.at($item, "key")), "resolve") ?? Notifications.MANUAL));
  }

  static async sift($raw: any, $full: any, $user: any, $businessId: any, $states: any = null): Promise<any> {
let $rows: any, $done: any, $snoozed: any, $active: any, $row: any, $state: any; if ($businessId != null) $businessId = R.int($businessId); 
$rows = Notifications.describe($raw);
if ((!R.t($user) || !R.t($businessId))) {
return R.m(["active", $rows], ["snoozed", R.l()], ["done", R.l()]);
}
$states ??= (await Notifications.openStates($user, $businessId));
if (R.t(R.call($states, "isEmpty", []))) {
return R.m(["active", $rows], ["snoozed", R.l()], ["done", R.l()]);
}
$states = (await Notifications.closeWhatIsGone($states, $rows, $full));
$active = R.cp(($snoozed = R.cp(($done = R.l()))));
L1: for (const [, v1] of R.each($rows)) {
$row = v1;
$state = (await R.call($states, "get", [R.at($row, "key")]));
if (($state == null)) {
$active = R.put($active, [R.NEXT], R.cp($row));
continue L1;
}
if (((R.prop($state, "done_at") != null) && R.same(Notifications.resolveOf($row), Notifications.AUTO))) {
(await R.call(R.call($state, "forceFill", [R.m(["resolved_at", F.now()])]), "save", []));
R.call($states, "forget", [R.at($row, "key")]);
$active = R.put($active, [R.NEXT], R.cp($row));
continue L1;
}
if (R.t(R.call($state, "snoozing", []))) {
$snoozed = R.put($snoozed, [R.NEXT], R.cp(R.add($row, R.m(["snoozed_until", R.call(R.prop($state, "snooze_until"), "toIso8601String", [])]))));
continue L1;
}
if ((R.prop($state, "done_at") != null)) {
$done = R.put($done, [R.NEXT], R.cp(R.add($row, R.m(["done_at", R.call(R.prop($state, "done_at"), "toIso8601String", [])]))));
continue L1;
}
$active = R.put($active, [R.NEXT], R.cp(R.add($row, R.m(["seen", (R.prop($state, "seen_at") != null)]))));
}
return R.m(["active", R.cp($active)], ["snoozed", R.cp($snoozed)], ["done", R.cp($done)]);
  }

  static sourceOf($key: any): any {
let $best: any, $prefix: any; $key = R.s($key); 
$best = null;
L2: for (const [, v2] of R.each(F.array_keys(Notifications.MAP))) {
$prefix = v2;
if (!F.str_starts_with($key, $prefix)) {
continue L2;
}
if ((($best == null) || (F.mb_strlen($prefix) > F.mb_strlen($best)))) {
$best = $prefix;
}
}
return $best;
  }
}
R.register(Notifications)

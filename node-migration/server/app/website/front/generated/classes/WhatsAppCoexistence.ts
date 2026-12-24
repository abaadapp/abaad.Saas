// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppContact } from './WhatsAppContact.js'
import { R, F, Carbon } from '../../runtime/index.js'

export class WhatsAppCoexistence {
  static fqcn = "App\\Support\\WhatsAppCoexistence"
  static get SYNC_HOURS(): any { return R.once(this, 'SYNC_HOURS', () => 24) }
  static get CONTACTS(): any { return R.once(this, 'CONTACTS', () => "smb_app_state_sync") }
  static get HISTORY(): any { return R.once(this, 'HISTORY', () => "history") }
  static get PARTNER_REMOVED(): any { return R.once(this, 'PARTNER_REMOVED', () => "PARTNER_REMOVED") }
  static get OFFBOARDED(): any { return R.once(this, 'OFFBOARDED', () => "ACCOUNT_OFFBOARDED") }
  static get UNLINKED(): any { return R.once(this, 'UNLINKED', () => "coexistence_unlinked") }
  static get REASONS(): any { return R.once(this, 'REASONS', () => R.m(["PRIMARY_INACTIVITY", "لم يُفتح تطبيق واتساب للأعمال على الهاتف نحو 14 يومًا"], ["COMPANION_INACTIVITY", "لم يُستعمل جهازٌ مرتبطٌ نحو 30 يومًا"], ["ACCOUNT_DISCONNECTED", "فُصل الحساب من التطبيق أو حُذف"], ["BUSINESS_DOWNGRADE", "سُجّل الرقم في واتساب العاديّ بدل واتساب للأعمال"], ["CHANGE_NUMBER", "تغيّر رقم الحساب في التطبيق"], ["USER_RE_REGISTERED", "أُعيد تسجيل الرقم على جهازٍ آخر"])) }
  static get KEY(): any { return R.once(this, 'KEY', () => "coexistence_sync") }

  static applies($c: any): any {

return ((((($c != null) && R.t(R.prop($c, "coexistence"))) && R.same(R.prop($c, "owner_type"), WhatsAppMode.OWNER_BUSINESS)) && F.filled(R.prop($c, "business_id"))) && !R.t(WhatsAppOwnApp.is($c)));
  }

  static state($c: any): any {

return R.arr((R.at(R.arr(R.prop($c, "metadata")), WhatsAppCoexistence.KEY) ?? R.l()));
  }

  static async view($c: any): Promise<any> {
let $s: any, $started: any, $expired: any, $step: any, $contacts: any, $history: any, $progress: any, $event: any, $unlinked: any; 
if (!R.t(WhatsAppCoexistence.applies($c))) {
return null;
}
$s = WhatsAppCoexistence.state($c);
$started = ((R.at($s, "started_at") != null) ? Carbon.parse(R.at($s, "started_at")) : null);
$expired = (($started != null) && R.t(R.call(R.call(R.call($started, "copy", []), "addHours", [WhatsAppCoexistence.SYNC_HOURS]), "isPast", [])));
$step = (($type: any): any => { let $t: any; $type = R.s($type); $t = R.arr((R.at($s, $type) ?? R.l()));
return ((F.filled((R.at($t, "request_id") ?? null))) ? R.m(["state", "requested"], ["error", null]) : (R.t($expired)) ? R.m(["state", "expired"], ["error", (R.at($t, "error") ?? null)]) : (F.filled((R.at($t, "error") ?? null))) ? R.m(["state", "failed"], ["error", R.at($t, "error")]) : R.m(["state", "pending"], ["error", null])); });
$contacts = $step(WhatsAppCoexistence.CONTACTS);
$history = R.cp($step(WhatsAppCoexistence.HISTORY));
$progress = ((R.at($s, "history_progress") != null) ? R.int(R.at($s, "history_progress")) : null);
if (F.filled((R.at($s, "history_declined_at") ?? null))) {
$history = R.put($history, ["state"], "declined");
} else if (($progress != null)) {
$history = R.put($history, ["state"], R.cp(((R.cmp($progress, 100) >= 0) ? "done" : "importing")));
}
$event = R.arr((R.at($s, "account_event") ?? R.l()));
$unlinked = ((F.in_array((R.at($event, "event") ?? null), R.l(WhatsAppCoexistence.PARTNER_REMOVED, WhatsAppCoexistence.OFFBOARDED), true) && R.same(R.prop($c, "last_error_code"), WhatsAppCoexistence.UNLINKED)) ? R.m(["event", R.s(R.at($event, "event"))], ["reason", (R.at(WhatsAppCoexistence.REASONS, (R.at($event, "reason") ?? "")) ?? null)], ["at", R.s(R.at($event, "at"))]) : null);
return R.m(["started_at", R.call($started, "toIso8601String", [], true)], ["deadline", R.call(R.call(R.call($started, "copy", [], true), "addHours", [WhatsAppCoexistence.SYNC_HOURS], true), "toIso8601String", [], true)], ["contacts", R.add($contacts, R.m(["count", (await R.call(R.call(WhatsAppContact.query().where("business_id", R.prop($c, "business_id")), "whereNull", ["removed_at"]), "count", []))]))], ["history", R.add($history, R.m(["progress", $progress]))], ["unlinked", $unlinked]);
  }
}
R.register(WhatsAppCoexistence)

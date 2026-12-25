// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppLinkCheck } from './WhatsAppLinkCheck.js'
import { WhatsAppLink } from './WhatsAppLink.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppMessage } from './WhatsAppMessage.js'
import { Business } from './Business.js'
import { Tenancy } from './Tenancy.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppEmbeddedSignup } from './WhatsAppEmbeddedSignup.js'
import { WhatsAppNoticeTemplates } from './WhatsAppNoticeTemplates.js'
import { R, F, Cache } from '../../runtime/index.js'

export class WhatsAppSenderReadiness {
  static fqcn = "App\\Support\\WhatsAppSenderReadiness"
  static get STEPS(): any { return R.once(this, 'STEPS', () => R.l(WhatsAppSenderReadiness.LINK, WhatsAppSenderReadiness.BILLING, WhatsAppSenderReadiness.SEND, WhatsAppSenderReadiness.RECEIVE, WhatsAppSenderReadiness.TEMPLATES, WhatsAppSenderReadiness.QUEUE)) }
  static get LINK(): any { return R.once(this, 'LINK', () => "link") }
  static get BILLING(): any { return R.once(this, 'BILLING', () => "billing") }
  static get SEND(): any { return R.once(this, 'SEND', () => "send") }
  static get RECEIVE(): any { return R.once(this, 'RECEIVE', () => "receive") }
  static get TEMPLATES(): any { return R.once(this, 'TEMPLATES', () => "templates") }
  static get QUEUE(): any { return R.once(this, 'QUEUE', () => "queue") }
  static get SURE(): any { return R.once(this, 'SURE', () => R.l(WhatsAppLinkCheck.INVALID_TOKEN, WhatsAppLinkCheck.WRONG_APP, WhatsAppLinkCheck.MISSING_SCOPES, WhatsAppLinkCheck.WABA_NOT_GRANTED)) }
  static get DRAIN_MINUTES(): any { return R.once(this, 'DRAIN_MINUTES', () => 30) }
  static get META_PAYMENT(): any { return R.once(this, 'META_PAYMENT', () => "141006") }

  static async check($business: any, $connection: any): Promise<any> {
let $gate: any, $found: any, $link: any, $billing: any; 
$gate = ((await WhatsAppSenderReadiness.gate($business)) ?? (R.t(R.call($connection, "isConnected", [])) ? null : ("link_" + R.s((await WhatsAppLink.state($connection))))));
if (($gate != null)) {
return WhatsAppSenderReadiness.sum(R.m([WhatsAppSenderReadiness.LINK, WhatsAppSenderReadiness.step("fail", $gate)]));
}
$found = (await WhatsAppLinkCheck.inspect($connection));
$link = WhatsAppSenderReadiness.link($found);
if (((R.at($found, "problem") == null) || F.in_array(R.at($found, "problem"), WhatsAppSenderReadiness.SURE, true))) {
(await WhatsAppLinkCheck.record($connection, $found));
}
if ((R.at($link, "state") !== "ok")) {
return WhatsAppSenderReadiness.sum(R.m([WhatsAppSenderReadiness.LINK, $link]));
}
$billing = (await WhatsAppBillingLock.step($connection));
if (F.in_array(R.at($billing, "code"), WhatsAppBillingLock.FOREIGN, true)) {
return WhatsAppSenderReadiness.sum(R.m([WhatsAppSenderReadiness.LINK, $link], [WhatsAppSenderReadiness.BILLING, $billing]));
}
return WhatsAppSenderReadiness.sum(R.m([WhatsAppSenderReadiness.LINK, $link], [WhatsAppSenderReadiness.BILLING, $billing], [WhatsAppSenderReadiness.SEND, (await WhatsAppSenderReadiness.sends($connection))], [WhatsAppSenderReadiness.RECEIVE, (await WhatsAppSenderReadiness.receives($connection, R.s(R.at($found, "webhook")), R.at($found, "routing"), true))], [WhatsAppSenderReadiness.TEMPLATES, (await WhatsAppSenderReadiness.templates($business, $connection))], [WhatsAppSenderReadiness.QUEUE, (await WhatsAppSenderReadiness.queue($business))]));
  }

  static async draining($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await R.call(R.call(R.call(R.call(R.call(WhatsAppMessage.query().where("business_id", $businessId), "where", ["direction", "outbound"]), "where", ["source_mode", WhatsAppMode.ABAAD_SHARED]), "where", ["status", WhatsAppStatus.QUEUED]), "where", ["created_at", ">", R.call(F.now(), "subMinutes", [WhatsAppSenderReadiness.DRAIN_MINUTES])]), "exists", []));
  }

  static async gate($business: any): Promise<any> {

return (((F.in_array(R.s(R.prop($business, "status")), R.l("معطل", "معطّل", Business.AWAITING_PAYMENT), true) || R.t((await Tenancy.locked($business))))) ? "shop_suspended" : (!R.t((await WhatsAppFeature.globallyEnabled()))) ? "platform_off" : (!R.t(R.prop($business, "whatsapp_enabled"))) ? "account_off" : (!R.t((await WhatsAppFeature.servicePurchased($business)))) ? "plan" : (!R.t((await WhatsAppFeature.canUseOwnNumber($business)))) ? "own_not_allowed" : null);
  }

  static async health($connection: any): Promise<any> {
let $found: any, $link: any, $stop: any, $step: any; 
$found = (await WhatsAppLinkCheck.inspect($connection));
if (((R.at($found, "problem") == null) || F.in_array(R.at($found, "problem"), WhatsAppSenderReadiness.SURE, true))) {
(await WhatsAppLinkCheck.record($connection, $found));
}
$link = WhatsAppSenderReadiness.link($found);
if ((R.at($link, "state") !== "ok")) {
return R.m(["state", ((R.at($link, "state") === "unknown") ? "unknown" : "fail")], ["code", R.at($link, "code")], ["params", R.at($link, "params")], ["sure", F.in_array(R.at($found, "problem"), WhatsAppSenderReadiness.SURE, true)]);
}
if (R.t((await WhatsAppBillingLock.applies($connection)))) {
(await WhatsAppBillingLock.daily($connection));
if ((($stop = (await WhatsAppBillingLock.stop($connection))) != null)) {
return R.m(["state", "fail"], ["code", $stop], ["params", R.l()], ["sure", true]);
}
}
L1: for (const [, v1] of R.each(R.l((await WhatsAppSenderReadiness.sends($connection)), (await WhatsAppSenderReadiness.receives($connection, R.s(R.at($found, "webhook")), R.at($found, "routing")))))) {
$step = v1;
if ((R.at($step, "state") === "fail")) {
return R.m(["state", "fail"], ["code", R.at($step, "code")], ["params", R.at($step, "params")], ["sure", false]);
}
}
return R.m(["state", "ok"], ["code", null], ["params", R.l()], ["sure", false]);
  }

  static link($found: any): any {

return ((R.t(R.at($found, "skipped"))) ? WhatsAppSenderReadiness.step("fail", ("link_" + R.s(WhatsAppLink.CONNECTING))) : (R.same(R.at($found, "problem"), WhatsAppLinkCheck.UNVERIFIABLE)) ? WhatsAppSenderReadiness.step("unknown", "unreachable") : (R.same(R.at($found, "problem"), WhatsAppLinkCheck.NUMBER_NOT_IN_WABA)) ? WhatsAppSenderReadiness.step("wait", R.s(R.at($found, "problem"))) : ((R.at($found, "problem") != null)) ? WhatsAppSenderReadiness.step("fail", R.s(R.at($found, "problem"))) : WhatsAppSenderReadiness.step("ok"));
  }

  static async listening(): Promise<any> {
let $key: any, $state: any; 
$key = "whatsapp.sender_app_listening";
if (((await Cache.get($key)) === true)) {
return WhatsAppSenderReadiness.step("ok");
}
$state = R.at((await WhatsAppLinkCheck.appWebhook()), "state");
if (R.same($state, WhatsAppLinkCheck.APP_LISTENING)) {
(await Cache.put($key, true, R.call(F.now(), "addMinutes", [10])));
return WhatsAppSenderReadiness.step("ok");
}
return (R.same($state, WhatsAppLinkCheck.UNKNOWN) ? WhatsAppSenderReadiness.step("unknown", "unreachable") : WhatsAppSenderReadiness.step("fail", "app_deaf"));
  }

  static async queue($business: any): Promise<any> {

return (R.t((await WhatsAppSenderReadiness.draining(R.int(R.prop($business, "id"))))) ? WhatsAppSenderReadiness.step("wait", "queue_busy") : WhatsAppSenderReadiness.step("ok"));
  }

  static async receives($connection: any, $webhook: any, $routing: any, $heal: any = false): Promise<any> {
$webhook = R.s($webhook); if ($routing != null) $routing = R.s($routing); $heal = R.t($heal); 
if ((R.t($heal) && R.same($webhook, WhatsAppLinkCheck.NOT_SUBSCRIBED))) {
$webhook = R.at((await WhatsAppLinkCheck.subscribe(R.s(R.prop($connection, "waba_id")), R.s(R.prop($connection, "access_token")))), "state");
(await R.call(R.call($connection, "forceFill", [R.m(["webhook_state", (R.same($webhook, WhatsAppLinkCheck.UNKNOWN) ? R.prop($connection, "webhook_state") : $webhook)], ["webhook_checked_at", F.now()])]), "save", []));
}
return ((R.same($webhook, WhatsAppLinkCheck.NOT_SUBSCRIBED)) ? WhatsAppSenderReadiness.step("fail", "webhook_missing") : (R.same($webhook, WhatsAppLinkCheck.OVERRIDE)) ? WhatsAppSenderReadiness.step("fail", "webhook_elsewhere") : (!R.same($webhook, WhatsAppLinkCheck.SUBSCRIBED)) ? WhatsAppSenderReadiness.step("unknown", "unreachable") : (R.same($routing, WhatsAppLinkCheck.ROUTING_ELSEWHERE)) ? WhatsAppSenderReadiness.step("fail", "routed_away") : (await WhatsAppSenderReadiness.listening()));
  }

  static async sends($connection: any): Promise<any> {
let $n: any; 
$n = (await WhatsAppEmbeddedSignup.numberState(R.s(R.prop($connection, "phone_number_id")), R.s(R.prop($connection, "access_token"))));
return ((!R.t(R.at($n, "ok"))) ? WhatsAppSenderReadiness.step("unknown", "unreachable") : (((R.at($n, "status") != null) && (R.at($n, "status") !== "CONNECTED"))) ? WhatsAppSenderReadiness.step("fail", "number_off", R.m(["status", R.at($n, "status")])) : ((R.at($n, "can_send") === "BLOCKED")) ? WhatsAppSenderReadiness.step("fail", (R.same(R.at($n, "code"), WhatsAppSenderReadiness.META_PAYMENT) ? "number_payment" : "number_blocked"), R.m(["why", R.s(R.at($n, "why"))])) : (((R.at($n, "status") == null) && (R.at($n, "can_send") == null))) ? WhatsAppSenderReadiness.step("unknown", "number_unknown") : WhatsAppSenderReadiness.step("ok"));
  }

  static step($state: any, $code: any = null, $params: any = R.l()): any {
$state = R.s($state); if ($code != null) $code = R.s($code); 
return R.m(["state", $state], ["code", $code], ["params", $params]);
  }

  static sum($steps: any): any {
let $checks: any, $key: any, $code: any, $state: any, $c: any, $ok: any; 
$checks = R.l();
L2: for (const [, v2] of R.each(WhatsAppSenderReadiness.STEPS)) {
$key = v2;
$checks = R.put($checks, [R.NEXT], R.cp(R.add(R.m(["key", $key]), (R.at($steps, $key) ?? WhatsAppSenderReadiness.step("unknown")))));
}
$code = null;
L3: for (const [, v3] of R.each(R.l("fail", "wait", "unknown"))) {
$state = v3;
L4: for (const [, v4] of R.each($checks)) {
$c = v4;
if (((($code == null) && R.same(R.at($c, "state"), $state)) && (R.at($c, "code") != null))) {
$code = R.at($c, "code");
}
}
}
$ok = R.call(F.collect(R.cp($checks)), "every", [(($c: any): any => (R.at($c, "state") === "ok"))]);
return R.m(["ok", $ok], ["code", (R.t($ok) ? null : ($code ?? "unreachable"))], ["checks", R.cp($checks)]);
  }

  static async templates($business: any, $connection: any): Promise<any> {
let $r: any; 
$r = (await WhatsAppNoticeTemplates.ensure($business, $connection));
return WhatsAppSenderReadiness.step(R.at($r, "state"), R.at($r, "code"), R.at($r, "params"));
  }
}
R.register(WhatsAppSenderReadiness)

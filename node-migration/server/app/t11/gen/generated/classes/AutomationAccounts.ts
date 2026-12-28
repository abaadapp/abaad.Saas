// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ChannelAutomation } from './ChannelAutomation.js'
import { ChannelAutomations } from './ChannelAutomations.js'
import { InstagramConnection } from './InstagramConnection.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { R, F } from '../../runtime/index.js'

export class AutomationAccounts {
  static fqcn = "App\\Support\\AutomationAccounts"

  static async all($businessId: any, $channel: any): Promise<any> {
$businessId = R.int($businessId); $channel = R.s($channel); 
return (await R.call(R.call(R.call(ChannelAutomation.query().where("business_id", $businessId), "where", ["channel", $channel]), "orderBy", ["id"]), "get", []));
  }

  static async automations($businessId: any, $channel: any): Promise<any> {
let $accounts: any; $businessId = R.int($businessId); $channel = R.s($channel); 
$accounts = (await AutomationAccounts.of($businessId, $channel));
return R.call((await R.call((await AutomationAccounts.all($businessId, $channel)), "filter", [(async ($a: any) => (await AutomationAccounts.owns($a, $accounts)))])), "values", []);
  }

  static async claim($businessId: any, $channel: any): Promise<any> {
let $accounts: any; $businessId = R.int($businessId); $channel = R.s($channel); 
$accounts = (await AutomationAccounts.of($businessId, $channel));
if (!R.same($accounts, R.l())) {
(await R.call(R.call(R.call(ChannelAutomation.query().where("business_id", $businessId), "where", ["channel", $channel]), "whereNull", ["accounts"]), "update", [R.m(["accounts", F.json_encode($accounts)])]));
}
  }

  static async counts($businessId: any, $channel: any): Promise<any> {
let $rows: any; $businessId = R.int($businessId); $channel = R.s($channel); 
$rows = (await AutomationAccounts.automations($businessId, $channel));
return R.m(["published", (await R.call(R.call($rows, "where", ["status", ChannelAutomation.PUBLISHED]), "count", []))], ["total", (await R.call($rows, "count", []))]);
  }

  static key($channel: any, $id: any): any {
$channel = R.s($channel); $id = R.s($id); 
return F.substr(F.hash("sha256", ((R.s($channel) + "|") + R.s($id))), 0, 32);
  }

  static numbers($connections: any): any {
let $keys: any, $c: any, $digits: any; 
$keys = R.l();
L1: for (const [, v1] of R.each($connections)) {
$c = v1;
$digits = R.s(F.preg_replace("/\\D+/", "", R.s(R.prop($c, "display_phone_number"))));
if (F.filled(R.prop($c, "phone_number_id"))) {
$keys = R.put($keys, [R.NEXT], R.cp(AutomationAccounts.key(ChannelAutomations.WHATSAPP, R.s(R.prop($c, "phone_number_id")))));
}
if ((F.strlen($digits) >= 8)) {
$keys = R.put($keys, [R.NEXT], R.cp(AutomationAccounts.key(ChannelAutomations.WHATSAPP, ("n:" + R.s($digits)))));
}
}
return F.array_values(F.array_unique(R.cp($keys)));
  }

  static async of($businessId: any, $channel: any): Promise<any> {
let $all: any, $linked: any; $businessId = R.int($businessId); $channel = R.s($channel); 
if (R.same($channel, ChannelAutomations.INSTAGRAM)) {
return R.call(R.call(R.call(R.call((await R.call(InstagramConnection.query().where("business_id", $businessId), "pluck", ["ig_user_id"])), "filter", [(($id: any): any => F.filled($id))]), "map", [(($id: any): any => AutomationAccounts.key($channel, R.s($id)))]), "values", []), "all", []);
}
$all = (await WhatsAppConnections.allForBusiness($businessId));
$linked = AutomationAccounts.numbers(R.call($all, "filter", [(($c: any): any => !R.same(R.prop($c, "status"), WhatsAppConnection.INACTIVE))]));
return (!R.same($linked, R.l()) ? $linked : AutomationAccounts.numbers($all));
  }

  static owns($automation: any, $accounts: any): any {
let $mine: any; 
$mine = R.arr((R.prop($automation, "accounts") ?? R.l()));
return (R.same($mine, R.l()) || !R.same(F.array_intersect($mine, $accounts), R.l()));
  }

  static async parked($businessId: any, $channel: any): Promise<any> {
let $accounts: any; $businessId = R.int($businessId); $channel = R.s($channel); 
$accounts = (await AutomationAccounts.of($businessId, $channel));
return (await R.call((await R.call((await AutomationAccounts.all($businessId, $channel)), "reject", [(async ($a: any) => (await AutomationAccounts.owns($a, $accounts)))])), "count", []));
  }

  static async stamp($automation: any, $businessId: any, $channel: any): Promise<any> {
let $accounts: any; $businessId = R.int($businessId); $channel = R.s($channel); 
$accounts = F.array_values(F.array_unique(R.m(R.spread(R.arr((R.prop($automation, "accounts") ?? R.l()))), R.spread((await AutomationAccounts.of($businessId, $channel))))));
return (R.same($accounts, R.l()) ? null : $accounts);
  }
}
R.register(AutomationAccounts)

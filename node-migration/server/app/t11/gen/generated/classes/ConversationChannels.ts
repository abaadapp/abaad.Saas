// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (WhatsAppBillingFree): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppBillingFree } from './WhatsAppBillingFree.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppLink } from './WhatsAppLink.js'
import { WhatsAppInbox } from './WhatsAppInbox.js'
import { R, F } from '../../runtime/index.js'

export class ConversationChannels {
  static fqcn = "App\\Support\\ConversationChannels"
  static get WHATSAPP_BUSINESS(): any { return R.once(this, 'WHATSAPP_BUSINESS', () => "whatsapp_business") }
  static get KINDS(): any { return R.once(this, 'KINDS', () => R.m([ConversationChannels.WHATSAPP_API, WhatsAppConnection.KIND_API], [ConversationChannels.WHATSAPP_BUSINESS, WhatsAppConnection.KIND_BUSINESS_APP])) }
  static get WHATSAPP_API(): any { return R.once(this, 'WHATSAPP_API', () => "whatsapp_api") }

  static async active($business: any, $asked: any, $open: any = null): Promise<any> {
let $lines: any; 
$lines = (await ConversationChannels.lines($business));
if ((F.count($lines) < 2)) {
return null;
}
if (($open != null)) {
return (await ConversationChannels.ofChat($lines, $open));
}
return ((F.is_string($asked) && (R.at($lines, $asked) != null)) ? $asked : F.array_key_first($lines));
  }

  static async lines($business: any): Promise<any> {
let $all: any; 
if (!R.same((await WhatsAppFeature.effectiveMode($business)), WhatsAppMode.BUSINESS_OWN)) {
return R.l();
}
$all = (await WhatsAppConnections.allForBusiness(R.int(R.prop($business, "id"))));
return F.array_filter((await F.array_map((async ($kind: any) => { $kind = R.s($kind); return (await R.call($all, "first", [(($c: any): any => (R.same(R.call($c, "kind", []), $kind) && !R.same(R.prop($c, "status"), WhatsAppConnection.INACTIVE)))])) }), ConversationChannels.KINDS)));
  }

  static async narrow($business: any, $query: any, $channel: any, $phone: any, $connection: any, $aggregate: any = false): Promise<any> {
let $lines: any, $app: any, $sql: any, $bind: any; if ($channel != null) $channel = R.s($channel); $phone = R.s($phone); $connection = R.s($connection); $aggregate = R.t($aggregate); 
$lines = (($channel == null) ? R.l() : (await ConversationChannels.lines($business)));
if ((F.count($lines) < 2)) {
return null;
}
$app = R.at($lines, ConversationChannels.WHATSAPP_BUSINESS);
$sql = ("" + "(" + R.s($phone) + " = ? or (" + R.s($phone) + " <> ? and coalesce(" + R.s($connection) + ", 0) = ?))");
$bind = R.l(R.s(R.prop($app, "phone_number_id")), R.s(R.prop(R.at($lines, ConversationChannels.WHATSAPP_API), "phone_number_id")), R.prop($app, "id"));
$sql = (R.same($channel, ConversationChannels.WHATSAPP_BUSINESS) ? $sql : ("not " + R.s($sql)));
(R.t($aggregate) ? R.call($query, "havingRaw", [$sql, $bind]) : R.call($query, "whereRaw", [$sql, $bind]));
  }

  static async of($business: any, $user: any): Promise<any> {
let $lines: any, $out: any, $key: any, $line: any, $state: any; 
$lines = (await ConversationChannels.lines($business));
$out = R.l();
L1: for (const [k1, v1] of R.each($lines)) {
$key = k1;
$line = v1;
$state = (await WhatsAppLink.state($line));
const $free = (await ConversationChannels.free($business, $line));
$out = R.put($out, [R.NEXT], R.m(["key", $key], ["provider", "whatsapp"], ["label", (R.same($key, ConversationChannels.WHATSAPP_BUSINESS) ? F.__("واتساب بزنس") : F.__("واتساب API"))], ["number", R.prop($line, "display_phone_number")], ["state", $state], ["state_label", WhatsAppLink.label($state)], ["sends", ((await WhatsAppConnections.resolveConnection($business, $line)) != null || $free === "open")], ["free", $free], ["unread", (await WhatsAppInbox.unreadChats($business, $user, ((F.count($lines) > 1) ? $key : null)))], ["settings_url", F.route((R.same($key, ConversationChannels.WHATSAPP_BUSINESS) ? "admin.integrations.whatsapp.business" : "admin.integrations.whatsapp"))]));
}
return $out;
  }

  /** البدايةُ المجانيّة لهذا الرقم: `open` ردودُه تخرج بلا بطاقة، و`spent` انتهت ردودُ الشهر، و`null` لمن ليس عليها */
  static async free($business: any, $line: any): Promise<any> {
if (!R.t($line) || (await WhatsAppFeature.blockReason($business)) != null || !(await WhatsAppBillingFree.using($line))) return null;
return (await WhatsAppBillingFree.spent($line)) ? "spent" : "open";
  }

  static ofChat($lines: any, $chat: any): any {
let $phone: any, $app: any; 
$phone = R.s(R.prop($chat, "phone_number_id"));
$app = R.at($lines, ConversationChannels.WHATSAPP_BUSINESS);
return ((R.same($phone, R.s(R.prop($app, "phone_number_id"))) || (!R.same($phone, R.s(R.prop(R.at($lines, ConversationChannels.WHATSAPP_API), "phone_number_id"))) && R.same(R.int(R.prop($chat, "whatsapp_connection_id")), R.int(R.prop($app, "id"))))) ? ConversationChannels.WHATSAPP_BUSINESS : ConversationChannels.WHATSAPP_API);
  }
}
R.register(ConversationChannels)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { R, Command } from '../../runtime/index.js'

export class SyncWhatsAppTemplates extends Command {
  static fqcn = "App\\Console\\Commands\\SyncWhatsAppTemplates"
  signature: any = "whatsapp:sync-templates"
  description: any = "قراءة حال قوالب واتساب من ميتا — أيّها معتمَدٌ وأيّها ينتظر"

  async handle(): Promise<any> {
let $connections: any, $connection: any, $platform: any, $result: any, $who: any; 
$connections = (await R.call(R.call(WhatsAppConnection.query().where("status", WhatsAppConnection.ACTIVE), "where", ["purpose", WhatsAppMode.PURPOSE_NOTIFICATIONS]), "get", []));
if (R.t(R.call($connections, "isEmpty", []))) {
this.line("لا وصلةَ نشطة — لا شيء يُسأل عنه.");
return SyncWhatsAppTemplates.SUCCESS;
}
L1: for (const [, v1] of R.each($connections)) {
$connection = v1;
$platform = R.same(R.prop($connection, "owner_type"), WhatsAppMode.OWNER_PLATFORM);
$result = (await WhatsAppTemplates.sync($connection, (R.t($platform) ? WhatsAppMode.OWNER_PLATFORM : WhatsAppMode.OWNER_BUSINESS), (R.t($platform) ? null : R.prop($connection, "business_id"))));
$who = (R.t($platform) ? "أبعاد" : ("متجر #" + R.s(R.prop($connection, "business_id"))));
if (!R.t(R.at($result, "ok"))) {
this.warn((("" + "تعذّر سؤال ميتا عن قوالب " + R.s($who) + ": ") + R.s(R.at($result, "message"))));
continue L1;
}
this.line(("" + "قوالب " + R.s($who) + ": " + R.s(R.at($result, "approved")) + " معتمَدٌ من " + R.s(R.at($result, "checked"))));
}
return SyncWhatsAppTemplates.SUCCESS;
  }
}
R.register(SyncWhatsAppTemplates)

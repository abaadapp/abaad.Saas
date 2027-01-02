// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (`--waiting`): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppBillingSelf } from './WhatsAppBillingSelf.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppBilling } from './WhatsAppBilling.js'
import { R, F, Command } from '../../runtime/index.js'

export class RecheckWhatsAppOwnBilling extends Command {
  static fqcn = "App\\Console\\Commands\\RecheckWhatsAppOwnBilling"
  signature: any = "whatsapp:own-billing {--waiting : Ask Meta whether the numbers that wait for a card have one now}"
  description: any = "إعادة قراءة فوترة وصلات تطبيقات التجّار عند ميتا — وإيقاف ما نقضت قراءتُه دليلَه"

  async handle(): Promise<any> {
let $stopped: any; 
if (R.t(this.option("waiting"))) {
const $r = (await WhatsAppBillingSelf.sweep());
this.line(`asked=${R.s(R.at($r, "asked"))} ready=${R.s(R.at($r, "ready"))}`);
return RecheckWhatsAppOwnBilling.SUCCESS;
}
$stopped = 0;
(await R.call(R.call(WhatsAppConnection.query().where("link_type", WhatsAppOwnApp.TYPE), "where", ["status", "!=", WhatsAppConnection.INACTIVE]), "each", [(async ($connection: any) => { if (((await WhatsAppOwnApp.recheckBilling($connection)) != null)) {
(($stopped = R.num($stopped) + 1) - 1);
this.warn(("أُوقفت وصلة المتجر " + R.s(R.prop($connection, "business_id"))));
} })]));
(await R.call(WhatsAppBilling.query().where("state", WhatsAppBillingLock.PROVEN), "each", [(async ($row: any) => { let $connection: any, $e: any; $connection = (await WhatsAppConnections.forBusiness(R.int(R.prop($row, "business_id"))));
if (((($connection == null) || !R.same(R.s(R.prop($connection, "waba_id")), R.prop($row, "waba_id"))) || !R.t(WhatsAppBillingLock.reviewable($connection)))) {
return null;
}
try {
if ((!R.same(R.prop((await WhatsAppBillingLock.daily($connection)), "state"), WhatsAppBillingLock.PROVEN) && R.t((await WhatsAppBillingLock.applies($connection))))) {
(($stopped = R.num($stopped) + 1) - 1);
this.warn(("أُوقفت وصلة المتجر " + R.s(R.prop($row, "business_id"))));
}
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
}
} })]));
this.line(("أُوقف: " + R.s($stopped)));
return RecheckWhatsAppOwnBilling.SUCCESS;
  }
}
R.register(RecheckWhatsAppOwnBilling)

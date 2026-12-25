// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { Receivables } from './Receivables.js'
import { WhatsAppEvent } from './WhatsAppEvent.js'
import { WhatsAppAutomation } from './WhatsAppAutomation.js'
import { R, F, Command } from '../../runtime/index.js'

export class RemindUnpaidInvoices extends Command {
  static fqcn = "App\\Console\\Commands\\RemindUnpaidInvoices"
  static get DUE_SOON_DAYS(): any { return R.once(this, 'DUE_SOON_DAYS', () => 3) }
  signature: any = "invoices:remind {--business= : متجرٌ بعينه}"
  description: any = "يرسل تذكير سداد للفواتير المستحقّة قريبًا والمتأخّرة"

  async handle(): Promise<any> {
let $businesses: any, $queued: any, $soon: any, $businessId: any, $invoice: any, $event: any; 
$businesses = (await R.call(R.call(R.call(Business.query(), "real", []), "when", [this.option("business"), (($q: any, $id: any): any => R.call($q, "whereKey", [$id]))]), "pluck", ["id"]));
$queued = 0;
$soon = R.call(R.call(F.now(), "addDays", [RemindUnpaidInvoices.DUE_SOON_DAYS]), "endOfDay", []);
L1: for (const [, v1] of R.each($businesses)) {
$businessId = v1;
L2: for (const [, v2] of R.each((await Receivables.openInvoices($businessId)))) {
$invoice = v2;
if ((R.prop($invoice, "due_at") == null)) {
continue L2;
}
$event = (((R.cmp((await R.call($invoice, "daysOverdue", [])), 0) > 0)) ? WhatsAppEvent.INVOICE_OVERDUE : (R.t(R.call(R.call(R.prop($invoice, "due_at"), "endOfDay", []), "lte", [$soon]))) ? WhatsAppEvent.INVOICE_DUE_SOON : null);
if (($event == null)) {
continue L2;
}
if (((await WhatsAppAutomation.handleInvoice($invoice, $event)) != null)) {
(($queued = R.num($queued) + 1) - 1);
}
}
}
this.info(("" + "تذكيرات: " + R.s($queued)));
return RemindUnpaidInvoices.SUCCESS;
  }
}
R.register(RemindUnpaidInvoices)

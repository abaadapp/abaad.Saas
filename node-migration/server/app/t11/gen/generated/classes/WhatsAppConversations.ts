// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppLog } from './WhatsAppLog.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppConversations {
  static fqcn = "App\\Support\\WhatsAppConversations"
  static get SHOWN(): any { return R.once(this, 'SHOWN', () => R.l(WhatsAppStatus.QUEUED, WhatsAppStatus.SENT, WhatsAppStatus.DELIVERED, WhatsAppStatus.READ, WhatsAppStatus.FAILED)) }

  static async bubble($m: any): Promise<any> {
let $row: any; 
$row = (await WhatsAppLog.row($m));
return R.m(["id", R.at($row, "id")], ["at", R.at($row, "at")], ["time", R.call(F.optional(R.prop($m, "created_at")), "format", ["H:i"])], ["event", R.at($row, "event")], ["status", R.at($row, "status")], ["status_label", R.at($row, "status_label")], ["reason", R.at($row, "reason")], ["error", R.at($row, "error")], ["ours", R.at($row, "ours")], ["subject", R.at($row, "subject")], ["subject_kind", (((await R.prop($m, "order")) != null) ? "order" : (((await R.prop($m, "customerInvoice")) != null) ? "invoice" : null))], ["body", R.at($row, "body")], ["summary", R.at($row, "summary")]);
  }
}
R.register(WhatsAppConversations)

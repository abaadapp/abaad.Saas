// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { BankAccount } from './BankAccount.js'
import { PublicDocument } from './PublicDocument.js'
import { CustomerInvoiceController } from './CustomerInvoiceController.js'
import { InvoiceBranding } from './InvoiceBranding.js'
import { R } from '../../runtime/index.js'

export class PdfController extends Controller {
  static fqcn = "App\\Http\\Controllers\\PdfController"
  static sig: Record<string, string[]> = {"salesReport":[],"orderReceipt":["number"],"orderThermal":["number"],"financeReport":[],"platformReport":[],"customerStatement":["id"],"ordersReport":[],"productsReport":[],"inventoryReport":[],"expensesReport":[],"businessesReport":[],"invoicesReport":[],"taxInvoice":["number"],"customerInvoice":["id"],"customerAccountStatement":["*request","customer"],"platformInvoice":["number"]}

  static async customerInvoiceHtml($bid: any, $invoice: any): Promise<any> {
$bid = R.int($bid); 
(await R.call($invoice, "loadMissing", ["items"]));
return (await InvoiceBranding.render($bid, null, (async () => (await R.call((await CustomerInvoiceController.paper($bid, $invoice, (await R.call($invoice, "paidTotal", [])), (await R.call($invoice, "outstanding", [])), (await R.call(R.call(BankAccount.query().where("business_id", $bid), "orderBy", ["id"]), "first", [])), null, R.m(["paperUrl", ((await PublicDocument.url($invoice)) ?? "")]))), "render", [])))));
  }
}
R.register(PdfController)

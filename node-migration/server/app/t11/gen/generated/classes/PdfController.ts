// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { BankAccount } from './BankAccount.js'
import { PublicDocument } from './PublicDocument.js'
import { CustomerInvoiceController } from './CustomerInvoiceController.js'
import { InvoiceBranding } from './InvoiceBranding.js'
import { Invoice } from './Invoice.js'
import { PlatformPaper } from './PlatformPaper.js'
import { Setting } from './Setting.js'
import { SignupRequestDocument } from './SignupRequestDocument.js'
import { R, F } from '../../runtime/index.js'
import { Pdf } from '../../native/pdf.js'

export class PdfController extends Controller {
  static fqcn = "App\\Http\\Controllers\\PdfController"
  static sig: Record<string, string[]> = {"salesReport":[],"orderReceipt":["number"],"orderThermal":["number"],"financeReport":[],"platformReport":[],"customerStatement":["id"],"ordersReport":[],"productsReport":[],"inventoryReport":[],"expensesReport":[],"businessesReport":[],"invoicesReport":[],"taxInvoice":["number"],"customerInvoice":["id"],"customerAccountStatement":["*request","customer"],"platformInvoice":["number"]}

  static async customerInvoiceHtml($bid: any, $invoice: any): Promise<any> {
$bid = R.int($bid); 
(await R.call($invoice, "loadMissing", ["items"]));
return (await InvoiceBranding.render($bid, null, (async () => (await R.call((await CustomerInvoiceController.paper($bid, $invoice, (await R.call($invoice, "paidTotal", [])), (await R.call($invoice, "outstanding", [])), (await R.call(R.call(BankAccount.query().where("business_id", $bid), "orderBy", ["id"]), "first", [])), null, R.m(["paperUrl", ((await PublicDocument.url($invoice)) ?? "")]))), "render", [])))));
  }

  async platformInvoice($number: any): Promise<any> {
let $invoice: any, $paper: any, $settings: any, $document: any, $quote: any, _t1: any, $html: any; 
$invoice = (await R.call(R.call(Invoice.query().where("number", $number), "with", ["business", "plan"]), "firstOrFail", []));
if (R.t(($paper = (await PlatformPaper.forInvoice($invoice))))) {
return (await PlatformPaper.pdf(R.at($paper, 0), R.at($paper, 1), R.l(), ("invoice-" + R.s(R.prop($invoice, "number")))));
}
$settings = (await R.call(R.call(Setting.query().whereNull("business_id"), "whereIn", ["key", R.l("app_name", "company", "official_email", "phone", "website")]), "pluck", ["value", "key"]));
$document = (R.t(R.prop($invoice, "signup_document_id")) ? (await SignupRequestDocument.query().find(R.prop($invoice, "signup_document_id"))) : null);
$quote = (R.at(R.prop($document, "snapshot"), "quote") ?? null);
$html = (await R.call(F.view("pdf.platform-invoice", R.m(["invoice", $invoice], ["quote", $quote], ["lines", (R.t($quote) ? F.array_values(F.array_filter(R.arr(R.at($quote, "lines")), (($l: any): any => ((R.at($l, "type") ?? "") !== "discount")))) : R.l())], ["documentNumber", R.prop($document, "number")], ["platform", R.m(["app_name", (R.t(_t1 = F.trim(R.s((await R.call($settings, "get", ["app_name"]))))) ? _t1 : F.__("أبعاد"))], ["company", F.trim(R.s((await R.call($settings, "get", ["company"]))))], ["email", F.trim(R.s((await R.call($settings, "get", ["official_email"]))))], ["phone", F.trim(R.s((await R.call($settings, "get", ["phone"]))))], ["website", F.trim(R.s((await R.call($settings, "get", ["website"]))))])])), "render", []));
return (await Pdf.a4($html, ("invoice-" + R.s(R.prop($invoice, "number")))));
  }
}
R.register(PdfController)

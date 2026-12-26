// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { DocumentTemplates } from './DocumentTemplates.js'
import { PaperSize } from './PaperSize.js'
import { Demo } from './Demo.js'
import { EInvoice } from './EInvoice.js'
import { PublicDocument } from './PublicDocument.js'
import { Customer } from './Customer.js'
import { GoogleReviews } from './GoogleReviews.js'
import { DocumentRenderer } from './DocumentRenderer.js'
import { PosTerminal } from './PosTerminal.js'
import { PosPeripheral } from './PosPeripheral.js'
import { R, F } from '../../runtime/index.js'
import { Pdf } from '../../native/pdf.js'

export class PdfController extends Controller {
  static fqcn = "App\\Http\\Controllers\\PdfController"
  static sig: Record<string, string[]> = {"salesReport":[],"orderReceipt":["number"],"orderThermal":["number"],"financeReport":[],"platformReport":[],"customerStatement":["id"],"ordersReport":[],"productsReport":[],"inventoryReport":[],"expensesReport":[],"businessesReport":[],"invoicesReport":[],"taxInvoice":["number"],"customerInvoice":["id"],"customerAccountStatement":["*request","customer"],"platformInvoice":["number"]}

  static async saleHtml($bid: any, $order: any, $thermal: any = false): Promise<any> {
let $values: any, $paper: any, $width: any, $extra: any; $bid = R.int($bid); $thermal = R.t($thermal); 
$values = (await DocumentTemplates.settings($bid, "sale"));
$paper = (R.t($thermal) ? R.s((R.at($values, "strip") ?? PaperSize.T80)) : R.s((R.at($values, "paper") ?? PaperSize.A4)));
$width = (R.t($thermal) ? (await PdfController.stripWidth($paper)) : 0);
$extra = R.m(["qr", EInvoice.forOrder($order, (await Demo.vatSettings($bid)), (await Demo.business($bid)))], ["paperUrl", ((await PublicDocument.url($order)) ?? "")], ["customerTax", (R.t(R.prop($order, "customer_id")) ? R.prop(F.optional((await Customer.query().find(R.prop($order, "customer_id")))), "tax_number") : null)], ["googleReview", (await GoogleReviews.onReceipt($bid, R.prop($order, "branch_id")))]);
return R.m(["paper", (R.t($thermal) ? ((R.cmp($width, 60) <= 0) ? PaperSize.T58 : PaperSize.T80) : $paper)], ["html", (R.t($thermal) ? (await DocumentRenderer.saleStrip($bid, $order, $values, $width, $extra)) : (await DocumentRenderer.saleSheet($bid, $order, $values, R.add($extra, R.m(["paper", $paper])))))]);
  }

  static async stripWidth($paper: any): Promise<any> {
let $terminal: any, _t1: any; $paper = R.s($paper); 
$terminal = R.prop((await PosPeripheral.receiptAmong(((await R.call(R.call(R.call((await PosTerminal.current()), "peripherals", [], true), "where", ["active", true], true), "get", [], true)) ?? R.l()))), "paper_width");
return R.int((R.t(_t1 = $terminal) ? _t1 : (($paper === "58mm") ? 58 : 80)));
  }

  static async thermal($bid: any, $order: any): Promise<any> {
let _t1: any, $html: any, $paper: any; $bid = R.int($bid); 
(_t1 = (await PdfController.saleHtml($bid, $order, true)), $html = R.at(_t1, "html"), $paper = R.at(_t1, "paper"), _t1);
return (await Pdf.strip($html, ("receipt-" + R.s(R.prop($order, "number"))), (await PdfController.stripWidth($paper))));
  }
}
R.register(PdfController)

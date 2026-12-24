// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { PdfController } from './PdfController.js'
import { WhatsAppMedia } from './WhatsAppMedia.js'
import { R, F, Str, Storage } from '../../runtime/index.js'
import { Pdf } from '../../native/pdf.js'

export class WhatsAppInvoicePdf {
  static fqcn = "App\\Support\\WhatsAppInvoicePdf"

  static async upload($connection: any, $invoice: any): Promise<any> {
let $bytes: any, _t1: any, $filename: any, $path: any, $result: any, $code: any; 
$bytes = R.call((await Pdf.a4((await PdfController.customerInvoiceHtml(R.int(R.prop($invoice, "business_id")), $invoice)), "invoice")), "getContent", []);
$filename = (R.t(_t1 = F.trim(R.s(F.preg_replace("/[^A-Za-z0-9._-]+/", "-", R.s(R.prop($invoice, "number")))), "-")) ? _t1 : "invoice");
$path = (("whatsapp-outbox/" + R.s(Str.ulid())) + ".pdf");
R.call(Storage.disk("local"), "put", [$path, R.s($bytes)]);
try {
$result = (await WhatsAppMedia.upload($connection, "local", $path, "application/pdf", (R.s($filename) + ".pdf")));
} finally {
(await R.call(Storage.disk("local"), "delete", [$path]));
}
if (R.t(R.at($result, "ok"))) {
return R.m(["ok", true], ["document", R.m(["id", R.s(R.at($result, "id"))], ["filename", (R.s($filename) + ".pdf")])], ["code", null], ["message", null], ["retryable", false]);
}
$code = R.s(R.at($result, "code"));
return R.m(["ok", false], ["document", null], ["code", $code], ["message", R.at($result, "message")], ["retryable", (($code === "network_error") || ((R.t(F.ctype_digit($code)) && (R.int($code) >= 500)) && (R.int($code) < 600)))]);
  }
}
R.register(WhatsAppInvoicePdf)

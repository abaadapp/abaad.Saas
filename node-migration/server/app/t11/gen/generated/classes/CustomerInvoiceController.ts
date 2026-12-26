// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { DocumentTemplates } from './DocumentTemplates.js'
import { InvoiceBranding } from './InvoiceBranding.js'
import { Snapshot } from './Snapshot.js'
import { Version } from './Version.js'
import { Money } from './Money.js'
import { DocumentRenderer } from './DocumentRenderer.js'
import { Branding } from './Branding.js'
import { PaperSize } from './PaperSize.js'
import { Vat } from './Vat.js'
import { Paper } from './Paper.js'
import { R, F, Arr } from '../../runtime/index.js'

export class CustomerInvoiceController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Admin\\CustomerInvoiceController"
  static sig: Record<string, string[]> = {"index":["*request"],"show":["id"],"creditNoteShow":["note"],"debitNoteShow":["note"],"paymentShow":["id"],"create":["*request"],"preview":["*request"],"branding":["*request"],"defaultCustomer":["*request"],"storeCustomer":["*request"],"store":["*request"],"attach":["*request","id"],"detach":["id","attachment"],"issue":["id"],"cancel":["*request","id"],"creditNote":["*request","id"],"edit":["id"],"editPreview":["*request","id"],"update":["*request","id"],"boutiquePieces":["*request","id"],"replace":["*request","id"],"creditNoteOrder":["*request","note"],"pay":["*request"],"remind":["id"],"sendWhatsApp":["id"],"cancelPayment":["*request","id"],"savePreparation":["*request","id"],"removePreparation":["id"],"activatePreparation":["id"]}
  static get PAPER_TYPE(): any { return R.once(this, 'PAPER_TYPE', () => "customer_invoice") }

  static async paper($bid: any, $invoice: any, $paid: any, $outstanding: any, $bank: any, $override: any = null, $options: any = R.l()): Promise<any> {
let $tpl: any, $brand: any, $snapshot: any, $stamped: any, _t1: any; $bid = R.int($bid); $paid = R.num($paid); $outstanding = R.num($outstanding); 
$tpl = (await DocumentTemplates.settings($bid, CustomerInvoiceController.PAPER_TYPE, $override));
$brand = R.cp((await InvoiceBranding.paper($bid)));
if (!R.t(R.at($tpl, "show_logo"))) {
R.unset($brand, ["logo"]);
}
$snapshot = (await Snapshot.of($invoice, $bid));
if (!R.same(($stamped = Snapshot.seller($snapshot)), R.l())) {
$brand = R.cp(R.add(F.array_intersect_key(F.array_filter(Arr.except($stamped, R.l("name", "address"))), R.cp($brand)), $brand));
}
return F.view((R.s(Version.views((R.at($options, "version") ?? null))) + ".customer-invoice"), R.m(["invoice", $invoice], ["currency", (R.t(_t1 = Snapshot.currency($snapshot)) ? _t1 : (await Money.of($bid)))], ["tokens", (await Branding.tokens($bid, DocumentRenderer.scale(R.s(R.at($tpl, "font")))))], ["coverImage", (await Branding.cover($bid))], ["paper", PaperSize.A4], ["paperUrl", (R.at($options, "paperUrl") ?? "")], ["business", R.cp($brand)], ["headerNote", R.at($tpl, "header")], ["footerNote", R.at($tpl, "footer")], ["showNotes", R.t(R.at($tpl, "show_notes"))], ["scale", DocumentRenderer.scale(R.s(R.at($tpl, "font")))], ["vatNumber", ((R.t((await Vat.enabled($bid))) && R.t(R.at($tpl, "show_vat_no"))) ? (R.t(Snapshot.stamped($invoice)) ? Snapshot.vat($snapshot) : (await Paper.vatNumber($bid))) : "")], ["crNumber", (R.t(Snapshot.stamped($invoice)) ? Snapshot.cr($snapshot) : (await Paper.crNumber($bid)))], ["paid", $paid], ["outstanding", $outstanding], ["bank", $bank], ["generatedAt", R.call(F.now(), "format", ["Y-m-d H:i"])]));
  }
}
R.register(CustomerInvoiceController)

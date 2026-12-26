// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Money } from './Money.js'
import { Sheets } from './Sheets.js'
import { InvoiceBranding } from './InvoiceBranding.js'
import { PurchaseOrder } from './PurchaseOrder.js'
import { SupplierInvoice } from './SupplierInvoice.js'
import { GoodsReceiptNote } from './GoodsReceiptNote.js'
import { Expense } from './Expense.js'
import { CustomerInvoiceAttachment } from './CustomerInvoiceAttachment.js'
import { Business } from './Business.js'
import { BusinessArchive } from './BusinessArchive.js'
import { Activity } from './Activity.js'
import { Policy } from './Policy.js'
import { BankAccount } from './BankAccount.js'
import { PublicDocument } from './PublicDocument.js'
import { CustomerInvoiceController } from './CustomerInvoiceController.js'
import { Period } from './Period.js'
import { User } from './User.js'
import { Refusal } from './Refusal.js'
import { R, F, File, RuntimeException, Storage, ZipArchive } from '../../runtime/index.js'
import { Pdf } from '../../native/pdf.js'

export class Builder {
  static fqcn = "App\\Support\\Archive\\Builder"
  static get WORKSPACE(): any { return R.once(this, 'WORKSPACE', () => "archive-workspace") }
  static get VERSION(): any { return R.once(this, 'VERSION', () => 1) }
  archive: any

  constructor($archive: any) {
void $archive; this.archive = $archive; 

  }

  async assemble($business: any, $period: any, $work: any): Promise<any> {
let $bid: any, $currency: any, $sections: any; $work = R.s($work); 
$bid = R.int(R.prop($business, "id"));
$currency = (await Money.of($bid));
$sections = R.l();
return (await InvoiceBranding.render($bid, null, (async () => { let $rtl: any, $name: any, $rows: any, $invoices: any, $attachments: any, $manifest: any; void $manifest; $rtl = (R.call(F.app(), "getLocale", []) === "ar");
File.ensureDirectoryExists((R.s($work) + "/Excel"));
L1: for (const [, v1] of R.each(F.array_keys(Sheets.FILES))) {
$name = v1;
if (!R.t((await this.maySee($name)))) {
continue L1;
}
$rows = (await Sheets.write($name, $bid, $period, (((R.s($work) + "/Excel/") + R.s($name)) + ".xlsx"), $currency, $rtl));
if (($rows != null)) {
$sections = R.put($sections, [$name], R.cp($rows));
}
}
$invoices = (await this.invoicePdfs($bid, $period, $work));
if ((R.cmp($invoices, 0) > 0)) {
$sections = R.put($sections, ["Invoices"], R.cp($invoices));
}
$attachments = (await this.attachments($bid, $period, $work));
if ((R.cmp($attachments, 0) > 0)) {
$sections = R.put($sections, ["Attachments"], R.cp($attachments));
}
if (R.same($sections, R.l())) {
R.raise(new RuntimeException(F.__("لا بيانات في هذه الفترة — لم يُنشأ أرشيف.")));
}
$manifest = this.manifest($business, $period, $work, R.cp($sections));
(await this.readme($business, $period, $work, R.cp($sections), $currency));
return this.manifest($business, $period, $work, R.cp($sections)); })));
  }

  async attachments($bid: any, $period: any, $work: any): Promise<any> {
let $written: any, $groups: any, $folder: any, $sources: any, $query: any, $pathColumn: any, $nameColumn: any, $labelColumn: any, $row: any, $real: any, $dir: any, $label: any, _t1: any, $extension: any, $target: any; $bid = R.int($bid); $work = R.s($work); 
$written = 0;
$groups = R.m(["Purchases", R.l(R.l(R.call(PurchaseOrder.query().where("business_id", $bid), "whereBetween", ["ordered_at", R.l((await R.call($period, "start", [])), (await R.call($period, "end", [])))]), "attachment", "attachment_name", "number"), R.l(R.call(PurchaseOrder.query().where("business_id", $bid), "whereBetween", ["ordered_at", R.l((await R.call($period, "start", [])), (await R.call($period, "end", [])))]), "receipt", "receipt_name", "number"), R.l(R.call(SupplierInvoice.query().where("business_id", $bid), "whereBetween", ["issued_at", R.l((await R.call($period, "start", [])), (await R.call($period, "end", [])))]), "attachment", "attachment_name", "supplier_ref"), R.l(R.call(GoodsReceiptNote.query().where("business_id", $bid), "whereBetween", ["received_at", R.l((await R.call($period, "start", [])), (await R.call($period, "end", [])))]), "attachment", "attachment_name", "number"))], ["Expenses", R.l(R.l(R.call(Expense.query().where("business_id", $bid), "whereBetween", ["spent_at", R.l(R.call((await R.call($period, "start", [])), "toDateString", []), R.call((await R.call($period, "end", [])), "toDateString", []))]), "attachment", "attachment_name", "id"))], ["Invoices", R.l(R.l(R.call(CustomerInvoiceAttachment.query().where("business_id", $bid), "whereBetween", ["created_at", R.l((await R.call($period, "start", [])), (await R.call($period, "end", [])))]), "path", "name", "id"))]);
L2: for (const [k2, v2] of R.each($groups)) {
$folder = k2;
$sources = v2;
L3: for (const [, v3] of R.each($sources)) {
$query = R.at(v3, 0); $pathColumn = R.at(v3, 1); $nameColumn = R.at(v3, 2); $labelColumn = R.at(v3, 3);
L4: for (const [, v4] of R.each((await R.call($query, "cursor", [])))) {
$row = v4;
$real = this.resolve((await R.propd($row, $pathColumn)));
if (($real == null)) {
continue L4;
}
$dir = ((R.s($work) + "/Receipts/") + R.s($folder));
File.ensureDirectoryExists($dir);
$label = this.safeName(R.s(((await R.propd($row, $labelColumn)) ?? R.prop($row, "id"))));
$extension = F.pathinfo((R.t(_t1 = (await R.propd($row, $nameColumn))) ? _t1 : (await R.propd($row, $pathColumn))), 4);
$target = (((((R.s($dir) + "/") + R.s($label)) + "-") + R.s(R.prop($row, "id"))) + R.s((R.t($extension) ? ("." + R.s(F.strtolower($extension))) : "")));
File.copy($real, $target);
(($written = R.num($written) + 1) - 1);
}
}
}
return $written;
  }

  async destination($period: any): Promise<any> {
let $business: any, _t1: any, $slug: any; 
$business = (await Business.query().find(R.prop(this.archive, "business_id")));
$slug = (R.t(_t1 = this.safeName(R.s((R.prop($business, "name") ?? "business")))) ? _t1 : "business");
return F.sprintf("archives/%d/%s/Abaad-%s-%s.zip", R.prop(this.archive, "business_id"), R.call($period, "key", []), $slug, R.call($period, "key", []));
  }

  async fail($reason: any): Promise<any> {
$reason = R.s($reason); 
(await R.call(this.archive, "update", [R.m(["status", BusinessArchive.FAILED], ["failure_reason", F.mb_substr($reason, 0, 500)], ["completed_at", F.now()], ["storage_path", null], ["file_size", null], ["checksum", null])]));
(await Activity.log("backup", F.__("فشل إنشاء أرشيف :period", R.m(["period", R.call(this.archive, "periodKey", [])])), R.m(["business_id", R.prop(this.archive, "business_id")], ["subject_type", "App\\Models\\BusinessArchive"], ["subject_id", R.prop(this.archive, "id")])));
return false;
  }

  async finish($zipPath: any, $period: any, $manifest: any): Promise<any> {
let $size: any, $refusal: any, $checksum: any, $disk: any, $path: any, $handle: any, $stored: any; void $manifest; $zipPath = R.s($zipPath); 
if (!R.t(F.is_file($zipPath))) {
return (await this.fail(F.__("لم يُكتب ملفّ الأرشيف على القرص.")));
}
$size = R.int(F.filesize($zipPath));
if (R.t(($refusal = (await Policy.sizeVerdict($size))))) {
return (await this.fail($refusal));
}
$checksum = F.hash_file("sha256", $zipPath);
if (($checksum === false)) {
return (await this.fail(F.__("تعذّر حساب بصمة الأرشيف.")));
}
$disk = ((await Policy.remoteDisk()) ?? "local");
$path = (await this.destination($period));
$handle = F.fopen($zipPath, "rb");
try {
$stored = R.call(Storage.disk($disk), "put", [$path, $handle]);
} finally {
if (R.t(F.is_resource($handle))) {
F.fclose($handle);
}
}
if ((($stored === false) || !R.t((await R.call(Storage.disk($disk), "exists", [$path]))))) {
return (await this.fail(F.__("تعذّر حفظ الأرشيف في مكانه.")));
}
(await R.call(this.archive, "update", [R.m(["status", BusinessArchive.READY], ["storage_disk", $disk], ["storage_path", $path], ["file_size", $size], ["checksum", $checksum], ["archive_version", Builder.VERSION], ["completed_at", F.now()], ["expires_at", (await Policy.expiresAt($period))], ["failure_reason", null])]));
(await Activity.log("backup", F.__("أُنشئ أرشيف بيانات :period", R.m(["period", R.call($period, "key", [])])), R.m(["business_id", R.prop(this.archive, "business_id")], ["subject_type", "App\\Models\\BusinessArchive"], ["subject_id", R.prop(this.archive, "id")])));
return true;
  }

  async invoicePdfs($bid: any, $period: any, $work: any): Promise<any> {
let $dir: any, $bank: any, $written: any, $invoice: any, $html: any; $bid = R.int($bid); $work = R.s($work); 
$dir = (R.s($work) + "/Invoices/Customer");
$bank = (await R.call(R.call(BankAccount.query().where("business_id", $bid), "orderBy", ["id"]), "first", []));
$written = 0;
L5: for (const [, v5] of R.each((await R.call(R.call((await Sheets.issuedInvoices($bid, $period)), "with", ["items"]), "cursor", [])))) {
$invoice = v5;
if (($written === 0)) {
File.ensureDirectoryExists($dir);
}
$html = (await R.call((await CustomerInvoiceController.paper($bid, $invoice, (await R.call($invoice, "paidTotal", [])), (await R.call($invoice, "outstanding", [])), $bank, null, R.m(["paperUrl", ((await PublicDocument.url($invoice)) ?? "")]))), "render", []));
File.put((((R.s($dir) + "/") + R.s(this.safeName(R.prop($invoice, "number")))) + ".pdf"), R.call((await Pdf.a4($html, "invoice")), "getContent", []));
(($written = R.num($written) + 1) - 1);
}
return $written;
  }

  manifest($business: any, $period: any, $work: any, $sections: any): any {
let $files: any, $absolute: any, $relative: any, $manifest: any; $work = R.s($work); 
$files = R.l();
L6: for (const [, v6] of R.each(this.walk($work))) {
$absolute = v6;
$relative = F.str_replace("\\", "/", F.substr($absolute, (F.strlen($work) + 1)));
if (($relative === "manifest.json")) {
continue L6;
}
$files = R.put($files, [R.NEXT], R.m(["path", $relative], ["sha256", F.hash_file("sha256", $absolute)], ["size", F.filesize($absolute)]));
}
F.usort($files, (($a: any, $b: any): any => F.strcmp(R.at($a, "path"), R.at($b, "path"))));
$manifest = R.m(["archive_version", Builder.VERSION], ["business_id", R.int(R.prop($business, "id"))], ["period", R.call($period, "key", [])], ["generated_at", R.call(F.now(), "toIso8601String", [])], ["timezone", Period.timezone()], ["sections", $sections], ["files", R.cp($files)]);
File.put((R.s($work) + "/manifest.json"), F.json_encode($manifest, (R.int((R.int(256) | R.int(64))) | R.int(128))));
return $manifest;
  }

  async maySee($name: any): Promise<any> {
let $needs: any, $by: any; $name = R.s($name); 
$needs = (R.at(Sheets.GATED, $name) ?? null);
if (($needs == null)) {
return true;
}
$by = R.prop(this.archive, "generated_by");
if (($by == null)) {
return true;
}
return R.t((await R.call((await User.query().find($by)), "may", [$needs], true)));
  }

  async pack($work: any, $zipPath: any): Promise<any> {
let $zip: any, $absolute: any; $work = R.s($work); $zipPath = R.s($zipPath); 
$zip = new ZipArchive();
if (((await R.call($zip, "open", [$zipPath, (R.int(ZipArchive.CREATE) | R.int(ZipArchive.OVERWRITE))])) !== true)) {
R.raise(new RuntimeException(F.__("تعذّر إنشاء ملفّ الأرشيف على القرص.")));
}
L7: for (const [, v7] of R.each(this.walk($work))) {
$absolute = v7;
R.call($zip, "addFile", [$absolute, F.str_replace("\\", "/", F.substr($absolute, (F.strlen($work) + 1)))]);
}
if (!R.t((await R.call($zip, "close", [])))) {
R.raise(new RuntimeException(F.__("تعذّر إغلاق ملفّ الأرشيف — قد تكون مساحة القرص ممتلئة.")));
}
  }

  readable($e: any): any {

if (R.isA($e, "RuntimeException")) {
return Refusal.message($e);
}
F.report($e);
return F.__("تعذّر إنشاء الأرشيف — راجع سجلّ النظام.");
  }

  async readme($business: any, $period: any, $work: any, $sections: any, $currency: any): Promise<any> {
let $html: any; $work = R.s($work); 
$html = (await R.call(F.view("documents.archive.readme", R.m(["business", $business], ["period", $period], ["sections", $sections], ["currency", $currency], ["version", Builder.VERSION], ["timezone", Period.timezone()], ["generatedAt", F.now()])), "render", []));
File.put((R.s($work) + "/README.pdf"), R.call((await Pdf.a4($html, "readme")), "getContent", []));
  }

  resolve($stored: any): any {
let $root: any, $real: any; if ($stored != null) $stored = R.s($stored); 
if ((($stored == null) || (F.trim($stored) === ""))) {
return null;
}
$root = F.realpath(R.call(Storage.disk("local"), "path", [""]));
if (($root === false)) {
return null;
}
$real = F.realpath(((R.s($root) + R.s("/")) + F.ltrim($stored, "/\\")));
if ((($real === false) || !R.t(F.is_file($real)))) {
return null;
}
if (!F.str_starts_with($real, (R.s($root) + R.s("/")))) {
return null;
}
return $real;
  }

  async run(): Promise<any> {
let $business: any, $period: any, $work: any, $zipPath: any, $manifest: any, $e: any; 
$business = (await Business.query().find(R.prop(this.archive, "business_id")));
if (!R.t($business)) {
return (await this.fail(F.__("لم يعد هذا المتجر موجودًا.")));
}
$period = R.call(this.archive, "period", []);
$work = R.call(Storage.disk("local"), "path", [((R.s(Builder.WORKSPACE) + "/") + R.s(R.prop(this.archive, "id")))]);
$zipPath = (R.s($work) + ".zip");
(await R.call(this.archive, "update", [R.m(["status", BusinessArchive.PROCESSING], ["started_at", F.now()], ["failure_reason", null])]));
try {
File.ensureDirectoryExists($work);
$manifest = (await this.assemble($business, $period, $work));
(await this.pack($work, $zipPath));
return (await this.finish($zipPath, $period, $manifest));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.unlink($zipPath);
return (await this.fail(this.readable($e)));
}
} finally {
File.deleteDirectory($work);
F.unlink($zipPath);
}
  }

  safeName($raw: any): any {
let $clean: any; $raw = R.s($raw); 
$clean = (F.preg_replace("/[^\\p{L}\\p{N}_-]+/u", "-", $raw) ?? $raw);
return F.trim(F.mb_substr($clean, 0, 80), "-");
  }

  walk($dir: any): any {
$dir = R.s($dir); 
return (R.l as any)(...File.allFiles($dir).vals().map((f: any) => f.getPathname()))
  }
}
R.register(Builder)

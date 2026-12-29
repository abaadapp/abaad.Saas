// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { PlatformAttachment } from './PlatformAttachment.js'
import { Activity } from './Activity.js'
import { R, F, Str } from '../../runtime/index.js'

export class PlatformAttachmentController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\PlatformAttachmentController"
  static sig: Record<string, string[]> = {"storeForBusiness":["*request","#id"],"show":["#attachment"],"destroy":["#attachment"]}
  static get MIMES(): any { return R.once(this, 'MIMES', () => "pdf,jpg,jpeg,png,webp,doc,docx,xls,xlsx") }
  static get MAX_KB(): any { return R.once(this, 'MAX_KB', () => 10240) }

  static async store($request: any, $business: any, $signup: any = null): Promise<any> {
let $data: any, $file: any, $path: any, $row: any; 
$data = (await R.call($request, "validate", [R.m(["file", R.l("required", "file", ("mimes:" + R.s(PlatformAttachmentController.MIMES)), ("max:" + R.s(PlatformAttachmentController.MAX_KB)))], ["note", R.l("nullable", "string", "max:255")])]));
$file = R.at($data, "file");
$path = R.call($file, "storeAs", [("platform-attachments/" + R.s((R.t($business) ? ("b" + R.s(R.prop($business, "id"))) : ("r" + R.s(R.prop($signup, "id")))))), ((R.s(Str.random(40)) + ".") + R.s(F.strtolower(R.call($file, "getClientOriginalExtension", [])))), "local"]);
$row = (await PlatformAttachment.query().create(R.m(["business_id", R.prop($business, "id")], ["signup_request_id", R.prop($signup, "id")], ["name", F.mb_substr(R.call($file, "getClientOriginalName", []), 0, 190)], ["path", $path], ["mime", R.call($file, "getMimeType", [])], ["size", R.call($file, "getSize", [])], ["note", (R.at($data, "note") ?? null)], ["uploaded_by", R.prop(R.call($request, "user", []), "id")], ["uploaded_by_name", R.prop(R.call($request, "user", []), "name")])));
(await Activity.log("created", ((("أرفق ملفًّا «" + R.s(R.prop($row, "name"))) + "» ") + R.s((R.t($business) ? ("بملفّ الشركة " + R.s(R.prop($business, "name"))) : ("بطلب التسجيل " + R.s(R.prop($signup, "company_name")))))), R.m(["business_id", null], ["subject_id", (R.prop($business, "id") ?? R.prop($signup, "id"))], ["subject_type", (R.t($business) ? "business" : "signup_request")])));
return $row;
  }
}
R.register(PlatformAttachmentController)

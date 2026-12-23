// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { R, F, ValidationException } from '../../runtime/index.js'

export class NotesAndEdits {
  static fqcn = "App\\Support\\NotesAndEdits"
  static get ORDER_NOTES_MAX(): any { return R.once(this, 'ORDER_NOTES_MAX', () => 1000) }
  static get PRODUCT_NOTE_MAX(): any { return R.once(this, 'PRODUCT_NOTE_MAX', () => 500) }
  static get NOT_ENGLISH(): any { return R.once(this, 'NOT_ENGLISH', () => "/[^\\P{L}A-Za-z]|\\p{Arabic}/u") }

  static checkoutMessages(): any {

return R.m(["notes.not_regex", NotesAndEdits.englishOnlyMessage()], ["notes.max", F.__("ملاحظات الطلب أطول من :max حرفًا.", R.m(["max", NotesAndEdits.ORDER_NOTES_MAX]))]);
  }

  static async checkoutRules($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (R.t((await NotesAndEdits.on($businessId))) ? R.m(["notes", R.l("nullable", "string", ("max:" + R.s(NotesAndEdits.ORDER_NOTES_MAX)), ("not_regex:" + R.s(NotesAndEdits.NOT_ENGLISH)))]) : R.l());
  }

  static englishOnlyMessage(): any {

return F.__("يرجى كتابة الملاحظة باللغة الإنجليزية فقط.");
  }

  static isEnglish($text: any): any {
$text = R.s($text); 
return (F.preg_match(NotesAndEdits.NOT_ENGLISH, $text) !== 1);
  }

  static async on($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return R.t((await R.call(Business.query().whereKey($businessId), "value", ["order_notes_and_edits_enabled"])));
  }

  static async productNote($businessId: any, $raw: any): Promise<any> {
let $text: any; $businessId = R.int($businessId); 
if (!R.t((await NotesAndEdits.on($businessId)))) {
return null;
}
$text = (R.t(F.is_scalar($raw)) ? F.trim(F.str_replace("\r\n", "\n", R.s($raw))) : "");
if (($text === "")) {
return null;
}
if (!R.t(NotesAndEdits.isEnglish($text))) {
R.raise(ValidationException.withMessages(R.m(["items", NotesAndEdits.englishOnlyMessage()])));
}
if ((R.cmp(F.mb_strlen($text), NotesAndEdits.PRODUCT_NOTE_MAX) > 0)) {
R.raise(ValidationException.withMessages(R.m(["items", F.__("ملاحظة المنتج أطول من :max حرفًا.", R.m(["max", NotesAndEdits.PRODUCT_NOTE_MAX]))])));
}
return $text;
  }
}
R.register(NotesAndEdits)

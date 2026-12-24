// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, RuntimeException } from '../../runtime/index.js'

export class JournalEntry extends R.Model {
  static fqcn = "App\\Models\\JournalEntry"
  static meta = {"table":"journal_entries","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","entry_date":"date","posted":"boolean","posted_at":"datetime","reversed_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\JournalEntry","foreign":"journal_entry_id","fillable":[],"with":[],"appends":[],"events":false}

  branch(): any {

return R.call(this, "belongsTo", ["App\\Models\\Branch"]);
  }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  async isBalanced(): Promise<any> {

return (F.abs((R.num((await R.call(this, "totalDebit", []))) - R.num((await R.call(this, "totalCredit", []))))) < 0.0005);
  }

  lines(): any {

return R.call(R.call(this, "hasMany", ["App\\Models\\JournalLine"]), "orderBy", ["id"]);
  }

  async post(): Promise<any> {

if ((R.cmp((await R.call(R.call(this, "lines", []), "count", [])), 2) < 0)) {
R.raise(new RuntimeException(F.__("القيد يحتاج سطرين على الأقل: مدين ودائن")));
}
if (!R.t((await R.call(this, "isBalanced", [])))) {
R.raise(new RuntimeException(F.__("القيد غير متوازن: المدين :d والدائن :c", R.m(["d", F.number_format((await R.call(this, "totalDebit", [])), 3)], ["c", F.number_format((await R.call(this, "totalCredit", [])), 3)]))));
}
(await R.call(this, "update", [R.m(["posted", true], ["posted_at", F.now()])]));
  }

  sourceable(): any {

return R.call(this, "morphTo", []);
  }

  async totalCredit(): Promise<any> {

return R.num((await R.call(R.call(this, "lines", []), "sum", ["credit"])));
  }

  async totalDebit(): Promise<any> {

return R.num((await R.call(R.call(this, "lines", []), "sum", ["debit"])));
  }
}
R.register(JournalEntry)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class BankStatementLine extends R.Model {
  static fqcn = "App\\Models\\BankStatementLine"
  static meta = {"table":"bank_statement_lines","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","date":"date","amount":"decimal:3"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\BankStatementLine","foreign":"bank_statement_line_id","fillable":[],"with":[],"appends":[],"events":false}

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  transaction(): any {

return R.call(this, "belongsTo", ["App\\Models\\Transaction"]);
  }
}
R.register(BankStatementLine)

// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { BoutiqueSettlement } from './BoutiqueSettlement.js'
import { R, F, DomainException } from '../../runtime/index.js'

export class Expense extends R.Model {
  static fqcn = "App\\Models\\Expense"
  static meta = {"table":"expenses","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","amount":"decimal:3","spent_at":"date","due_date":"date","payroll_period":"date","overlap_ack":"array","deleted_at":"datetime"},"defaults":{},"softDeletes":true,"morph":"App\\Models\\Expense","foreign":"expense_id","fillable":[],"with":[],"appends":[],"events":false}
  static get PAID(): any { return R.once(this, 'PAID', () => "مدفوع") }

  static boot$() {

R.on(this, 'deleting', (async ($expense: any) => { let $sheet: any; if (R.t(R.call($expense, "isPayroll", []))) {
R.raise(new DomainException(Expense.payrollRefusal()));
}
if (R.t(($sheet = (await R.call($expense, "sheetItSettles", []))))) {
R.raise(new DomainException(Expense.sheetRefusal($sheet)));
} }));
  }

  allocations(): any {

return R.call(this, "hasMany", ["App\\Models\\ExpenseBranchAllocation"]);
  }

  branch(): any {

return R.call(R.call(this, "belongsTo", ["App\\Models\\Branch"]), "withTrashed", []);
  }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  isPaid(): any {

return ((R.prop(this, "status") == null) || R.same(R.prop(this, "status"), Expense.PAID));
  }

  isPayroll(): any {

return (R.prop(this, "payroll_key") != null);
  }

  static payrollRefusal(): any {

return F.__("هذا مصروف راتب موظّف: يُسدَّد من شاشة صرف الرواتب ولا يُحذف ولا يُعدَّل من المصروفات.");
  }

  scopeNotPayroll($query: any): any {

return R.call($query, "whereNull", [(R.s(R.call(R.call($query, "getModel", []), "getTable", [])) + ".payroll_key")]);
  }

  scopePaid($query: any): any {

return R.call($query, "where", [(($w: any): any => R.call(R.call($w, "whereNull", ["status"]), "orWhere", ["status", Expense.PAID]))]);
  }

  async sheetItSettles(): Promise<any> {

return (await R.call(R.call(BoutiqueSettlement.query().where("business_id", R.prop(this, "business_id")), "where", ["expense_id", R.prop(this, "id")]), "first", []));
  }

  static sheetRefusal($sheet: any): any {

return F.__("هذا مصروف ورقة تسوية البوتيك :number، فلا يُحذف: حذفُه لا يُلغي الورقة، ويُظهر مستحقَّها كأنّه لم يُدفع.", R.m(["number", R.prop($sheet, "number")]));
  }

  transaction(): any {

return R.call(this, "belongsTo", ["App\\Models\\Transaction"]);
  }
}
R.register(Expense)
